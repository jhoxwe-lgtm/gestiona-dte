import { describe, expect, it } from 'vitest'
import { isLowStock, normalizeSku } from '@/modules/productos/domain/product.rules'
import {
  createProductSchema,
  updateProductSchema,
} from '@/modules/productos/schemas/product.schema'
import { replenishStockSchema } from '@/modules/inventario/schemas/inventory.schema'

describe('Reglas de dominio y esquemas Zod de Productos e Inventario', () => {
  it('normaliza SKU a mayúsculas y convierte vacíos a null', () => {
    expect(normalizeSku('  prod-010  ')).toBe('PROD-010')
    expect(normalizeSku('   ')).toBeNull()
    expect(normalizeSku(null)).toBeNull()
    expect(normalizeSku(undefined)).toBeNull()
  })

  it('detecta alerta de stock bajo cuando stockActual <= stockMinimo', () => {
    expect(isLowStock(10, 10)).toBe(true)
    expect(isLowStock(5, 10)).toBe(true)
    expect(isLowStock(11, 10)).toBe(false)
  })

  it('valida precios enteros CLP y rechaza decimales o fuera de rango', () => {
    const valid = createProductSchema.parse({
      nombre: 'Agua mineral',
      sku: '  agua-500 ',
      precioVenta: 1190,
      tipoIva: 'AFECTO',
      stockInicial: 15,
      stockMinimo: 5,
    })
    expect(valid.sku).toBe('AGUA-500')

    expect(() =>
      createProductSchema.parse({
        nombre: 'Decimal',
        precioVenta: 1190.5,
        tipoIva: 'AFECTO',
      })
    ).toThrow()

    expect(() =>
      createProductSchema.parse({
        nombre: 'Negativo',
        precioVenta: -1,
        tipoIva: 'EXENTO',
      })
    ).toThrow()

    expect(() =>
      createProductSchema.parse({
        nombre: 'Excedido',
        precioVenta: 2_000_000_001,
        tipoIva: 'AFECTO',
      })
    ).toThrow()
  })

  it('updateProductSchema no incluye campos de stockActual ni stockInicial', () => {
    const shape = updateProductSchema.shape
    expect('stockActual' in shape).toBe(false)
    expect('stockInicial' in shape).toBe(false)
  })

  it('replenishStockSchema exige cantidad positiva y motivo legible', () => {
    expect(() =>
      replenishStockSchema.parse({
        productoId: '01950000-0000-7000-8000-000000000001',
        cantidad: 0,
        motivo: 'Reposición',
        idempotencyKey: 'key-12345678',
      })
    ).toThrow()

    expect(() =>
      replenishStockSchema.parse({
        productoId: '01950000-0000-7000-8000-000000000001',
        cantidad: 5,
        motivo: 'OK',
        idempotencyKey: 'key-12345678',
      })
    ).toThrow()
  })
})
