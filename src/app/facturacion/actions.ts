'use server'

import { revalidatePath } from 'next/cache'
import { ok, toActionFailure, type ActionResult } from '@/lib/result'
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
    const res = await BillingService.emitInvoiceFromSale(input)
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
    const res = await BillingService.emitDirectInvoice(input)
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
