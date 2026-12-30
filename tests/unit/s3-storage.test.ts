import { describe, expect, it, vi } from 'vitest'
import type { S3Client } from '@aws-sdk/client-s3'
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3'
import { AppError } from '@/lib/errors'
import { S3DocumentStorage } from '@/providers/storage/s3-document-storage'

function createMockClient(sendImpl: (cmd: unknown) => Promise<unknown>) {
  const send = vi.fn(sendImpl)
  return { client: { send } as unknown as S3Client, send }
}

describe('S3DocumentStorage (Cloudflare R2 / S3)', () => {
  const baseConfig = {
    endpoint: 'https://example.r2.cloudflarestorage.com',
    region: 'auto',
    bucket: 'gestiona-dte-docs',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
  }

  it('sube, consulta existencia y descarga un PDF usando prefijo seguro', async () => {
    const payload = new Uint8Array([37, 80, 68, 70]) // %PDF
    const { client, send } = createMockClient(async (cmd) => {
      if (cmd instanceof PutObjectCommand) return {}
      if (cmd instanceof HeadObjectCommand) return {}
      if (cmd instanceof GetObjectCommand) {
        return {
          Body: {
            transformToByteArray: async () => payload,
          },
        }
      }
      throw new Error('Unexpected command')
    })

    const storage = new S3DocumentStorage({
      ...baseConfig,
      prefix: '/certificacion/',
      client,
    })

    await storage.put('mock/facturas/F00001_12345678-5_2026-12-30.pdf', payload)
    expect(await storage.exists('mock/facturas/F00001_12345678-5_2026-12-30.pdf')).toBe(
      true
    )
    const downloaded = await storage.get(
      'mock/facturas/F00001_12345678-5_2026-12-30.pdf'
    )

    expect(downloaded).toEqual(payload)
    expect(send).toHaveBeenCalledTimes(3)
    const putCmd = send.mock.calls[0]?.[0] as PutObjectCommand
    expect(putCmd.input.Bucket).toBe('gestiona-dte-docs')
    expect(putCmd.input.Key).toBe(
      'certificacion/mock/facturas/F00001_12345678-5_2026-12-30.pdf'
    )
    expect(putCmd.input.ContentType).toBe('application/pdf')
  })

  it('mapea NoSuchKey / 404 a AppError PDF_NO_DISPONIBLE en get y false en exists', async () => {
    const notFound = Object.assign(new Error('Not found'), {
      name: 'NoSuchKey',
      $metadata: { httpStatusCode: 404 },
    })
    const { client } = createMockClient(async () => {
      throw notFound
    })

    const storage = new S3DocumentStorage({ ...baseConfig, client })

    expect(await storage.exists('mock/facturas/inexistente.pdf')).toBe(false)
    await expect(
      storage.get('mock/facturas/inexistente.pdf')
    ).rejects.toMatchObject({
      code: 'PDF_NO_DISPONIBLE',
    })
  })

  it('rechaza claves con path traversal o rutas absolutas', async () => {
    const { client, send } = createMockClient(async () => ({}))
    const storage = new S3DocumentStorage({ ...baseConfig, client })

    const invalidKeys = [
      '',
      '../secreto.pdf',
      'mock/../../etc/passwd',
      '/etc/passwd',
      'C:\\Windows\\win.ini',
      'mock/facturas/file\0.pdf',
    ]

    for (const key of invalidKeys) {
      await expect(storage.get(key)).rejects.toBeInstanceOf(AppError)
      await expect(storage.get(key)).rejects.toMatchObject({
        code: 'STORAGE_INVALIDO',
      })
    }

    expect(send).not.toHaveBeenCalled()
  })
})
