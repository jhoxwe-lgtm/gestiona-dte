import { z } from 'zod'

export const RolUsuarioSchema = z.enum(['ADMIN', 'VENDEDOR'], {
  error: 'Selecciona un rol válido (ADMIN o VENDEDOR).',
})

export const AdminTableKeySchema = z.enum([
  'productos',
  'clientes',
  'usuarios',
  'secuencias',
  'ventas',
  'facturas',
  'movimientos_stock',
  'factura_eventos',
])

export type AdminTableKey = z.infer<typeof AdminTableKeySchema>

export const CreateUserSchema = z.object({
  username: z
    .string({ error: 'Ingresa un nombre de usuario.' })
    .trim()
    .min(3, { error: 'El usuario debe tener al menos 3 caracteres.' })
    .max(60, { error: 'El usuario no puede superar los 60 caracteres.' })
    .regex(/^[a-zA-Z0-9._-]+$/, {
      error: 'Solo letras, números, punto, guion y guion bajo.',
    }),
  nombre: z
    .string({ error: 'Ingresa el nombre completo.' })
    .trim()
    .min(2, { error: 'El nombre debe tener al menos 2 caracteres.' })
    .max(120, { error: 'El nombre no puede superar los 120 caracteres.' }),
  password: z
    .string({ error: 'Ingresa una contraseña.' })
    .min(8, { error: 'La contraseña debe tener al menos 8 caracteres.' })
    .max(128, { error: 'La contraseña no puede superar los 128 caracteres.' }),
  rol: RolUsuarioSchema,
  activo: z.boolean().default(true),
})

export type CreateUserInput = z.infer<typeof CreateUserSchema>

export const UpdateUserSchema = z.object({
  id: z.string().uuid({ error: 'ID de usuario inválido.' }),
  nombre: z
    .string({ error: 'Ingresa el nombre completo.' })
    .trim()
    .min(2, { error: 'El nombre debe tener al menos 2 caracteres.' })
    .max(120, { error: 'El nombre no puede superar los 120 caracteres.' }),
  rol: RolUsuarioSchema,
  activo: z.boolean(),
})

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>

export const ResetUserPasswordSchema = z.object({
  id: z.string().uuid({ error: 'ID de usuario inválido.' }),
  newPassword: z
    .string({ error: 'Ingresa la nueva contraseña.' })
    .min(8, { error: 'La contraseña debe tener al menos 8 caracteres.' })
    .max(128, { error: 'La contraseña no puede superar los 128 caracteres.' }),
})

export type ResetUserPasswordInput = z.infer<typeof ResetUserPasswordSchema>

export const UpdateSequenceSchema = z.object({
  clave: z.string().trim().min(1).max(40),
  valor: z.coerce
    .number({ error: 'El valor de secuencia debe ser numérico.' })
    .int({ error: 'La secuencia debe ser un número entero.' })
    .min(0, { error: 'La secuencia no puede ser negativa.' }),
})

export type UpdateSequenceInput = z.infer<typeof UpdateSequenceSchema>
