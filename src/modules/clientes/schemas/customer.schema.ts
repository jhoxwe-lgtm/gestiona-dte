import { z } from 'zod'
import { isValidRut, normalizeRut } from '@/lib/rut'

const rutSchema = z
  .string()
  .trim()
  .min(1, 'El RUT es obligatorio.')
  .refine((val) => isValidRut(val), 'El RUT ingresado no es válido (módulo 11).')
  .transform((val) => normalizeRut(val))

const optionalEmailSchema = z
  .string()
  .trim()
  .max(254, 'El correo no puede superar 254 caracteres.')
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => val === null || z.string().email().safeParse(val).success,
    'El correo electrónico no tiene un formato válido.'
  )

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(30, 'El teléfono no puede superar 30 caracteres.')
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))

export const createCustomerSchema = z.object({
  rut: rutSchema,
  razonSocial: z
    .string()
    .trim()
    .min(1, 'La razón social es obligatoria.')
    .max(200, 'La razón social no puede superar 200 caracteres.'),
  giro: z
    .string()
    .trim()
    .min(1, 'El giro es obligatorio.')
    .max(200, 'El giro no puede superar 200 caracteres.'),
  direccion: z
    .string()
    .trim()
    .min(1, 'La dirección es obligatoria.')
    .max(300, 'La dirección no puede superar 300 caracteres.'),
  comuna: z
    .string()
    .trim()
    .min(1, 'La comuna es obligatoria.')
    .max(100, 'La comuna no puede superar 100 caracteres.'),
  correo: optionalEmailSchema,
  telefono: optionalPhoneSchema,
})

export const updateCustomerSchema = createCustomerSchema.extend({
  id: z.string().uuid('Identificador de cliente inválido.'),
})

export const toggleCustomerStatusSchema = z.object({
  id: z.string().uuid('Identificador de cliente inválido.'),
  activo: z.boolean(),
})

export type CreateCustomerInput = z.input<typeof createCustomerSchema>
export type UpdateCustomerInput = z.input<typeof updateCustomerSchema>
export type ToggleCustomerStatusInput = z.input<typeof toggleCustomerStatusSchema>
