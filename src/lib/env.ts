import { z } from 'zod'

// Schema de validación de variables de entorno
const EnvSchema = z.object({
  DATABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://127.0.0.1:3000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  BILLING_PROVIDER: z.enum(['mock', 'sii']).default('mock'),
})

// Parse y validar variables de entorno
export const env = EnvSchema.parse(process.env)

// Exportar tipos
export type Env = z.infer<typeof EnvSchema>

// Helper para verificar si la base de datos está configurada
export function isDatabaseConfigured(): boolean {
  return !!process.env.DATABASE_URL
}