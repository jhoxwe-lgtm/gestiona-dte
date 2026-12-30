'use server'

import { revalidatePath } from 'next/cache'
import { requireSession } from '@/lib/auth'
import { ok, toActionFailure, type ActionResult } from '@/lib/result'
import { CustomerService } from '@/modules/clientes/application/customer.service'
import type {
  CreateCustomerInput,
  ToggleCustomerStatusInput,
  UpdateCustomerInput,
} from '@/modules/clientes/schemas/customer.schema'

export async function createCustomerAction(
  input: CreateCustomerInput
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireSession()
    const created = await CustomerService.createCustomer(input)
    revalidatePath('/clientes')
    revalidatePath('/facturacion')
    return ok({ id: created.id })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function updateCustomerAction(
  input: UpdateCustomerInput
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireSession()
    const updated = await CustomerService.updateCustomer(input)
    revalidatePath('/clientes')
    revalidatePath('/facturacion')
    return ok({ id: updated.id })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function toggleCustomerStatusAction(
  input: ToggleCustomerStatusInput
): Promise<ActionResult<{ id: string; activo: boolean }>> {
  try {
    await requireSession()
    const updated = await CustomerService.setCustomerActive(input)
    revalidatePath('/clientes')
    revalidatePath('/facturacion')
    return ok({ id: updated.id, activo: updated.activo })
  } catch (err) {
    return toActionFailure(err)
  }
}

export async function lookupCustomerByRutAction(rut: string): Promise<
  ActionResult<{
    id: string
    rut: string
    razonSocial: string
    giro: string
    direccion: string
    comuna: string
    correo: string | null
    telefono: string | null
    activo: boolean
  } | null>
> {
  try {
    await requireSession()
    const customer = await CustomerService.findByRut(rut)
    if (!customer) return ok(null)
    return ok({
      id: customer.id,
      rut: customer.rut,
      razonSocial: customer.razonSocial,
      giro: customer.giro,
      direccion: customer.direccion,
      comuna: customer.comuna,
      correo: customer.correo,
      telefono: customer.telefono,
      activo: customer.activo,
    })
  } catch (err) {
    return toActionFailure(err)
  }
}
