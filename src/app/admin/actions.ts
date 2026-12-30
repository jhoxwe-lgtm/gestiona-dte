'use server'

import { revalidatePath } from 'next/cache'
import { ZodError } from 'zod'
import { requireAdminSession } from '@/lib/auth'
import { AppError } from '@/lib/errors'
import { AdminService } from '@/modules/admin/application/admin.service'
import { CustomerService } from '@/modules/clientes/application/customer.service'
import { ProductService } from '@/modules/productos/application/product.service'

export interface AdminActionResult {
  ok: boolean
  error?: string
  message?: string
}

function toActionError(err: unknown): AdminActionResult {
  if (err instanceof ZodError) {
    return {
      ok: false,
      error: err.issues[0]?.message ?? 'Datos inválidos.',
    }
  }
  if (err instanceof AppError) {
    return { ok: false, error: err.message }
  }
  console.error('Error inesperado en admin action:', err)
  return { ok: false, error: 'Ocurrió un error inesperado al procesar la operación.' }
}

function revalidateAdminPaths(extra: string[] = []) {
  revalidatePath('/admin')
  for (const path of extra) {
    revalidatePath(path)
  }
}

export async function createUserAction(input: {
  username: string
  nombre: string
  password: string
  rol: 'ADMIN' | 'VENDEDOR'
  activo: boolean
}): Promise<AdminActionResult> {
  try {
    await requireAdminSession()
    const created = await AdminService.createUser(input)
    revalidateAdminPaths()
    return {
      ok: true,
      message: `Usuario "${created.username}" (${created.rol}) creado correctamente.`,
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function updateUserAction(input: {
  id: string
  nombre: string
  rol: 'ADMIN' | 'VENDEDOR'
  activo: boolean
}): Promise<AdminActionResult> {
  try {
    const session = await requireAdminSession()
    const updated = await AdminService.updateUser(input, session.user.id)
    revalidateAdminPaths()
    return {
      ok: true,
      message: `Usuario "${updated.username}" actualizado.`,
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function unlockUserAction(userId: string): Promise<AdminActionResult> {
  try {
    await requireAdminSession()
    const unlocked = await AdminService.unlockUser(userId)
    revalidateAdminPaths()
    return {
      ok: true,
      message: `Cuenta "${unlocked.username}" desbloqueada.`,
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function resetUserPasswordAction(input: {
  id: string
  newPassword: string
}): Promise<AdminActionResult> {
  try {
    const session = await requireAdminSession()
    await AdminService.resetUserPassword(input, session.user.id)
    revalidateAdminPaths()
    return {
      ok: true,
      message: 'Contraseña actualizada correctamente.',
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function revokeSessionAction(
  sessionId: string
): Promise<AdminActionResult> {
  try {
    const session = await requireAdminSession()
    await AdminService.revokeSessionById(
      sessionId,
      session.user.id,
      session.sessionId
    )
    revalidateAdminPaths()
    return {
      ok: true,
      message: 'Sesión revocada en vivo.',
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function updateSequenceAction(input: {
  clave: string
  valor: number
}): Promise<AdminActionResult> {
  try {
    await requireAdminSession()
    await AdminService.updateSequence(input)
    revalidateAdminPaths()
    return {
      ok: true,
      message: `Secuencia "${input.clave}" actualizada a ${input.valor}.`,
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function adminUpdateProductAction(input: {
  id: string
  sku?: string
  nombre: string
  descripcion?: string
  precioVenta: number
  tipoIva: 'AFECTO' | 'EXENTO'
  stockMinimo: number
}): Promise<AdminActionResult> {
  try {
    await requireAdminSession()
    const updated = await ProductService.updateProduct(input)
    revalidateAdminPaths(['/productos', '/inventario', '/'])
    return {
      ok: true,
      message: `Producto "${updated.nombre}" actualizado.`,
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function adminToggleProductAction(input: {
  id: string
  activo: boolean
}): Promise<AdminActionResult> {
  try {
    await requireAdminSession()
    await ProductService.setProductActive(input)
    revalidateAdminPaths(['/productos', '/inventario', '/'])
    return {
      ok: true,
      message: input.activo ? 'Producto activado.' : 'Producto desactivado.',
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function adminUpdateCustomerAction(input: {
  id: string
  rut: string
  razonSocial: string
  giro: string
  direccion: string
  comuna: string
  correo?: string
  telefono?: string
}): Promise<AdminActionResult> {
  try {
    await requireAdminSession()
    const updated = await CustomerService.updateCustomer(input)
    revalidateAdminPaths(['/clientes', '/facturacion', '/'])
    return {
      ok: true,
      message: `Cliente "${updated.razonSocial}" actualizado.`,
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function adminToggleCustomerAction(input: {
  id: string
  activo: boolean
}): Promise<AdminActionResult> {
  try {
    await requireAdminSession()
    await CustomerService.setCustomerActive(input)
    revalidateAdminPaths(['/clientes', '/'])
    return {
      ok: true,
      message: input.activo ? 'Cliente activado.' : 'Cliente desactivado.',
    }
  } catch (err) {
    return toActionError(err)
  }
}

export async function adminCancelInvoiceAction(
  facturaId: string
): Promise<AdminActionResult> {
  try {
    const session = await requireAdminSession()
    await AdminService.cancelInvoice(facturaId, session.user.username)
    revalidateAdminPaths(['/facturas', '/'])
    return {
      ok: true,
      message: 'Factura anulada administrativamente.',
    }
  } catch (err) {
    return toActionError(err)
  }
}
