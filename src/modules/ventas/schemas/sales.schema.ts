import { z } from 'zod'

export const saleItemSchema = z.object({
  productoId: z.string().uuid('Identificador de producto inválido.'),
  cantidad: z
    .number({ message: 'La cantidad debe ser un número entero.' })
    .int('La cantidad debe ser un entero.')
    .min(1, 'La cantidad mínima es 1.'),
})

export const confirmSaleSchema = z
  .object({
    items: z
      .array(saleItemSchema)
      .min(1, 'Debes agregar al menos un producto al carrito.'),
    idempotencyKey: z.string().uuid('Clave de idempotencia inválida.'),
    origen: z.enum(['POS', 'FACTURACION_DIRECTA']).default('POS'),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (const item of data.items) {
      if (seen.has(item.productoId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'No se permiten productos duplicados en las líneas de venta.',
          path: ['items'],
        })
        break
      }
      seen.add(item.productoId)
    }
  })

export type ConfirmSaleInput = z.input<typeof confirmSaleSchema>
