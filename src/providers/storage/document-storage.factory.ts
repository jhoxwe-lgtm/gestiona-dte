import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import type { DocumentStorage } from './document-storage'
import { LocalDocumentStorage } from './local-document-storage'
import { S3DocumentStorage } from './s3-document-storage'

let cachedStorage: DocumentStorage | null = null

export function getDocumentStorage(): DocumentStorage {
  if (cachedStorage) return cachedStorage

  if (env.STORAGE_PROVIDER === 'local') {
    cachedStorage = new LocalDocumentStorage(env.STORAGE_ROOT)
    return cachedStorage
  }

  if (env.STORAGE_PROVIDER === 's3') {
    if (
      !env.S3_ENDPOINT ||
      !env.S3_BUCKET ||
      !env.S3_ACCESS_KEY_ID ||
      !env.S3_SECRET_ACCESS_KEY
    ) {
      throw new AppError(
        'STORAGE_INVALIDO',
        'Configuración S3/R2 incompleta: S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID y S3_SECRET_ACCESS_KEY son obligatorios.'
      )
    }

    cachedStorage = new S3DocumentStorage({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      prefix: env.S3_PREFIX,
    })
    return cachedStorage
  }

  throw new AppError(
    'STORAGE_INVALIDO',
    `Proveedor de almacenamiento no soportado: "${String(env.STORAGE_PROVIDER)}".`
  )
}
