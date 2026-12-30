import { randomUUID } from 'node:crypto'
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { AppError } from '@/lib/errors'
import type { DocumentStorage } from './document-storage'

export class LocalDocumentStorage implements DocumentStorage {
  private readonly rootDir: string

  constructor(storageRoot: string) {
    this.rootDir = resolve(storageRoot)
  }

  private resolveSafePath(key: string): string {
    if (!key || typeof key !== 'string') {
      throw new AppError('STORAGE_INVALIDO', 'Clave de almacenamiento inválida.')
    }
    if (isAbsolute(key) || key.includes('\0') || key.includes('..')) {
      throw new AppError(
        'STORAGE_INVALIDO',
        'La clave de almacenamiento contiene una ruta no permitida.'
      )
    }
    const target = resolve(this.rootDir, key)
    const rel = relative(this.rootDir, target)
    if (rel.startsWith('..') || isAbsolute(rel) || rel.length === 0) {
      throw new AppError(
        'STORAGE_INVALIDO',
        'La ruta resuelta escapa del directorio privado de almacenamiento.'
      )
    }
    return target
  }

  async put(key: string, data: Uint8Array): Promise<void> {
    const target = this.resolveSafePath(key)
    const dir = dirname(target)
    await mkdir(dir, { recursive: true })
    const tmpPath = `${target}.${randomUUID()}.tmp`
    await writeFile(tmpPath, data)
    await rename(tmpPath, target)
  }

  async get(key: string): Promise<Uint8Array> {
    const target = this.resolveSafePath(key)
    try {
      const buf = await readFile(target)
      return new Uint8Array(buf)
    } catch {
      throw new AppError(
        'PDF_NO_DISPONIBLE',
        'El archivo PDF no se encuentra disponible en almacenamiento.'
      )
    }
  }

  async exists(key: string): Promise<boolean> {
    const target = this.resolveSafePath(key)
    try {
      await access(target)
      return true
    } catch {
      return false
    }
  }
}
