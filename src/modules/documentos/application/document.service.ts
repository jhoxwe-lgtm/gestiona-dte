import { basename } from 'node:path'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import type { DocumentStorage } from '@/providers/storage/document-storage'
import { getDocumentStorage } from '@/providers/storage/document-storage.factory'

export class DocumentService {
  static async getInvoicePdf(
    facturaId: string,
    storage: DocumentStorage = getDocumentStorage()
  ) {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
      select: {
        id: true,
        estado: true,
        pdfPath: true,
      },
    })

    if (!factura) {
      throw new AppError('FACTURA_NO_ENCONTRADA', 'La factura no existe.')
    }

    if (factura.estado !== 'EMITIDA') {
      throw new AppError(
        'FACTURA_ESTADO_INVALIDO',
        'Solo las facturas emitidas tienen documento PDF.'
      )
    }

    if (!factura.pdfPath) {
      throw new AppError(
        'PDF_NO_DISPONIBLE',
        'Esta factura aún no tiene un archivo PDF generado.'
      )
    }

    const buffer = await storage.get(factura.pdfPath)
    const fileName = basename(factura.pdfPath)
    return { buffer, fileName }
  }
}
