import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AppError } from '@/lib/errors'
import {
  AuthService,
  type SessionInfo,
} from '@/modules/auth/application/auth.service'
import { SESSION_COOKIE_NAME } from '@/modules/auth/domain/session.rules'

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies()
  // Sin maxAge ni expires: cookie de sesión del navegador (caduca al cerrar el navegador).
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  })
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE_NAME)
}

export async function getSessionTokenFromCookies(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(SESSION_COOKIE_NAME)?.value
}

export async function getCurrentSession(
  options: { touch?: boolean; forceTouch?: boolean } = {}
): Promise<SessionInfo | null> {
  const token = await getSessionTokenFromCookies()
  if (!token) return null
  return AuthService.validateSession(token, options)
}

/**
 * Exige una sesión activa para Server Actions y Route Handlers.
 */
export async function requireSession(): Promise<SessionInfo> {
  const session = await getCurrentSession({ touch: true })
  if (!session) {
    throw new AppError(
      'NO_AUTENTICADO',
      'Tu sesión ha expirado o no estás autenticado. Inicia sesión nuevamente.'
    )
  }
  return session
}

/**
 * Exige una sesión activa en Server Components y redirige a `/login` si falta.
 */
export async function requirePageSession(): Promise<SessionInfo> {
  const session = await getCurrentSession({ touch: true })
  if (!session) {
    redirect('/login')
  }
  return session
}

/**
 * Exige una sesión activa con rol ADMIN para Server Actions y Route Handlers.
 */
export async function requireAdminSession(): Promise<SessionInfo> {
  const session = await requireSession()
  if (session.user.rol !== 'ADMIN') {
    throw new AppError(
      'NO_AUTORIZADO',
      'Solo el administrador tiene acceso a esta operación.'
    )
  }
  return session
}

/**
 * Exige una sesión activa con rol ADMIN en Server Components; redirige si falta.
 */
export async function requireAdminPageSession(): Promise<SessionInfo> {
  const session = await requirePageSession()
  if (session.user.rol !== 'ADMIN') {
    redirect('/')
  }
  return session
}
