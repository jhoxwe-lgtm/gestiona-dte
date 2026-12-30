import { z } from 'zod'

// Schema de validación de variables de entorno
const EnvSchema = z.object({
  DATABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://127.0.0.1:3000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  BILLING_PROVIDER: z.enum(['mock']).default('mock'),
  STORAGE_PROVIDER: z.enum(['local']).default('local'),
  STORAGE_ROOT: z.string().default('./storage'),
  APP_TIMEZONE: z.string().default('America/Santiago'),
  EMISOR_RUT: z.string().default('76000000-0'),
  EMISOR_RAZON_SOCIAL: z.string().default('Comercial Demo SpA'),
  EMISOR_GIRO: z.string().default('Comercio al por menor'),
  EMISOR_DIRECCION: z.string().default('Av. Demo 123'),
  EMISOR_COMUNA: z.string().default('Santiago'),
  EMISOR_CORREO: z.string().default('demo@gestionadte.local'),
  MOCK_REJECT_RUTS: z.string().default(''),
  ADMIN_USERNAME: z.string().min(3).max(60).default('admin'),
  ADMIN_PASSWORD: z.string().min(8).max(128).default('AdminDte2026!'),
})

// Parse y validar variables de entorno
export const env = EnvSchema.parse(process.env)

// Exportar tipos
export type Env = z.infer<typeof EnvSchema>

// Helper para verificar si la base de datos está configurada
export function isDatabaseConfigured(): boolean {
  return !!process.env.DATABASE_URL
}

export function getIssuerSnapshot() {
  return {
    rut: env.EMISOR_RUT,
    razonSocial: env.EMISOR_RAZON_SOCIAL,
    giro: env.EMISOR_GIRO,
    direccion: env.EMISOR_DIRECCION,
    comuna: env.EMISOR_COMUNA,
    correo: env.EMISOR_CORREO,
  }
}
