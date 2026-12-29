import 'dotenv/config'
import { PrismaClient } from '../src/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const adapter = new PrismaPg(
  new Pool({ connectionString: process.env.DATABASE_URL })
)

const prisma = new PrismaClient({ adapter })

async function main() {
  // Upsert idempotente: si existe, actualiza (sin cambios); si no, crea
  // Crear cliente demo (upsert para idempotencia)
  const cliente = await prisma.cliente.upsert({
    where: { rut: '12.345.678-5' },
    update: {},
    create: {
      rut: '12.345.678-5',
      razonSocial: 'Empresa Demo Ltda',
      giro: 'Comercio minorista',
      direccion: 'Calle Principal 123, Santiago',
      comuna: 'Santiago',
      correo: 'contacto@empresa-demo.cl',
      telefono: '+56 9 1234 5678',
    },
  })

  // Crear productos demo (upsert para idempotencia)
  await prisma.producto.upsert({
    where: { sku: 'PROD-001' },
    update: {},
    create: {
      sku: 'PROD-001',
      nombre: 'Jugo de naranja',
      descripcion: 'Jugo 100% natural',
      precioVenta: 1500,
      tipoIva: 'AFECTO',
      stockActual: 100,
      stockMinimo: 10,
    },
  })

  await prisma.producto.upsert({
    where: { sku: 'PROD-002' },
    update: {},
    create: {
      sku: 'PROD-002',
      nombre: 'Bebida gaseosa',
      descripcion: 'Refresco cola 355ml',
      precioVenta: 1200,
      tipoIva: 'AFECTO',
      stockActual: 200,
      stockMinimo: 20,
    },
  })

  // Inicializar secuencias
  await prisma.secuencia.upsert({
    where: { clave: 'FACTURA_MOCK' },
    update: {},
    create: {
      clave: 'FACTURA_MOCK',
      valor: 0n,
    },
  })

  await prisma.secuencia.upsert({
    where: { clave: 'VENTA_NUMERO' },
    update: {},
    create: {
      clave: 'VENTA_NUMERO',
      valor: 0n,
    },
  })

  console.log('Seed completado exitosamente')
}

main()
  .catch((e) => {
    console.error('Error en seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })