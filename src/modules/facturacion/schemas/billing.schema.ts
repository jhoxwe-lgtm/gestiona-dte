import { z } from 'zod'
import { createCustomerSchema } from '@/modules/clientes/schemas/customer.schema'
import { saleItemSchema } from '@/modules/ventas/schemas/sales.schema'

export const receiverSnapshotSchema = createCustomerSchema

export const emitFromSaleSchema = z.object({
  ventaId: z.string().uuid('Identificador de venta inválido.'),
  clienteId: z.string().uuid('Identificador de cliente inválido.').optional().nullable(),
  receptor: receiverSnapshotSchema.optional(),
  idempotencyKey: z.string().uuid('Clave de idempotencia inválida.'),
}).superRefine((data, ctx) => {
  if (!data.clienteId && !data.receptor) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Debes seleccionar un cliente o ingresar los datos del receptor.',
      path: ['receptor'],
    })
  }
})

export const emitDirectInvoiceSchema = z
  .object({
    items: z
      .array(saleItemSchema)
      .min(1, 'Debes agregar al menos un producto.'),
    clienteId: z.string().uuid('Identificador de cliente inválido.').optional().nullable(),
    receptor: receiverSnapshotSchema.optional(),
    idempotencyKey: z.string().uuid('Clave de idempotencia inválida.'),
  })
  .superRefine((data, ctx) => {
    if (!data.clienteId && !data.receptor) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Debes seleccionar un cliente o ingresar los datos del receptor.',
        path: ['receptor'],
      })
    }
    const seen = new Set<string>()
    for (const item of data.items) {
      if (seen.has(item.productoId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'No se permiten productos duplicados.',
          path: ['items'],
        })
        break
      }
      seen.add(item.productoId)
    }
  })

export type EmitFromSaleInput = z.input<typeof emitFromSaleSchema>
export type EmitDirectInvoiceInput = z.input<typeof emitDirectInvoiceSchema>
