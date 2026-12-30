import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  buildPdfStorageKey,
  formatPdfFileName,
} from '@/modules/documentos/domain/document.rules'
import { LocalDocumentStorage } from '@/providers/storage/local-document-storage'

const tempDirs: string[] = []

describe('Reglas de documentos y LocalDocumentStorage', () => {
  afterEach(async () => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('formatea nombre de archivo PDF usando zona horaria America/Santiago', () => {
    // 2026-12-30T01:30:00Z corresponde al 2026-12-29 22:30 en Santiago (UTC-3)
    const utcNearMidnight = new Date('2026-12-30T01:30:00.000Z')
    const fileName = formatPdfFileName(
      123,
      '12.345.678-5',
      utcNearMidnight,
      'America/Santiago'
    )
    expect(fileName).toBe('F00123_12345678-5_2026-12-29.pdf')
    expect(buildPdfStorageKey(fileName)).toBe(
      'mock/facturas/F00123_12345678-5_2026-12-29.pdf'
    )
  })

  it('LocalDocumentStorage escribe atómicamente, lee y bloquea path traversal', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'gestiona-dte-storage-'))
    tempDirs.push(dir)
    const storage = new LocalDocumentStorage(dir)

    const key = 'mock/facturas/F00001_12345678-5_2026-12-29.pdf'
    const payload = new TextEncoder().encode('%PDF-1.4 test')

    expect(await storage.exists(key)).toBe(false)
    await storage.put(key, payload)
    expect(await storage.exists(key)).toBe(true)

    const readBack = await storage.get(key)
    expect(new TextDecoder().decode(readBack)).toBe('%PDF-1.4 test')

    await expect(storage.get('../secret.txt')).rejects.toThrow()
    await expect(storage.put('/etc/passwd', payload)).rejects.toThrow()
    await expect(storage.get('mock/../../escape.pdf')).rejects.toThrow()
  })
})
