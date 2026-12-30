import { z } from 'zod'

export const replenishStockSchema = z.object({
  productoId: z.string().uuid('Debes seleccionar un producto válido.'),
  cantidad: z
    .number({ message: 'La cantidad debe ser un número entero.' })
    .int('La cantidad debe ser un número entero.')
    .min(1, 'La cantidad a ingresar debe ser mayor a 0.'),
  motivo: z
    .string()
    .trim()
    .min(3, 'Ingresa un motivo de al menos 3 caracteres.')
    .max(300, 'El motivo no puede superar los 300 caracteres.'),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, 'Clave de idempotencia inválida.')
    .max(120, 'Clave de idempotencia demasiado larga.'),
})

export type ReplenishStockInput = z.input<typeof replenishStockSchema>
