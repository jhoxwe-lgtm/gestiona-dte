'use server'

import { revalidatePath } from 'next/cache'
import { requireSession } from '@/lib/auth'
import { ok, toActionFailure, type ActionResult } from '@/lib/result'
import { PdfService } from '@/modules/documentos/application/pdf.service'
import { BillingService } from '@/modules/facturacion/application/billing.service'
import type {
  EmitDirectInvoiceInput,
  EmitFromSaleInput,
} from '@/modules/facturacion/schemas/billing.schema'

export async function emitFromSaleAction(input: EmitFromSaleInput): Promise<
  ActionResult<{
    id: string
    estado: string
    folioSimulado: number | null
    deduplicated: boolean
  }>
> {
  try {
    await requireSession()
    const res = await BillingService.emitInvoiceFromSale(input)
    if (res.factura.estado === 'EMITIDA' && !res.factura.pdfPath) {
      try {
        await PdfService.generateAndStore(res.factura.id)
      } catch (pdfErr) {
        console.error('Fallo generando PDF post-emisión (no revierte factura):', pdfErr)
      }
    }
    revalidatePath('/facturacion')
    revalidatePath('/facturas')
    revalidatePath('/ventas')
    revalidatePath('/')
    return ok({
      id: res.factura.id,
      estado: res.factura.estado,
      folioSimulado: res.factura.folioSimulado,
      deduplicated: res.deduplicated,
    })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function emitDirectInvoiceAction(
  input: EmitDirectInvoiceInput
): Promise<
  ActionResult<{
    id: string
    estado: string
    folioSimulado: number | null
    deduplicated: boolean
  }>
> {
  try {
    await requireSession()
    const res = await BillingService.emitDirectInvoice(input)
    if (res.factura.estado === 'EMITIDA' && !res.factura.pdfPath) {
      try {
        await PdfService.generateAndStore(res.factura.id)
      } catch (pdfErr) {
        console.error('Fallo generando PDF post-emisión directa (no revierte factura):', pdfErr)
      }
    }
    revalidatePath('/facturacion')
    revalidatePath('/facturas')
    revalidatePath('/ventas')
    revalidatePath('/productos')
    revalidatePath('/inventario')
    revalidatePath('/')
    return ok({
      id: res.factura.id,
      estado: res.factura.estado,
      folioSimulado: res.factura.folioSimulado,
      deduplicated: res.deduplicated,
    })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function generateInvoicePdfAction(
  facturaId: string
): Promise<ActionResult<{ fileName: string; pdfPath: string }>> {
  try {
    await requireSession()
    const res = await PdfService.generateAndStore(facturaId)
    revalidatePath('/facturas')
    revalidatePath(`/facturas/${facturaId}`)
    return ok({ fileName: res.fileName, pdfPath: res.pdfPath })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function reconcileInvoiceAction(
  facturaId: string
): Promise<
  ActionResult<{
    id: string
    estado: string
    folioSimulado: number | null
  }>
> {
  try {
    await requireSession()
    const res = await BillingService.reconcileInvoice(facturaId)
    revalidatePath('/facturas')
    revalidatePath(`/facturas/${facturaId}`)
    revalidatePath('/ventas')
    return ok({
      id: res.id,
      estado: res.estado,
      folioSimulado: res.folioSimulado,
    })
  } catch (err) {
    return toActionFailure(err)
  }
}
