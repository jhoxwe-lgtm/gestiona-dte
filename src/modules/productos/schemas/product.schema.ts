import { z } from 'zod'
import { MAX_CLP_AMOUNT } from '@/lib/money'
import { normalizeSku } from '../domain/product.rules'

const skuSchema = z
  .string()
  .max(50, 'El SKU no puede superar los 50 caracteres.')
  .optional()
  .nullable()
  .transform((val) => normalizeSku(val))

const precioVentaSchema = z
  .number({ message: 'El precio debe ser un número entero.' })
  .int('El precio debe ser un entero en CLP (sin decimales).')
  .min(0, 'El precio no puede ser negativo.')
  .max(
    MAX_CLP_AMOUNT,
    `El precio no puede superar ${MAX_CLP_AMOUNT.toLocaleString('es-CL')} CLP.`
  )

const tipoIvaSchema = z.enum(['AFECTO', 'EXENTO'], {
  message: 'El tipo de IVA debe ser AFECTO o EXENTO.',
})

export const createProductSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, 'El nombre del producto es obligatorio.')
    .max(200, 'El nombre no puede superar los 200 caracteres.'),
  sku: skuSchema,
  descripcion: z
    .string()
    .trim()
    .max(1000, 'La descripción no puede superar los 1000 caracteres.')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  precioVenta: precioVentaSchema,
  tipoIva: tipoIvaSchema,
  stockInicial: z
    .number({ message: 'El stock inicial debe ser un número entero.' })
    .int('El stock inicial debe ser un número entero.')
    .min(0, 'El stock inicial no puede ser negativo.')
    .default(0),
  stockMinimo: z
    .number({ message: 'El stock mínimo debe ser un número entero.' })
    .int('El stock mínimo debe ser un número entero.')
    .min(0, 'El stock mínimo no puede ser negativo.')
    .default(0),
})

export const updateProductSchema = z.object({
  id: z.string().uuid('Identificador de producto inválido.'),
  nombre: z
    .string()
    .trim()
    .min(1, 'El nombre del producto es obligatorio.')
    .max(200, 'El nombre no puede superar los 200 caracteres.'),
  sku: skuSchema,
  descripcion: z
    .string()
    .trim()
    .max(1000, 'La descripción no puede superar los 1000 caracteres.')
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  precioVenta: precioVentaSchema,
  tipoIva: tipoIvaSchema,
  stockMinimo: z
    .number({ message: 'El stock mínimo debe ser un número entero.' })
    .int('El stock mínimo debe ser un número entero.')
    .min(0, 'El stock mínimo no puede ser negativo.'),
})

export const toggleProductStatusSchema = z.object({
  id: z.string().uuid('Identificador de producto inválido.'),
  activo: z.boolean(),
})

export type CreateProductInput = z.input<typeof createProductSchema>
export type UpdateProductInput = z.input<typeof updateProductSchema>
export type ToggleProductStatusInput = z.input<typeof toggleProductStatusSchema>
