import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import type { DocumentStorage } from './document-storage'
import { LocalDocumentStorage } from './local-document-storage'

let cachedStorage: DocumentStorage | null = null

export function getDocumentStorage(): DocumentStorage {
  if (cachedStorage) return cachedStorage

  if (env.STORAGE_PROVIDER !== 'local') {
    throw new AppError(
      'STORAGE_INVALIDO',
      `Proveedor de almacenamiento no soportado: "${String(env.STORAGE_PROVIDER)}".`
    )
  }

  cachedStorage = new LocalDocumentStorage(env.STORAGE_ROOT)
  return cachedStorage
}
