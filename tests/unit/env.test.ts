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

  it('acepta STORAGE_PROVIDER=local sin variables S3 y usa DB_POOL_MAX=5 por defecto', async () => {
    process.env.STORAGE_PROVIDER = 'local'
    delete process.env.S3_ENDPOINT
    delete process.env.S3_BUCKET
    delete process.env.S3_ACCESS_KEY_ID
    delete process.env.S3_SECRET_ACCESS_KEY
    delete process.env.DB_POOL_MAX
    vi.resetModules()

    const { env } = await import('@/lib/env')
    expect(env.STORAGE_PROVIDER).toBe('local')
    expect(env.DB_POOL_MAX).toBe(5)
  })

  it('rechaza STORAGE_PROVIDER=s3 cuando falta S3_ENDPOINT o no es una URL válida', async () => {
    process.env.STORAGE_PROVIDER = 's3'
    delete process.env.S3_ENDPOINT
    process.env.S3_BUCKET = 'gestiona-dte-docs'
    process.env.S3_ACCESS_KEY_ID = 'test-key-id'
    process.env.S3_SECRET_ACCESS_KEY = 'test-secret-key'
    vi.resetModules()

    await expect(import('@/lib/env')).rejects.toThrow(z.ZodError)

    process.env.S3_ENDPOINT = 'not-a-valid-url'
    vi.resetModules()

    await expect(import('@/lib/env')).rejects.toThrow(z.ZodError)
  })

  it('rechaza STORAGE_PROVIDER=s3 cuando faltan credenciales o bucket', async () => {
    process.env.STORAGE_PROVIDER = 's3'
    process.env.S3_ENDPOINT = 'https://example.r2.cloudflarestorage.com'
    process.env.S3_BUCKET = 'gestiona-dte-docs'
    process.env.S3_ACCESS_KEY_ID = 'test-key-id'
    delete process.env.S3_SECRET_ACCESS_KEY
    vi.resetModules()

    await expect(import('@/lib/env')).rejects.toThrow(z.ZodError)
  })

  it('acepta STORAGE_PROVIDER=s3 cuando S3_ENDPOINT, bucket y credenciales son válidos', async () => {
    process.env.STORAGE_PROVIDER = 's3'
    process.env.S3_ENDPOINT = 'https://example.r2.cloudflarestorage.com'
    process.env.S3_BUCKET = 'gestiona-dte-docs'
    process.env.S3_ACCESS_KEY_ID = 'test-key-id'
    process.env.S3_SECRET_ACCESS_KEY = 'test-secret-key'
    process.env.S3_FORCE_PATH_STYLE = 'false'
    vi.resetModules()

    const { env } = await import('@/lib/env')
    expect(env.STORAGE_PROVIDER).toBe('s3')
    expect(env.S3_ENDPOINT).toBe('https://example.r2.cloudflarestorage.com')
    expect(env.S3_REGION).toBe('auto')
    expect(env.S3_FORCE_PATH_STYLE).toBe(false)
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
