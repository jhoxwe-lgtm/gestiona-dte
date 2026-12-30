import type { TipoIva } from '@/generated/prisma/enums'
import { MAX_CLP_AMOUNT } from '@/lib/money'

export interface LineCalculationInput {
  precioUnitario: number
  cantidad: number
  tipoIva: TipoIva
}

export interface LineAmounts {
  neto: number
  iva: number
  exento: number
  total: number
}

/**
 * Calcula neto, IVA (19%) y exento en enteros CLP con redondeo half-up por línea.
 * Fórmula aprobada (docs/database-design.md §8):
 *   bruto = precio_unitario * cantidad
 *   neto  = floor((bruto * 200 + 119) / 238)
 *   iva   = bruto - neto
 */
export function calculateLineAmounts(input: LineCalculationInput): LineAmounts {
  if (!Number.isInteger(input.precioUnitario) || input.precioUnitario < 0) {
    throw new Error('El precio unitario debe ser un entero no negativo.')
  }
  if (!Number.isInteger(input.cantidad) || input.cantidad <= 0) {
    throw new Error('La cantidad debe ser un entero positivo.')
  }

  const bruto = input.precioUnitario * input.cantidad
  if (bruto > MAX_CLP_AMOUNT) {
    throw new Error('El total de la línea supera el máximo permitido en CLP.')
  }

  if (input.tipoIva === 'EXENTO') {
    return {
      neto: 0,
      iva: 0,
      exento: bruto,
      total: bruto,
    }
  }

  const neto = Math.floor((bruto * 200 + 119) / 238)
  const iva = bruto - neto

  return {
    neto,
    iva,
    exento: 0,
    total: bruto,
  }
}

export function sumLineAmounts(lines: LineAmounts[]): LineAmounts {
  return lines.reduce<LineAmounts>(
    (acc, line) => ({
      neto: acc.neto + line.neto,
      iva: acc.iva + line.iva,
      exento: acc.exento + line.exento,
      total: acc.total + line.total,
    }),
    { neto: 0, iva: 0, exento: 0, total: 0 }
  )
}

export function formatSaleNumber(seq: bigint | number): string {
  return `V-${String(seq).padStart(6, '0')}`
}
