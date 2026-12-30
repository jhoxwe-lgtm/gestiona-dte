import 'dotenv/config'
import { PrismaClient } from '../src/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { hashPassword } from '../src/modules/auth/domain/password'

const adapter = new PrismaPg(
  new Pool({ connectionString: process.env.DATABASE_URL })
)

const prisma = new PrismaClient({ adapter })

const DEMO_PRODUCTS = [
  {
    sku: 'PROD-001',
    nombre: 'Jugo de naranja',
    descripcion: 'Jugo 100% natural',
    precioVenta: 1500,
    tipoIva: 'AFECTO' as const,
    stockInicial: 100,
    stockMinimo: 10,
  },
  {
    sku: 'PROD-002',
    nombre: 'Bebida gaseosa',
    descripcion: 'Refresco cola 355ml',
    precioVenta: 1200,
    tipoIva: 'AFECTO' as const,
    stockInicial: 200,
    stockMinimo: 20,
  },
] as const

async function seedDemoClient() {
  const rutNormalizado = '12345678-5'
  const rutLegacy = '12.345.678-5'

  const existingNormalized = await prisma.cliente.findUnique({
    where: { rut: rutNormalizado },
  })
  const existingLegacy = await prisma.cliente.findUnique({
    where: { rut: rutLegacy },
  })

  if (existingLegacy && !existingNormalized) {
    await prisma.cliente.update({
      where: { id: existingLegacy.id },
      data: { rut: rutNormalizado },
    })
    return
  }

  await prisma.cliente.upsert({
    where: { rut: rutNormalizado },
    update: {},
    create: {
      rut: rutNormalizado,
      razonSocial: 'Empresa Demo Ltda',
      giro: 'Comercio minorista',
      direccion: 'Calle Principal 123, Santiago',
      comuna: 'Santiago',
      correo: 'contacto@empresa-demo.cl',
      telefono: '+56 9 1234 5678',
    },
  })
}

async function seedDemoProducts() {
  for (const item of DEMO_PRODUCTS) {
    const idempotencyKey = `seed:producto:${item.sku}:entrada_inicial`

    await prisma.$transaction(async (tx) => {
      const existingProduct = await tx.producto.findUnique({
        where: { sku: item.sku },
      })

      if (!existingProduct) {
        const created = await tx.producto.create({
          data: {
            sku: item.sku,
            nombre: item.nombre,
            descripcion: item.descripcion,
            precioVenta: item.precioVenta,
            tipoIva: item.tipoIva,
            stockActual: item.stockInicial,
            stockMinimo: item.stockMinimo,
          },
        })

        await tx.movimientoStock.create({
          data: {
            productoId: created.id,
            tipoMovimiento: 'ENTRADA',
            cantidad: item.stockInicial,
            motivo: 'Stock inicial de demostración (seed)',
            idempotencyKey,
          },
        })
        return
      }

      const existingMovement = await tx.movimientoStock.findUnique({
        where: { idempotencyKey },
      })

      if (existingMovement) {
        // Ya respaldado; ejecución idempotente sin alterar stock ni movimientos
        return
      }

      if (existingProduct.stockActual !== item.stockInicial) {
        throw new Error(
          `Inconsistencia detectada en ${item.sku}: stock_actual=${existingProduct.stockActual} difiere del esperado (${item.stockInicial}) y no existe movimiento inicial. Resuelve manualmente antes de continuar.`
        )
      }

      // El producto existía de Fase 1 con el stock esperado pero sin movimiento inicial
      await tx.movimientoStock.create({
        data: {
          productoId: existingProduct.id,
          tipoMovimiento: 'ENTRADA',
          cantidad: item.stockInicial,
          motivo: 'Stock inicial de demostración (seed)',
          idempotencyKey,
        },
      })
    })
  }
}

async function seedSequences() {
  await prisma.secuencia.upsert({
    where: { clave: 'FACTURA_MOCK' },
    update: {},
    create: {
      clave: 'FACTURA_MOCK',
      valor: 0n,
    },
  })

  await prisma.$transaction(async (tx) => {
    const seqVenta = await tx.secuencia.findUnique({
      where: { clave: 'VENTA' },
    })
    const seqLegacy = await tx.secuencia.findUnique({
      where: { clave: 'VENTA_NUMERO' },
    })

    if (seqVenta && seqLegacy) {
      throw new Error(
        `Coexistencia detectada en secuencias: VENTA=${seqVenta.valor.toString()} y VENTA_NUMERO=${seqLegacy.valor.toString()}. Resuelve manualmente antes de unificar.`
      )
    }

    if (!seqVenta && seqLegacy) {
      await tx.secuencia.update({
        where: { clave: 'VENTA_NUMERO' },
        data: { clave: 'VENTA' },
      })
      return
    }

    if (!seqVenta && !seqLegacy) {
      await tx.secuencia.create({
        data: {
          clave: 'VENTA',
          valor: 0n,
        },
      })
    }
  })
}

async function seedAdminUser() {
  const username = (process.env.ADMIN_USERNAME || 'admin').trim()

  const existing = await prisma.usuario.findUnique({
    where: { username },
  })
  if (existing) {
    if (existing.rol !== 'ADMIN') {
      await prisma.usuario.update({
        where: { id: existing.id },
        data: { rol: 'ADMIN' },
      })
    }
    return
  }

  const password = process.env.ADMIN_PASSWORD?.trim()
  if (!password || password.length < 8) {
    throw new Error(
      'ADMIN_PASSWORD debe estar definida explícitamente (mínimo 8 caracteres) en el entorno o en .env antes de crear el usuario administrador inicial.'
    )
  }

  const passwordHash = await hashPassword(password)
  await prisma.usuario.create({
    data: {
      username,
      nombre: 'Administrador',
      passwordHash,
      rol: 'ADMIN',
      activo: true,
    },
  })
}

async function main() {
  await seedAdminUser()
  await seedDemoClient()
  await seedDemoProducts()
  await seedSequences()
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
