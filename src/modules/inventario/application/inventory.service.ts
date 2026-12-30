import { prisma } from '@/lib/db'
import { AppError, isPrismaUniqueError } from '@/lib/errors'
import {
  replenishStockSchema,
  type ReplenishStockInput,
} from '../schemas/inventory.schema'

export interface ListMovementsFilter {
  productoId?: string
  limit?: number
}

export class InventoryService {
  static async listMovements(filter: ListMovementsFilter = {}) {
    return prisma.movimientoStock.findMany({
      where: {
        ...(filter.productoId ? { productoId: filter.productoId } : {}),
      },
      include: {
        producto: {
          select: {
            id: true,
            nombre: true,
            sku: true,
            stockActual: true,
            activo: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: filter.limit ?? 100,
    })
  }

  static async replenish(input: ReplenishStockInput) {
    const data = replenishStockSchema.parse(input)

    const existingByKey = await prisma.movimientoStock.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      include: { producto: true },
    })
    if (existingByKey) {
      return { movement: existingByKey, deduplicated: true }
    }

    try {
      const movement = await prisma.$transaction(async (tx) => {
        const product = await tx.producto.findUnique({
          where: { id: data.productoId },
        })

        if (!product) {
          throw new AppError('PRODUCTO_NO_ENCONTRADO', 'El producto no existe.')
        }
        if (!product.activo) {
          throw new AppError(
            'PRODUCTO_INACTIVO',
            'No se puede ingresar stock a un producto desactivado.'
          )
        }

        await tx.producto.update({
          where: { id: data.productoId },
          data: {
            stockActual: { increment: data.cantidad },
          },
        })

        return tx.movimientoStock.create({
          data: {
            productoId: data.productoId,
            tipoMovimiento: 'ENTRADA',
            cantidad: data.cantidad,
            motivo: data.motivo,
            idempotencyKey: data.idempotencyKey,
          },
          include: { producto: true },
        })
      })

      return { movement, deduplicated: false }
    } catch (err) {
      if (isPrismaUniqueError(err, 'idempotency_key')) {
        const existing = await prisma.movimientoStock.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
          include: { producto: true },
        })
        if (existing) {
          return { movement: existing, deduplicated: true }
        }
      }
      throw err
    }
  }
}
