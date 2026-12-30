import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import { ProductService } from '@/modules/productos/application/product.service'
import { SalesService } from '@/modules/ventas/application/sales.service'

const testPrefix = `SALE-TEST-${Date.now()}`
const createdProductIds: string[] = []
const createdSaleIds: string[] = []

describe('Integración Zona de Ventas (PostgreSQL real)', () => {
  afterAll(async () => {
    // Limpiar solo los registros de prueba creados en esta suite
    if (createdSaleIds.length > 0 || createdProductIds.length > 0) {
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL session_replication_role = 'replica'`
        if (createdSaleIds.length > 0) {
          await tx.movimientoStock.deleteMany({
            where: { ventaId: { in: createdSaleIds } },
          })
          await tx.ventaDetalle.deleteMany({
            where: { ventaId: { in: createdSaleIds } },
          })
          await tx.venta.deleteMany({
            where: { id: { in: createdSaleIds } },
          })
        }
        if (createdProductIds.length > 0) {
          await tx.movimientoStock.deleteMany({
            where: { productoId: { in: createdProductIds } },
          })
          await tx.producto.deleteMany({
            where: { id: { in: createdProductIds } },
          })
        }
      })
    }
    await prisma.$disconnect()
  })

  it('confirma venta mixta, descuenta stock una vez y conserva snapshot histórico', async () => {
    const pAfecto = await ProductService.createProduct({
      nombre: 'Café Grano Test',
      sku: `${testPrefix}-AF`,
      precioVenta: 1190,
      tipoIva: 'AFECTO',
      stockInicial: 10,
      stockMinimo: 2,
    })
    const pExento = await ProductService.createProduct({
      nombre: 'Libro Exento Test',
      sku: `${testPrefix}-EX`,
      precioVenta: 500,
      tipoIva: 'EXENTO',
      stockInicial: 5,
      stockMinimo: 1,
    })
    createdProductIds.push(pAfecto.id, pExento.id)

    const key = randomUUID()
    const { venta, deduplicated } = await SalesService.confirmSale({
      items: [
        { productoId: pAfecto.id, cantidad: 2 },
        { productoId: pExento.id, cantidad: 1 },
      ],
      idempotencyKey: key,
    })
    createdSaleIds.push(venta.id)

    expect(deduplicated).toBe(false)
    expect(venta.estado).toBe('CONFIRMADA')
    expect(venta.neto).toBe(2000)
    expect(venta.iva).toBe(380)
    expect(venta.exento).toBe(500)
    expect(venta.total).toBe(2880)

    const updatedAfecto = await ProductService.getProductById(pAfecto.id)
    const updatedExento = await ProductService.getProductById(pExento.id)
    expect(updatedAfecto?.stockActual).toBe(8)
    expect(updatedExento?.stockActual).toBe(4)

    // Idempotencia: repetir la misma clave no duplica venta ni descuenta stock
    const replay = await SalesService.confirmSale({
      items: [
        { productoId: pAfecto.id, cantidad: 2 },
        { productoId: pExento.id, cantidad: 1 },
      ],
      idempotencyKey: key,
    })
    expect(replay.deduplicated).toBe(true)
    expect(replay.venta.id).toBe(venta.id)
    expect((await ProductService.getProductById(pAfecto.id))?.stockActual).toBe(8)

    // Editar producto después de la venta NO altera el snapshot histórico
    await ProductService.updateProduct({
      id: pAfecto.id,
      nombre: 'Café Grano Precio Nuevo',
      sku: `${testPrefix}-AF`,
      descripcion: null,
      precioVenta: 9990,
      tipoIva: 'AFECTO',
      stockMinimo: 2,
    })
    const persistedSale = await SalesService.getSaleById(venta.id)
    const lineAfecto = persistedSale?.detalles.find(
      (d) => d.productoId === pAfecto.id
    )
    expect(lineAfecto?.nombreProducto).toBe('Café Grano Test')
    expect(lineAfecto?.precioUnitario).toBe(1190)
  })

  it('hace rollback completo ante stock insuficiente y rechaza producto inactivo', async () => {
    const pLimited = await ProductService.createProduct({
      nombre: 'Stock Corto Test',
      sku: `${testPrefix}-SHORT`,
      precioVenta: 1000,
      tipoIva: 'AFECTO',
      stockInicial: 2,
      stockMinimo: 1,
    })
    const pInactive = await ProductService.createProduct({
      nombre: 'Inactivo Test',
      sku: `${testPrefix}-INACT`,
      precioVenta: 1000,
      tipoIva: 'AFECTO',
      stockInicial: 5,
      stockMinimo: 1,
    })
    createdProductIds.push(pLimited.id, pInactive.id)
    await ProductService.setProductActive({ id: pInactive.id, activo: false })

    const keyInsuff = randomUUID()
    await expect(
      SalesService.confirmSale({
        items: [{ productoId: pLimited.id, cantidad: 3 }],
        idempotencyKey: keyInsuff,
      })
    ).rejects.toMatchObject({
      code: 'STOCK_INSUFICIENTE',
    } satisfies Partial<AppError>)

    expect((await ProductService.getProductById(pLimited.id))?.stockActual).toBe(2)
    expect(
      await prisma.venta.findUnique({ where: { idempotencyKey: keyInsuff } })
    ).toBeNull()

    await expect(
      SalesService.confirmSale({
        items: [{ productoId: pInactive.id, cantidad: 1 }],
        idempotencyKey: randomUUID(),
      })
    ).rejects.toMatchObject({
      code: 'PRODUCTO_INACTIVO',
    } satisfies Partial<AppError>)
  })

  it('concurrencia: dos ventas simultáneas por la última unidad — solo una gana y stock nunca es negativo', async () => {
    const pLast = await ProductService.createProduct({
      nombre: 'Última Unidad Test',
      sku: `${testPrefix}-LAST`,
      precioVenta: 1500,
      tipoIva: 'AFECTO',
      stockInicial: 1,
      stockMinimo: 0,
    })
    createdProductIds.push(pLast.id)

    const [r1, r2] = await Promise.allSettled([
      SalesService.confirmSale({
        items: [{ productoId: pLast.id, cantidad: 1 }],
        idempotencyKey: randomUUID(),
      }),
      SalesService.confirmSale({
        items: [{ productoId: pLast.id, cantidad: 1 }],
        idempotencyKey: randomUUID(),
      }),
    ])

    const fulfilled = [r1, r2].filter(
      (r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof SalesService.confirmSale>>> =>
        r.status === 'fulfilled'
    )
    const rejected = [r1, r2].filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    )

    for (const f of fulfilled) {
      createdSaleIds.push(f.value.venta.id)
    }

    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0]?.reason as AppError).code).toBe('STOCK_INSUFICIENTE')

    const finalProduct = await ProductService.getProductById(pLast.id)
    expect(finalProduct?.stockActual).toBe(0)
  })

  it('triggers impiden eliminar venta confirmada o modificar sus detalles', async () => {
    const saleId = createdSaleIds[0]!
    await expect(
      prisma.$executeRaw`DELETE FROM ventas WHERE id = ${saleId}::uuid`
    ).rejects.toThrow()

    await expect(
      prisma.$executeRaw`UPDATE venta_detalles SET precio_unitario = 1 WHERE venta_id = ${saleId}::uuid`
    ).rejects.toThrow()
  })
})
