import { NextResponse } from 'next/server'
import { clearSessionCookie, getCurrentSession } from '@/lib/auth'

export const runtime = 'nodejs'

export async function POST() {
  const session = await getCurrentSession({ forceTouch: true })
  if (!session) {
    await clearSessionCookie()
    return NextResponse.json(
      {
        error: {
          code: 'NO_AUTENTICADO',
          message: 'Sesión expirada por inactividad.',
        },
      },
      { status: 401 }
    )
  }

  return NextResponse.json(
    {
      ok: true,
      expiresAt: session.expiresAt.toISOString(),
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}
