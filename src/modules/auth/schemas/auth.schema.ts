import { z } from 'zod'

export const LoginSchema = z.object({
  username: z
    .string({ error: 'Ingresa tu usuario.' })
    .trim()
    .min(3, { error: 'El usuario debe tener al menos 3 caracteres.' })
    .max(60, { error: 'El usuario no puede superar los 60 caracteres.' }),
  password: z
    .string({ error: 'Ingresa tu contraseña.' })
    .min(1, { error: 'Ingresa tu contraseña.' })
    .max(128, { error: 'La contraseña supera el largo permitido.' }),
})

export type LoginInput = z.infer<typeof LoginSchema>
