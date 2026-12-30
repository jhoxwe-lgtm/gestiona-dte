import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { AppError } from '@/lib/errors'
import type { DocumentStorage } from './document-storage'

export interface S3DocumentStorageConfig {
  endpoint: string
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  forcePathStyle?: boolean
  prefix?: string
  client?: S3Client
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as {
    name?: string
    Code?: string
    $metadata?: { httpStatusCode?: number }
  }
  return (
    e.name === 'NoSuchKey' ||
    e.name === 'NotFound' ||
    e.Code === 'NoSuchKey' ||
    e.Code === 'NotFound' ||
    e.$metadata?.httpStatusCode === 404
  )
}

function resolveContentType(key: string): string {
  const lower = key.toLowerCase()
  if (lower.endsWith('.xml')) return 'application/xml'
  return 'application/pdf'
}

export class S3DocumentStorage implements DocumentStorage {
  private readonly client: S3Client
  private readonly bucket: string
  private readonly prefix: string

  constructor(config: S3DocumentStorageConfig) {
    this.bucket = config.bucket
    this.prefix = (config.prefix ?? '').replace(/^\/+|\/+$/g, '')
    this.client =
      config.client ??
      new S3Client({
        endpoint: config.endpoint,
        region: config.region,
        forcePathStyle: config.forcePathStyle ?? true,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      })
  }

  private resolveSafeObjectKey(key: string): string {
    if (!key || typeof key !== 'string') {
      throw new AppError('STORAGE_INVALIDO', 'Clave de almacenamiento inválida.')
    }
    if (
      key.startsWith('/') ||
      key.startsWith('\\') ||
      key.includes('\0') ||
      key.includes('\\') ||
      /^[a-zA-Z]:/.test(key)
    ) {
      throw new AppError(
        'STORAGE_INVALIDO',
        'La clave de almacenamiento contiene una ruta no permitida.'
      )
    }

    const segments = key.split('/')
    if (
      segments.some(
        (seg) => seg.length === 0 || seg === '.' || seg === '..'
      )
    ) {
      throw new AppError(
        'STORAGE_INVALIDO',
        'La clave de almacenamiento contiene segmentos no permitidos.'
      )
    }

    const normalized = segments.join('/')
    return this.prefix ? `${this.prefix}/${normalized}` : normalized
  }

  async put(key: string, data: Uint8Array): Promise<void> {
    const objectKey = this.resolveSafeObjectKey(key)
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: data,
        ContentType: resolveContentType(objectKey),
      })
    )
  }

  async get(key: string): Promise<Uint8Array> {
    const objectKey = this.resolveSafeObjectKey(key)
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: objectKey,
        })
      )
      if (!response.Body) {
        throw new AppError(
          'PDF_NO_DISPONIBLE',
          'El archivo PDF no se encuentra disponible en almacenamiento.'
        )
      }
      return await response.Body.transformToByteArray()
    } catch (err) {
      if (err instanceof AppError) throw err
      if (isNotFoundError(err)) {
        throw new AppError(
          'PDF_NO_DISPONIBLE',
          'El archivo PDF no se encuentra disponible en almacenamiento.'
        )
      }
      throw err
    }
  }

  async exists(key: string): Promise<boolean> {
    const objectKey = this.resolveSafeObjectKey(key)
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: objectKey,
        })
      )
      return true
    } catch (err) {
      if (isNotFoundError(err)) return false
      throw err
    }
  }
}
