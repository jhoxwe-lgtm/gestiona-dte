import 'dotenv/config'
import { defineConfig } from 'prisma/config'

const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL no está definida. Configúrala en .env o en el entorno antes de ejecutar Prisma.'
  )
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: databaseUrl },
})
