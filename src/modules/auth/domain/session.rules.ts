import { createHash, randomBytes } from 'node:crypto'

export const SESSION_COOKIE_NAME = 'gdte_session'

/** Cierre estricto tras 10 minutos de inactividad. */
export const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000

/** Aviso al usuario 60 segundos antes del cierre automático (minuto 9). */
export const WARNING_BEFORE_TIMEOUT_MS = 60 * 1000

/** Intervalo mínimo entre escrituras de actividad en BD durante navegación normal. */
export const ACTIVITY_TOUCH_THROTTLE_MS = 30 * 1000

/** Máximo de intentos fallidos consecutivos antes de bloqueo temporal. */
export const MAX_FAILED_ATTEMPTS = 5

/** Duración del bloqueo temporal por intentos fallidos (5 minutos). */
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000

/** Genera un token opaco criptográficamente seguro de 256 bits. */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Hashea el token de sesión con SHA-256 antes de persistirlo en BD. */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function computeSessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + INACTIVITY_TIMEOUT_MS)
}

export function isSessionExpired(
  expiresAt: Date,
  now: Date = new Date()
): boolean {
  return expiresAt.getTime() <= now.getTime()
}

export function shouldTouchSession(
  lastActivityAt: Date,
  now: Date = new Date()
): boolean {
  return now.getTime() - lastActivityAt.getTime() >= ACTIVITY_TOUCH_THROTTLE_MS
}

export function isAccountLocked(
  lockedUntil: Date | null,
  now: Date = new Date()
): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime()
}

export function getRemainingLockoutMinutes(
  lockedUntil: Date,
  now: Date = new Date()
): number {
  const diffMs = Math.max(0, lockedUntil.getTime() - now.getTime())
  return Math.max(1, Math.ceil(diffMs / 60_000))
}

/**
 * Sanitiza la ruta de redirección post-login para prevenir Open Redirect.
 * Solo permite rutas relativas internas (comienzan por `/` pero no `//`).
 */
export function sanitizeRedirectPath(rawNext: string | null | undefined): string {
  if (!rawNext) return '/'
  const trimmed = rawNext.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/'
  }
  if (trimmed.startsWith('/login')) {
    return '/'
  }
  return trimmed
}
