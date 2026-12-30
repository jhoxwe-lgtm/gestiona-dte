import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { env } from '@/lib/env'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const checkDb = url.searchParams.get('db') === '1'

  if (!checkDb) {
    return NextResponse.json(
      {
        status: 'ok',
        billingProvider: env.BILLING_PROVIDER,
        storageProvider: env.STORAGE_PROVIDER,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      }
    )
  }

  try {
    await prisma.$queryRaw`SELECT 1`
    return NextResponse.json(
      {
        status: 'ok',
        database: 'connected',
        billingProvider: env.BILLING_PROVIDER,
        storageProvider: env.STORAGE_PROVIDER,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      }
    )
  } catch {
    return NextResponse.json(
      {
        status: 'error',
        database: 'unreachable',
        billingProvider: env.BILLING_PROVIDER,
        storageProvider: env.STORAGE_PROVIDER,
      },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      }
    )
  }
}
