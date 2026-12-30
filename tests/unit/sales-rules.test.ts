import { describe, expect, it } from 'vitest'
import {
  calculateLineAmounts,
  formatSaleNumber,
  sumLineAmounts,
} from '@/modules/ventas/domain/sales.rules'
import { confirmSaleSchema } from '@/modules/ventas/schemas/sales.schema'

describe('Reglas de dominio y esquemas Zod de Ventas', () => {
  it('calcula neto e IVA exactos para $1.190 afecto', () => {
    const res = calculateLineAmounts({
      precioUnitario: 1190,
      cantidad: 1,
      tipoIva: 'AFECTO',
    })
    expect(res).toEqual({ neto: 1000, iva: 190, exento: 0, total: 1190 })
  })

  it('calcula línea exenta sin neto ni IVA', () => {
    const res = calculateLineAmounts({
      precioUnitario: 2500,
      cantidad: 3,
      tipoIva: 'EXENTO',
    })
    expect(res).toEqual({ neto: 0, iva: 0, exento: 7500, total: 7500 })
  })

  it('mantiene invariante neto + iva + exento = total en bordes de redondeo', () => {
    for (const bruto of [100, 101, 150, 999, 1500, 12345]) {
      const line = calculateLineAmounts({
        precioUnitario: bruto,
        cantidad: 3,
        tipoIva: 'AFECTO',
      })
      expect(line.neto + line.iva + line.exento).toBe(line.total)
      expect(line.total).toBe(bruto * 3)
    }
  })

  it('suma totales de carrito mixto afecto + exento y formatea número interno', () => {
    const l1 = calculateLineAmounts({
      precioUnitario: 1190,
      cantidad: 2,
      tipoIva: 'AFECTO',
    })
    const l2 = calculateLineAmounts({
      precioUnitario: 500,
      cantidad: 1,
      tipoIva: 'EXENTO',
    })
    expect(sumLineAmounts([l1, l2])).toEqual({
      neto: 2000,
      iva: 380,
      exento: 500,
      total: 2880,
    })
    expect(formatSaleNumber(1)).toBe('V-000001')
    expect(formatSaleNumber(123n)).toBe('V-000123')
  })

  it('rechaza carrito vacío, productos duplicados o cantidades inválidas', () => {
    const key = '01950000-0000-7000-8000-000000000099'
    const prodId = '01950000-0000-7000-8000-000000000001'

    expect(() =>
      confirmSaleSchema.parse({ items: [], idempotencyKey: key })
    ).toThrow()

    expect(() =>
      confirmSaleSchema.parse({
        items: [
          { productoId: prodId, cantidad: 1 },
          { productoId: prodId, cantidad: 2 },
        ],
        idempotencyKey: key,
      })
    ).toThrow()

    expect(() =>
      confirmSaleSchema.parse({
        items: [{ productoId: prodId, cantidad: 0 }],
        idempotencyKey: key,
      })
    ).toThrow()
  })
})
