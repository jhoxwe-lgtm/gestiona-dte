'use server'

import { revalidatePath } from 'next/cache'
import { requireSession } from '@/lib/auth'
import { ok, toActionFailure, type ActionResult } from '@/lib/result'
import { SalesService } from '@/modules/ventas/application/sales.service'
import type { ConfirmSaleInput } from '@/modules/ventas/schemas/sales.schema'

export async function confirmSaleAction(input: ConfirmSaleInput): Promise<
  ActionResult<{
    id: string
    numeroInterno: string
    total: number
    deduplicated: boolean
  }>
> {
  try {
    await requireSession()
    const result = await SalesService.confirmSale(input)
    revalidatePath('/ventas')
    revalidatePath('/productos')
    revalidatePath('/inventario')
    revalidatePath('/')
    return ok({
      id: result.venta.id,
      numeroInterno: result.venta.numeroInterno,
      total: result.venta.total,
      deduplicated: result.deduplicated,
    })
  } catch (err) {
    return toActionFailure(err)
  }
}
