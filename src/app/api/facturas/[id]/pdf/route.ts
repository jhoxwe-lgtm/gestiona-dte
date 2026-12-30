import { NextResponse } from 'next/server'
import { requireSession } from '@/lib/auth'
import { AppError } from '@/lib/errors'
import { DocumentService } from '@/modules/documentos/application/document.service'

export const runtime = 'nodejs'

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const url = new URL(request.url)
  const download = url.searchParams.get('download') === '1'

  try {
    await requireSession()
    const { buffer, fileName } = await DocumentService.getInvoicePdf(id)
    const disposition = download ? 'attachment' : 'inline'
    const arrayBuffer = buffer.buffer.slice(
      buffer.byteOffset,
      buffer.byteOffset + buffer.byteLength
    ) as ArrayBuffer

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${fileName}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (err) {
    if (err instanceof AppError) {
      const status =
        err.code === 'NO_AUTENTICADO'
          ? 401
          : err.code === 'FACTURA_NO_ENCONTRADA' || err.code === 'PDF_NO_DISPONIBLE'
            ? 404
            : err.code === 'FACTURA_ESTADO_INVALIDO'
              ? 409
              : 400
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status }
      )
    }
    console.error('Error sirviendo PDF de factura:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Error interno al obtener el PDF.' } },
      { status: 500 }
    )
  }
}
