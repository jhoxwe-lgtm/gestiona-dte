import { normalizeRut } from '@/lib/rut'

export const SIMULATION_BANNER_TEXT =
  'DOCUMENTO DE SIMULACIÓN — SIN VALIDEZ TRIBUTARIA'

export const SIMULATION_STAMP_TEXT =
  'TIMBRE ELECTRÓNICO SIMULADO — SIN VALIDEZ TRIBUTARIA'

export function formatDateInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((p) => p.type === 'year')?.value ?? '0000'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

export function formatPdfFileName(
  folioSimulado: number,
  rutReceptor: string,
  fechaEmision: Date,
  timeZone = 'America/Santiago'
): string {
  const folioStr = String(folioSimulado).padStart(5, '0')
  const rutClean = normalizeRut(rutReceptor) || rutReceptor.replace(/[^0-9kK-]/g, '')
  const dateStr = formatDateInTimeZone(fechaEmision, timeZone)
  return `F${folioStr}_${rutClean}_${dateStr}.pdf`
}

export function buildPdfStorageKey(fileName: string): string {
  return `mock/facturas/${fileName}`
}
