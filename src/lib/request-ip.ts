/**
 * Extrae la IP del cliente desde cabeceras HTTP estándar (proxy o local).
 * Normaliza prefijos IPv6 mapeados a IPv4 (`::ffff:127.0.0.1` -> `127.0.0.1`).
 */
export function extractClientIp(
  headersList: Pick<Headers, 'get'>
): string {
  const forwardedFor = headersList.get('x-forwarded-for')
  const realIp = headersList.get('x-real-ip')

  const raw =
    forwardedFor?.split(',')[0]?.trim() ||
    realIp?.trim() ||
    '127.0.0.1'

  const normalized = raw.startsWith('::ffff:') ? raw.slice(7) : raw
  return normalized.slice(0, 64) || '127.0.0.1'
}
