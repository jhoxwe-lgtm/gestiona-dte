/**
 * Normalización y validación de RUT chileno (módulo 11).
 * Comprueba formato y dígito verificador; NO consulta existencia en SII.
 */

export function cleanRut(raw: string): string {
  return raw.replace(/[^0-9kK]/g, '').toUpperCase()
}

export function normalizeRut(raw: string): string {
  const cleaned = cleanRut(raw)
  if (cleaned.length < 2) return ''
  const dv = cleaned.slice(-1)
  const rawBody = cleaned.slice(0, -1).replace(/^0+/, '')
  const body = rawBody.length > 0 ? rawBody : '0'
  return `${body}-${dv}`
}

export function calculateRutDv(body: string): string {
  let sum = 0
  let multiplier = 2
  for (let i = body.length - 1; i >= 0; i--) {
    const digit = Number(body[i])
    sum += digit * multiplier
    multiplier = multiplier === 7 ? 2 : multiplier + 1
  }
  const remainder = 11 - (sum % 11)
  if (remainder === 11) return '0'
  if (remainder === 10) return 'K'
  return String(remainder)
}

export function isValidRut(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false
  // Rechazar caracteres ajenos a dígitos, puntos, guion, espacios o K/k
  if (!/^[0-9.\-\s]+[kK]?$/.test(raw.trim())) return false
  const normalized = normalizeRut(raw)
  const match = normalized.match(/^([0-9]{1,8})-([0-9K])$/)
  if (!match) return false
  const [, body, dv] = match
  if (!body || !dv || body === '0') return false
  return calculateRutDv(body) === dv
}

export function formatRutDisplay(raw: string): string {
  const normalized = normalizeRut(raw)
  const [body, dv] = normalized.split('-')
  if (!body || !dv) return raw
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${formattedBody}-${dv}`
}
