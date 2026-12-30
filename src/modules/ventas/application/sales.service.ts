import { prisma } from '@/lib/db'
import { AppError, isPrismaUniqueError } from '@/lib/errors'
import { MAX_CLP_AMOUNT } from '@/lib/money'
import type { TipoIva } from '@/generated/prisma/enums'
import {
  calculateLineAmounts,
  formatSaleNumber,
  sumLineAmounts,
} from '../domain/sales.rules'
import {
  confirmSaleSchema,
  type ConfirmSaleInput,
} from '../schemas/sales.schema'

interface LockedProductRow {
  id: string
  nombre: string
  sku: string | null
  precio_venta: number
  tipo_iva: TipoIva
  stock_actual: number
  activo: boolean
}

export class SalesService {
  static async listSales(limit = 50) {
    return prisma.venta.findMany({
      include: {
        detalles: {
          orderBy: { nombreProducto: 'asc' },
        },
        cliente: {
          select: { id: true, rut: true, razonSocial: true },
        },
      },
      orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    })
  }

  static async getSaleById(id: string) {
    return prisma.venta.findUnique({
      where: { id },
      include: {
        detalles: {
          orderBy: { nombreProducto: 'asc' },
        },
        movimientos: {
          orderBy: { createdAt: 'asc' },
        },
        cliente: {
          select: { id: true, rut: true, razonSocial: true },
        },
      },
    })
  }

  static async confirmSale(input: ConfirmSaleInput) {
    const data = confirmSaleSchema.parse(input)

    const existingByKey = await prisma.venta.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      include: { detalles: true },
    })
    if (existingByKey) {
      return { venta: existingByKey, deduplicated: true }
    }

    const sortedItems = [...data.items].sort((a, b) =>
      a.productoId.localeCompare(b.productoId)
    )
    const productIds = sortedItems.map((i) => i.productoId)

    try {
      const venta = await prisma.$transaction(async (tx) => {
        // Bloquear filas de productos en orden determinístico para prevenir deadlocks
        const lockedProducts = await tx.$queryRaw<LockedProductRow[]>`
          SELECT id, nombre, sku, precio_venta, tipo_iva, stock_actual, activo
          FROM productos
          WHERE id = ANY(${productIds}::uuid[])
          ORDER BY id
          FOR UPDATE
        `

        const productMap = new Map(lockedProducts.map((p) => [p.id, p]))

        const preparedLines = sortedItems.map((item) => {
          const product = productMap.get(item.productoId)
          if (!product) {
            throw new AppError(
              'PRODUCTO_NO_ENCONTRADO',
              'Uno de los productos seleccionados no existe.'
            )
          }
          if (!product.activo) {
            throw new AppError(
              'PRODUCTO_INACTIVO',
              `El producto "${product.nombre}" está desactivado y no puede venderse.`
            )
          }
          if (product.stock_actual < item.cantidad) {
            throw new AppError(
              'STOCK_INSUFICIENTE',
              `Stock insuficiente para "${product.nombre}". Disponible: ${product.stock_actual}, solicitado: ${item.cantidad}.`
            )
          }

          const amounts = calculateLineAmounts({
            precioUnitario: product.precio_venta,
            cantidad: item.cantidad,
            tipoIva: product.tipo_iva,
          })

          return {
            productoId: product.id,
            nombreProducto: product.nombre,
            sku: product.sku,
            cantidad: item.cantidad,
            precioUnitario: product.precio_venta,
            tipoIva: product.tipo_iva,
            ...amounts,
          }
        })

        const totals = sumLineAmounts(preparedLines)
        if (totals.total > MAX_CLP_AMOUNT) {
          throw new AppError(
            'MONTO_EXCEDIDO',
            `El total de la venta supera el máximo permitido de ${MAX_CLP_AMOUNT.toLocaleString('es-CL')} CLP.`
          )
        }

        const seqRows = await tx.$queryRaw<{ valor: bigint }[]>`
          UPDATE secuencias
          SET valor = valor + 1, updated_at = now()
          WHERE clave = 'VENTA'
          RETURNING valor
        `
        const seqValue = seqRows[0]?.valor
        if (seqValue === undefined) {
          throw new AppError(
            'INTERNAL_ERROR',
            'La secuencia de ventas (VENTA) no está inicializada.'
          )
        }

        const numeroInterno = formatSaleNumber(seqValue)
        const now = new Date()

        const createdSale = await tx.venta.create({
          data: {
            numeroInterno,
            estado: 'CONFIRMADA',
            origen: data.origen,
            idempotencyKey: data.idempotencyKey,
            neto: totals.neto,
            iva: totals.iva,
            exento: totals.exento,
            total: totals.total,
            fecha: now,
            detalles: {
              create: preparedLines,
            },
          },
          include: {
            detalles: true,
          },
        })

        for (const line of preparedLines) {
          const updatedCount = await tx.$executeRaw`
            UPDATE productos
            SET stock_actual = stock_actual - ${line.cantidad}, updated_at = now()
            WHERE id = ${line.productoId}::uuid
              AND stock_actual >= ${line.cantidad}
              AND activo = true
          `
          if (updatedCount !== 1) {
            throw new AppError(
              'STOCK_INSUFICIENTE',
              `Stock insuficiente al descontar "${line.nombreProducto}".`
            )
          }

          await tx.movimientoStock.create({
            data: {
              productoId: line.productoId,
              ventaId: createdSale.id,
              tipoMovimiento: 'SALIDA',
              cantidad: line.cantidad,
              motivo: `Venta ${numeroInterno}`,
              idempotencyKey: `venta:${createdSale.id}:salida:${line.productoId}`,
            },
          })
        }

        return createdSale
      })

      return { venta, deduplicated: false }
    } catch (err) {
      if (isPrismaUniqueError(err, 'idempotency_key')) {
        const existing = await prisma.venta.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
          include: { detalles: true },
        })
        if (existing) {
          return { venta: existing, deduplicated: true }
        }
      }
      throw err
    }
  }
}
