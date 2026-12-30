import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import type { BillingProvider } from './billing-provider'
import { MockBillingProvider } from './mock-billing-provider'

let cachedProvider: BillingProvider | null = null

export function getBillingProvider(): BillingProvider {
  if (cachedProvider) return cachedProvider

  if (env.BILLING_PROVIDER !== 'mock') {
    throw new AppError(
      'PROVEEDOR_NO_DISPONIBLE',
      `Proveedor de facturación no soportado en el MVP: "${String(env.BILLING_PROVIDER)}".`
    )
  }

  const rejectRuts = env.MOCK_REJECT_RUTS.split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  cachedProvider = new MockBillingProvider({ rejectRuts })
  return cachedProvider
}
