import { NextResponse, type NextRequest } from 'next/server'
import {
  SESSION_COOKIE_NAME,
  sanitizeRedirectPath,
} from '@/modules/auth/domain/session.rules'

const PUBLIC_PATHS = ['/login', '/api/health']

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true
  if (pathname.startsWith('/api/auth/')) return true
  if (pathname.startsWith('/_next/')) return true
  if (pathname === '/favicon.ico') return true
  return false
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (isPublicPath(pathname)) {
    return NextResponse.next()
  }

  const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value)
  if (!hasCookie) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        {
          error: {
            code: 'NO_AUTENTICADO',
            message: 'Autenticación requerida.',
          },
        },
        { status: 401 }
      )
    }

    const loginUrl = new URL('/login', request.url)
    const nextPath = sanitizeRedirectPath(`${pathname}${search}`)
    if (nextPath !== '/') {
      loginUrl.searchParams.set('next', nextPath)
    }
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
