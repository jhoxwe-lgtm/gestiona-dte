import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

describe('Validación de entorno y configuración Prisma', () => {
  const originalEnv = { ...process.env }

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.resetModules()
    vi.unmock('dotenv/config')
  })

  it('acepta BILLING_PROVIDER=mock y rechaza valores distintos en el MVP', async () => {
    process.env.BILLING_PROVIDER = 'mock'
    vi.resetModules()
    const { env } = await import('@/lib/env')
    expect(env.BILLING_PROVIDER).toBe('mock')

    process.env.BILLING_PROVIDER = 'sii'
    vi.resetModules()
    await expect(import('@/lib/env')).rejects.toThrow(z.ZodError)

    process.env.BILLING_PROVIDER = 'otro'
    vi.resetModules()
    await expect(import('@/lib/env')).rejects.toThrow(z.ZodError)
  })

  it('prisma.config.ts falla con mensaje claro cuando DATABASE_URL no está definida', async () => {
    // Evitar que dotenv/config recargue .env durante la prueba
    vi.doMock('dotenv/config', () => ({}))
    delete process.env.DATABASE_URL
    vi.resetModules()

    await expect(import('../../prisma.config')).rejects.toThrow(
      'DATABASE_URL no está definida'
    )
  })
})
