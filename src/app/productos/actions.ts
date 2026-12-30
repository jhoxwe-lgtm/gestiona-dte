'use server'

import { revalidatePath } from 'next/cache'
import { requireSession } from '@/lib/auth'
import { ok, toActionFailure, type ActionResult } from '@/lib/result'
import { ProductService } from '@/modules/productos/application/product.service'
import type {
  CreateProductInput,
  ToggleProductStatusInput,
  UpdateProductInput,
} from '@/modules/productos/schemas/product.schema'

export async function createProductAction(
  input: CreateProductInput
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireSession()
    const created = await ProductService.createProduct(input)
    revalidatePath('/productos')
    revalidatePath('/inventario')
    revalidatePath('/')
    return ok({ id: created.id })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function updateProductAction(
  input: UpdateProductInput
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireSession()
    const updated = await ProductService.updateProduct(input)
    revalidatePath('/productos')
    revalidatePath('/inventario')
    revalidatePath('/')
    return ok({ id: updated.id })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function toggleProductStatusAction(
  input: ToggleProductStatusInput
): Promise<ActionResult<{ id: string; activo: boolean }>> {
  try {
    await requireSession()
    const updated = await ProductService.setProductActive(input)
    revalidatePath('/productos')
    revalidatePath('/inventario')
    revalidatePath('/')
    return ok({ id: updated.id, activo: updated.activo })
  } catch (err) {
    return toActionFailure(err)
  }
}
