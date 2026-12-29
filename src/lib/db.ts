import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'

// Pool de conexión PostgreSQL
export const dbPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
})

// Prisma Client singleton
let prisma: PrismaClient

declare global {
  // Allow global `var` in the browser, but in production we want to avoid
  // creating multiple instances of Prisma Client
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined
}

if (process.env.NODE_ENV === 'production') {
  prisma = new PrismaClient()
  prisma.$connect()
} else {
  // In development, use a global variable to prevent multiple instances
  if (!global.prisma) {
    global.prisma = new PrismaClient()
  }
  prisma = global.prisma
}

export { prisma }