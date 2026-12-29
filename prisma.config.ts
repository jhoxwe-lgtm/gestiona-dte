import { Prisma } from '@prisma/client'
import { Pool } from 'pg'

export const PrismaClientConfig = {
  // Configuration for @prisma/client
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
}

// Pool de conexión PostgreSQL
export const dbPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
})

// Export default para Prisma
export default {
  datasources: PrismaClientConfig.datasources,
  generate: {
    client: {
      output: '../src/generated/prisma',
    },
  },
}