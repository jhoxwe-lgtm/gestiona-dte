'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ZodError } from 'zod'
import {
  clearSessionCookie,
  getSessionTokenFromCookies,
  setSessionCookie,
} from '@/lib/auth'
import { AppError } from '@/lib/errors'
import { extractClientIp } from '@/lib/request-ip'
import { AuthService } from '@/modules/auth/application/auth.service'
import { sanitizeRedirectPath } from '@/modules/auth/domain/session.rules'

export interface LoginActionState {
  error?: string
  username?: string
  rememberMe?: boolean
  fieldErrors?: {
    username?: string[]
    password?: string[]
  }
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const username = String(formData.get('username') ?? '')
  const password = String(formData.get('password') ?? '')
  const rememberMe = formData.get('rememberMe') === 'on'
  const nextPath = sanitizeRedirectPath(
    String(formData.get('next') ?? '/')
  )

  try {
    const hdrs = await headers()
    const userAgent = hdrs.get('user-agent')
    const ipAddress = extractClientIp(hdrs)
    const { token } = await AuthService.authenticate({
      username,
      password,
      userAgent,
      ipAddress,
    })

    await setSessionCookie(token)
  } catch (err) {
    if (err instanceof ZodError) {
      const fieldErrors: LoginActionState['fieldErrors'] = {}
      for (const issue of err.issues) {
        const key = issue.path[0]
        if (key === 'username' || key === 'password') {
          fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message]
        }
      }
      return {
        error: 'Revisa los datos ingresados.',
        username,
        rememberMe,
        fieldErrors,
      }
    }

    if (err instanceof AppError) {
      return { error: err.message, username, rememberMe }
    }

    console.error('Error inesperado en loginAction:', err)
    return {
      error: 'No fue posible iniciar sesión. Intenta nuevamente.',
      username,
      rememberMe,
    }
  }

  redirect(nextPath)
}

export async function logoutAction(): Promise<void> {
  const token = await getSessionTokenFromCookies()
  if (token) {
    const hdrs = await headers()
    await AuthService.revokeSession(token, {
      ipAddress: extractClientIp(hdrs),
      userAgent: hdrs.get('user-agent'),
    })
  }
  await clearSessionCookie()
  redirect('/login?reason=logout')
}
