import { z } from 'zod'

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))

const booleanString = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .default('true')
  .transform((v) => v === true || v === 'true')

// Schema de validación de variables de entorno
const EnvSchema = z
  .object({
    DATABASE_URL: z.string().url().optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(20).default(5),
    NEXT_PUBLIC_APP_URL: z.string().url().default('http://127.0.0.1:3000'),
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    BILLING_PROVIDER: z.enum(['mock']).default('mock'),
    STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    STORAGE_ROOT: z.string().default('./storage'),
    S3_ENDPOINT: optionalTrimmedString,
    S3_REGION: z.string().trim().min(1).default('auto'),
    S3_BUCKET: optionalTrimmedString,
    S3_ACCESS_KEY_ID: optionalTrimmedString,
    S3_SECRET_ACCESS_KEY: optionalTrimmedString,
    S3_FORCE_PATH_STYLE: booleanString,
    S3_PREFIX: z.string().trim().default(''),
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
  .superRefine((data, ctx) => {
    if (data.STORAGE_PROVIDER !== 's3') return

    if (!data.S3_ENDPOINT) {
      ctx.addIssue({
        code: 'custom',
        path: ['S3_ENDPOINT'],
        message: 'S3_ENDPOINT es obligatorio cuando STORAGE_PROVIDER=s3.',
      })
    } else if (!z.string().url().safeParse(data.S3_ENDPOINT).success) {
      ctx.addIssue({
        code: 'custom',
        path: ['S3_ENDPOINT'],
        message: 'S3_ENDPOINT debe ser una URL válida.',
      })
    }

    if (!data.S3_BUCKET) {
      ctx.addIssue({
        code: 'custom',
        path: ['S3_BUCKET'],
        message: 'S3_BUCKET es obligatorio cuando STORAGE_PROVIDER=s3.',
      })
    }

    if (!data.S3_ACCESS_KEY_ID) {
      ctx.addIssue({
        code: 'custom',
        path: ['S3_ACCESS_KEY_ID'],
        message: 'S3_ACCESS_KEY_ID es obligatorio cuando STORAGE_PROVIDER=s3.',
      })
    }

    if (!data.S3_SECRET_ACCESS_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['S3_SECRET_ACCESS_KEY'],
        message:
          'S3_SECRET_ACCESS_KEY es obligatorio cuando STORAGE_PROVIDER=s3.',
      })
    }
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
