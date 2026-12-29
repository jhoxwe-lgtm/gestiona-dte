import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

// Pool de conexión PostgreSQL (usado por PrismaPg y por scripts locales)
export const dbPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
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
