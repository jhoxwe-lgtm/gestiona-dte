import 'dotenv/config'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import { ProductService } from '@/modules/productos/application/product.service'
import { InventoryService } from '@/modules/inventario/application/inventory.service'

const testPrefix = `TEST-${Date.now()}`
const createdProductIds: string[] = []

describe('Integración Productos e Inventario (PostgreSQL real)', () => {
  afterAll(async () => {
    if (createdProductIds.length > 0) {
      await prisma.movimientoStock.deleteMany({
        where: { productoId: { in: createdProductIds } },
      })
      await prisma.producto.deleteMany({
        where: { id: { in: createdProductIds } },
      })
    }
    await prisma.$disconnect()
  })

  it('crea producto con stock inicial y genera exactamente un movimiento ENTRADA', async () => {
    const sku = `${testPrefix}-001`
    const created = await ProductService.createProduct({
      nombre: 'Producto Test Con Stock',
      sku,
      precioVenta: 2500,
      tipoIva: 'AFECTO',
      stockInicial: 25,
      stockMinimo: 5,
    })
    createdProductIds.push(created.id)

    expect(created.sku).toBe(sku.toUpperCase())
    expect(created.stockActual).toBe(25)

    const movements = await prisma.movimientoStock.findMany({
      where: { productoId: created.id },
    })
    expect(movements).toHaveLength(1)
    expect(movements[0]?.tipoMovimiento).toBe('ENTRADA')
    expect(movements[0]?.cantidad).toBe(25)
  })

  it('crea producto con stock inicial 0 sin generar movimientos', async () => {
    const sku = `${testPrefix}-002`
    const created = await ProductService.createProduct({
      nombre: 'Producto Test Sin Stock',
      sku,
      precioVenta: 1000,
      tipoIva: 'EXENTO',
      stockInicial: 0,
      stockMinimo: 2,
    })
    createdProductIds.push(created.id)

    const movements = await prisma.movimientoStock.findMany({
      where: { productoId: created.id },
    })
    expect(movements).toHaveLength(0)
  })

  it('rechaza SKU duplicado con error SKU_DUPLICADO', async () => {
    const sku = `${testPrefix}-001`
    await expect(
      ProductService.createProduct({
        nombre: 'Duplicado',
        sku: sku.toLowerCase(),
        precioVenta: 1000,
        tipoIva: 'AFECTO',
        stockInicial: 0,
        stockMinimo: 0,
      })
    ).rejects.toMatchObject({
      code: 'SKU_DUPLICADO',
    } satisfies Partial<AppError>)
  })

  it('edita producto sin alterar stock_actual y permite desactivarlo sin borrarlo', async () => {
    const targetId = createdProductIds[0]!
    const updated = await ProductService.updateProduct({
      id: targetId,
      nombre: 'Producto Test Editado',
      sku: `${testPrefix}-001-EDIT`,
      descripcion: 'Editado en test',
      precioVenta: 3000,
      tipoIva: 'EXENTO',
      stockMinimo: 8,
    })

    expect(updated.nombre).toBe('Producto Test Editado')
    expect(updated.precioVenta).toBe(3000)
    expect(updated.tipoIva).toBe('EXENTO')
    expect(updated.stockActual).toBe(25)

    const deactivated = await ProductService.setProductActive({
      id: targetId,
      activo: false,
    })
    expect(deactivated.activo).toBe(false)

    // Reactivar para las siguientes pruebas
    const reactivated = await ProductService.setProductActive({
      id: targetId,
      activo: true,
    })
    expect(reactivated.activo).toBe(true)
  })

  it('InventoryService.replenish actualiza stock y movimiento en una transacción y es idempotente', async () => {
    const targetId = createdProductIds[0]!
    const key = `test:replenish:${testPrefix}:1`

    const first = await InventoryService.replenish({
      productoId: targetId,
      cantidad: 15,
      motivo: 'Reposición de prueba',
      idempotencyKey: key,
    })
    expect(first.deduplicated).toBe(false)
    expect(first.movement.producto.stockActual).toBe(40)

    const second = await InventoryService.replenish({
      productoId: targetId,
      cantidad: 15,
      motivo: 'Reposición de prueba',
      idempotencyKey: key,
    })
    expect(second.deduplicated).toBe(true)
    expect(second.movement.id).toBe(first.movement.id)

    const product = await ProductService.getProductById(targetId)
    expect(product?.stockActual).toBe(40)
  })
})
