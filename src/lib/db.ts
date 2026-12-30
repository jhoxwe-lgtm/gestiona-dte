import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

const parsedPoolMax = Number.parseInt(process.env.DB_POOL_MAX ?? '', 10)
const poolMax =
  Number.isFinite(parsedPoolMax) && parsedPoolMax >= 1 && parsedPoolMax <= 20
    ? parsedPoolMax
    : 5

// Pool de conexión PostgreSQL (usado por PrismaPg y por scripts locales)
export const dbPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: poolMax,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
})

// Prisma Client singleton (requiere driver adapter en Prisma 7)
let prisma: PrismaClient

declare global {
  var prisma: PrismaClient | undefined
}

const createPrismaClient = (): PrismaClient => {
  const adapter = new PrismaPg(dbPool)
  return new PrismaClient({ adapter })
}

if (process.env.NODE_ENV === 'production') {
  prisma = createPrismaClient()
} else {
  // En desarrollo se reusa una instancia global para evitar múltiples clientes
  if (!global.prisma) {
    global.prisma = createPrismaClient()
  }
  prisma = global.prisma
}

export { prisma, createPrismaClient }
