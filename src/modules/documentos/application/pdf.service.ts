import { prisma } from '@/lib/db'
import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import type { DocumentStorage } from '@/providers/storage/document-storage'
import { getDocumentStorage } from '@/providers/storage/document-storage.factory'
import { buildPdfStorageKey, formatPdfFileName } from '../domain/document.rules'
import { renderInvoicePdfBuffer } from '../infrastructure/invoice-pdf'

export class PdfService {
  static async generateAndStore(
    facturaId: string,
    storage: DocumentStorage = getDocumentStorage()
  ) {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
      include: {
        detalles: { orderBy: { nombreProducto: 'asc' } },
      },
    })

    if (!factura) {
      throw new AppError('FACTURA_NO_ENCONTRADA', 'La factura no existe.')
    }

    if (
      factura.estado !== 'EMITIDA' ||
      factura.folioSimulado === null ||
      factura.fechaEmisionEfectiva === null
    ) {
      throw new AppError(
        'FACTURA_ESTADO_INVALIDO',
        'Solo se puede generar PDF para facturas en estado EMITIDA con folio asignado.'
      )
    }

    const fileName = formatPdfFileName(
      factura.folioSimulado,
      factura.rutReceptor,
      factura.fechaEmisionEfectiva,
      env.APP_TIMEZONE
    )
    const storageKey = buildPdfStorageKey(fileName)

    try {
      const pdfBytes = await renderInvoicePdfBuffer({
        id: factura.id,
        folioSimulado: factura.folioSimulado,
        tipoDocumento: factura.tipoDocumento,
        fechaEmisionEfectiva: factura.fechaEmisionEfectiva,
        timeZone: env.APP_TIMEZONE,
        emisor: {
          rut: factura.emisorRut,
          razonSocial: factura.emisorRazonSocial,
          giro: factura.emisorGiro,
          direccion: factura.emisorDireccion,
          comuna: factura.emisorComuna,
          correo: factura.emisorCorreo,
        },
        receptor: {
          rut: factura.rutReceptor,
          razonSocial: factura.razonSocial,
          giro: factura.giro,
          direccion: factura.direccion,
          comuna: factura.comuna,
          correo: factura.correo,
          telefono: factura.telefono,
        },
        lines: factura.detalles.map((d) => ({
          sku: d.sku,
          nombreProducto: d.nombreProducto,
          cantidad: d.cantidad,
          precioUnitario: d.precioUnitario,
          tipoIva: d.tipoIva,
          total: d.total,
        })),
        totals: {
          neto: factura.neto,
          iva: factura.iva,
          exento: factura.exento,
          total: factura.total,
        },
      })

      await storage.put(storageKey, pdfBytes)

      await prisma.factura.update({
        where: { id: factura.id },
        data: { pdfPath: storageKey },
      })

      await prisma.facturaEvento.create({
        data: {
          facturaId: factura.id,
          tipo: 'PDF_GENERADO',
          estadoAnterior: factura.estado,
          estadoNuevo: factura.estado,
          codigo: 'PDF_OK',
          mensaje: `PDF simulado generado: ${fileName}`,
        },
      })

      return { pdfPath: storageKey, fileName, size: pdfBytes.byteLength }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error desconocido al generar PDF'
      await prisma.facturaEvento.create({
        data: {
          facturaId: factura.id,
          tipo: 'PDF_ERROR',
          estadoAnterior: factura.estado,
          estadoNuevo: factura.estado,
          codigo: 'PDF_ERROR',
          mensaje: message,
        },
      })
      throw err
    }
  }
}
