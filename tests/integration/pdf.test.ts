import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import { DocumentService } from '@/modules/documentos/application/document.service'
import { PdfService } from '@/modules/documentos/application/pdf.service'
import { BillingService } from '@/modules/facturacion/application/billing.service'
import { ProductService } from '@/modules/productos/application/product.service'
import { MockBillingProvider } from '@/providers/billing/mock-billing-provider'
import { LocalDocumentStorage } from '@/providers/storage/local-document-storage'

const testPrefix = `PDF-TEST-${Date.now()}`
const createdProductIds: string[] = []
const createdSaleIds: string[] = []
const createdInvoiceIds: string[] = []
let tempStorageDir = ''

describe('Integración generación y descarga de PDF (PostgreSQL real + @react-pdf/renderer)', () => {
  afterAll(async () => {
    if (tempStorageDir) {
      await rm(tempStorageDir, { recursive: true, force: true })
    }
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL session_replication_role = 'replica'`
      if (createdInvoiceIds.length > 0) {
        await tx.facturaEvento.deleteMany({
          where: { facturaId: { in: createdInvoiceIds } },
        })
        await tx.facturaDetalle.deleteMany({
          where: { facturaId: { in: createdInvoiceIds } },
        })
        await tx.venta.updateMany({
          where: { facturaId: { in: createdInvoiceIds } },
          data: { facturaId: null },
        })
        await tx.factura.deleteMany({
          where: { id: { in: createdInvoiceIds } },
        })
      }
      if (createdSaleIds.length > 0) {
        await tx.movimientoStock.deleteMany({
          where: { ventaId: { in: createdSaleIds } },
        })
        await tx.ventaDetalle.deleteMany({
          where: { ventaId: { in: createdSaleIds } },
        })
        await tx.venta.deleteMany({
          where: { id: { in: createdSaleIds } },
        })
      }
      if (createdProductIds.length > 0) {
        await tx.movimientoStock.deleteMany({
          where: { productoId: { in: createdProductIds } },
        })
        await tx.producto.deleteMany({
          where: { id: { in: createdProductIds } },
        })
      }
    })
    await prisma.$disconnect()
  })

  it('genera PDF válido (%PDF), guarda pdf_path sin alterar datos históricos y permite descargarlo', async () => {
    tempStorageDir = await mkdtemp(join(tmpdir(), 'gestiona-dte-pdf-int-'))
    const storage = new LocalDocumentStorage(tempStorageDir)

    const p = await ProductService.createProduct({
      nombre: 'Producto PDF Test',
      sku: `${testPrefix}-P1`,
      precioVenta: 1190,
      tipoIva: 'AFECTO',
      stockInicial: 5,
      stockMinimo: 1,
    })
    createdProductIds.push(p.id)

    const { factura } = await BillingService.emitDirectInvoice(
      {
        items: [{ productoId: p.id, cantidad: 2 }],
        receptor: {
          rut: '12345678-5',
          razonSocial: 'Cliente PDF Demo SpA',
          giro: 'Servicios',
          direccion: 'Av. Principal 100',
          comuna: 'Santiago',
        },
        idempotencyKey: randomUUID(),
      },
      new MockBillingProvider()
    )
    createdInvoiceIds.push(factura.id)
    for (const v of factura.ventas) createdSaleIds.push(v.id)

    const generated = await PdfService.generateAndStore(factura.id, storage)
    expect(generated.fileName).toMatch(/^F\d{5}_12345678-5_\d{4}-\d{2}-\d{2}\.pdf$/)
    expect(generated.size).toBeGreaterThan(500)

    const downloaded = await DocumentService.getInvoicePdf(factura.id, storage)
    expect(downloaded.fileName).toBe(generated.fileName)
    const header = new TextDecoder().decode(downloaded.buffer.slice(0, 5))
    expect(header).toBe('%PDF-')

    // Verificar evento PDF_GENERADO y que el monto histórico permanece intacto
    const reloaded = await BillingService.getInvoiceById(factura.id)
    expect(reloaded?.pdfPath).toBe(generated.pdfPath)
    expect(reloaded?.total).toBe(2380)
    expect(reloaded?.eventos.some((e) => e.tipo === 'PDF_GENERADO')).toBe(true)

    // Regenerar PDF sin crear nueva factura
    const regenerated = await PdfService.generateAndStore(factura.id, storage)
    expect(regenerated.pdfPath).toBe(generated.pdfPath)

    // Archivo faltante en storage -> PDF_NO_DISPONIBLE
    const emptyStorage = new LocalDocumentStorage(
      await mkdtemp(join(tmpdir(), 'gestiona-dte-empty-'))
    )
    await expect(
      DocumentService.getInvoicePdf(factura.id, emptyStorage)
    ).rejects.toMatchObject({
      code: 'PDF_NO_DISPONIBLE',
    } satisfies Partial<AppError>)
  })

  it('impide generar PDF para una factura RECHAZADA', async () => {
    const p = await ProductService.createProduct({
      nombre: 'Producto PDF Rechazo',
      sku: `${testPrefix}-REJ`,
      precioVenta: 1000,
      tipoIva: 'AFECTO',
      stockInicial: 3,
      stockMinimo: 1,
    })
    createdProductIds.push(p.id)

    const { factura } = await BillingService.emitDirectInvoice(
      {
        items: [{ productoId: p.id, cantidad: 1 }],
        receptor: {
          rut: '76000000-0',
          razonSocial: 'Receptor Rechazado PDF',
          giro: 'Comercio',
          direccion: 'Calle 9',
          comuna: 'Santiago',
        },
        idempotencyKey: randomUUID(),
      },
      new MockBillingProvider({ rejectRuts: ['76000000-0'] })
    )
    createdInvoiceIds.push(factura.id)
    for (const v of factura.ventas) createdSaleIds.push(v.id)

    const storage = new LocalDocumentStorage(tempStorageDir)
    await expect(
      PdfService.generateAndStore(factura.id, storage)
    ).rejects.toMatchObject({
      code: 'FACTURA_ESTADO_INVALIDO',
    } satisfies Partial<AppError>)
  })
})
