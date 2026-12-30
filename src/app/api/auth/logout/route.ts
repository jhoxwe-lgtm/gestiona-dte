import { NextRequest, NextResponse } from 'next/server'
import { clearSessionCookie, getSessionTokenFromCookies } from '@/lib/auth'
import { extractClientIp } from '@/lib/request-ip'
import { AuthService } from '@/modules/auth/application/auth.service'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const token = await getSessionTokenFromCookies()
  if (token) {
    await AuthService.revokeSession(token, {
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get('user-agent'),
    })
  }
  await clearSessionCookie()

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}
