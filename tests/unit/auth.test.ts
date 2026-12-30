import { describe, expect, it } from 'vitest'
import {
  hashPassword,
  verifyDummyPassword,
  verifyPassword,
} from '@/modules/auth/domain/password'
import {
  computeSessionExpiry,
  generateSessionToken,
  getRemainingLockoutMinutes,
  hashSessionToken,
  INACTIVITY_TIMEOUT_MS,
  isAccountLocked,
  isSessionExpired,
  sanitizeRedirectPath,
  shouldTouchSession,
} from '@/modules/auth/domain/session.rules'

describe('Auth domain (password & session rules)', () => {
  it('hashea y verifica contraseñas con scrypt y sal única', async () => {
    const hash1 = await hashPassword('ClaveSegura#2026')
    const hash2 = await hashPassword('ClaveSegura#2026')

    expect(hash1).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/)
    expect(hash1).not.toBe(hash2)
    expect(await verifyPassword('ClaveSegura#2026', hash1)).toBe(true)
    expect(await verifyPassword('ClaveIncorrecta', hash1)).toBe(false)
    expect(await verifyPassword('ClaveSegura#2026', 'formato-invalido')).toBe(false)
  })

  it('ejecuta verifyDummyPassword sin lanzar error', async () => {
    await expect(verifyDummyPassword('cualquiera')).resolves.toBeUndefined()
  })

  it('genera tokens opacos únicos y produce hashes SHA-256 deterministas', () => {
    const t1 = generateSessionToken()
    const t2 = generateSessionToken()
    expect(t1).not.toBe(t2)
    expect(t1.length).toBeGreaterThanOrEqual(40)

    const h1 = hashSessionToken(t1)
    expect(h1).toHaveLength(64)
    expect(hashSessionToken(t1)).toBe(h1)
  })

  it('aplica expiración estricta a los 10 minutos de inactividad', () => {
    const base = new Date('2026-12-30T12:00:00.000Z')
    const expiresAt = computeSessionExpiry(base)

    expect(expiresAt.getTime() - base.getTime()).toBe(INACTIVITY_TIMEOUT_MS)
    expect(isSessionExpired(expiresAt, new Date(base.getTime() + 9 * 60_000))).toBe(false)
    expect(isSessionExpired(expiresAt, new Date(base.getTime() + 10 * 60_000))).toBe(true)
  })

  it('throttlea actualización de actividad a intervalos de 30 segundos', () => {
    const last = new Date('2026-12-30T12:00:00.000Z')
    expect(shouldTouchSession(last, new Date('2026-12-30T12:00:15.000Z'))).toBe(false)
    expect(shouldTouchSession(last, new Date('2026-12-30T12:00:30.000Z'))).toBe(true)
  })

  it('calcula bloqueo temporal y minutos restantes correctamente', () => {
    const now = new Date('2026-12-30T12:00:00.000Z')
    const lockedUntil = new Date('2026-12-30T12:04:10.000Z')

    expect(isAccountLocked(null, now)).toBe(false)
    expect(isAccountLocked(new Date('2026-12-30T11:59:59.000Z'), now)).toBe(false)
    expect(isAccountLocked(lockedUntil, now)).toBe(true)
    expect(getRemainingLockoutMinutes(lockedUntil, now)).toBe(5)
  })

  it('sanitiza rutas de redirección previniendo Open Redirect', () => {
    expect(sanitizeRedirectPath(undefined)).toBe('/')
    expect(sanitizeRedirectPath('')).toBe('/')
    expect(sanitizeRedirectPath('https://evil.com')).toBe('/')
    expect(sanitizeRedirectPath('//evil.com/phish')).toBe('/')
    expect(sanitizeRedirectPath('/login')).toBe('/')
    expect(sanitizeRedirectPath('/facturas?page=2')).toBe('/facturas?page=2')
  })
})
