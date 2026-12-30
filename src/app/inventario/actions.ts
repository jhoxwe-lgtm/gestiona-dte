'use server'

import { revalidatePath } from 'next/cache'
import { ok, toActionFailure, type ActionResult } from '@/lib/result'
import { InventoryService } from '@/modules/inventario/application/inventory.service'
import type { ReplenishStockInput } from '@/modules/inventario/schemas/inventory.schema'

export async function replenishStockAction(
  input: ReplenishStockInput
): Promise<ActionResult<{ movementId: string; stockActual: number; deduplicated: boolean }>> {
  try {
    const result = await InventoryService.replenish(input)
    revalidatePath('/inventario')
    revalidatePath('/productos')
    revalidatePath('/')
    return ok({
      movementId: result.movement.id,
      stockActual: result.movement.producto.stockActual,
      deduplicated: result.deduplicated,
    })
  } catch (err) {
    return toActionFailure(err)
  }
}
