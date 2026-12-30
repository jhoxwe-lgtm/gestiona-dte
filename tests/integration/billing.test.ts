import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import { CustomerService } from '@/modules/clientes/application/customer.service'
import { BillingService } from '@/modules/facturacion/application/billing.service'
import { ProductService } from '@/modules/productos/application/product.service'
import { SalesService } from '@/modules/ventas/application/sales.service'
import type {
  BillingProvider,
  BillingRequest,
  BillingResult,
  BillingStatus,
} from '@/providers/billing/billing-provider'
import { MockBillingProvider } from '@/providers/billing/mock-billing-provider'

const testPrefix = `BILL-TEST-${Date.now()}`
const createdProductIds: string[] = []
const createdSaleIds: string[] = []
const createdInvoiceIds: string[] = []
const createdCustomerIds: string[] = []

describe('Integración Clientes y Facturación Mock (PostgreSQL real)', () => {
  afterAll(async () => {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL session_replication_role = 'replica'`
      if (createdInvoiceIds.length > 0) {
        await tx.facturaEvento.deleteMany({
          where: { facturaId: { in: createdInvoiceIds } },
        })
        await tx.facturaDetalle.deleteMany({
          where: { facturaId: { in: createdInvoiceIds } },
        })
        await tx.venta.updateMany({
          where: { facturaId: { in: createdInvoiceIds } },
          data: { facturaId: null },
        })
        await tx.factura.deleteMany({
          where: { id: { in: createdInvoiceIds } },
        })
      }
      if (createdSaleIds.length > 0) {
        await tx.movimientoStock.deleteMany({
          where: { ventaId: { in: createdSaleIds } },
        })
        await tx.ventaDetalle.deleteMany({
          where: { ventaId: { in: createdSaleIds } },
        })
        await tx.venta.deleteMany({
          where: { id: { in: createdSaleIds } },
        })
      }
      if (createdProductIds.length > 0) {
        await tx.movimientoStock.deleteMany({
          where: { productoId: { in: createdProductIds } },
        })
        await tx.producto.deleteMany({
          where: { id: { in: createdProductIds } },
        })
      }
      if (createdCustomerIds.length > 0) {
        await tx.cliente.deleteMany({
          where: { id: { in: createdCustomerIds } },
        })
      }
    })
    await prisma.$disconnect()
  })

  it('crea cliente con correo opcional, normaliza RUT y rechaza duplicados', async () => {
    const customer = await CustomerService.createCustomer({
      rut: '11.111.111-1',
      razonSocial: 'Cliente Prueba SpA',
      giro: 'Servicios TI',
      direccion: 'Calle Test 1',
      comuna: 'Santiago',
      correo: null,
      telefono: null,
    })
    createdCustomerIds.push(customer.id)

    expect(customer.rut).toBe('11111111-1')
    expect(customer.correo).toBeNull()

    await expect(
      CustomerService.createCustomer({
        rut: '11111111-1',
        razonSocial: 'Otro',
        giro: 'Giro',
        direccion: 'Dir',
        comuna: 'Comuna',
      })
    ).rejects.toMatchObject({ code: 'RUT_DUPLICADO' } satisfies Partial<AppError>)
  })

  it('emite factura desde venta, asigna folio, conserva snapshot y evita doble facturación concurrente', async () => {
    const p = await ProductService.createProduct({
      nombre: 'Producto Factura Test',
      sku: `${testPrefix}-P1`,
      precioVenta: 1190,
      tipoIva: 'AFECTO',
      stockInicial: 10,
      stockMinimo: 1,
    })
    createdProductIds.push(p.id)

    const { venta } = await SalesService.confirmSale({
      items: [{ productoId: p.id, cantidad: 2 }],
      idempotencyKey: randomUUID(),
    })
    createdSaleIds.push(venta.id)

    const customerId = createdCustomerIds[0]!
    const provider = new MockBillingProvider()
    const key1 = randomUUID()
    const key2 = randomUUID()

    // Concurrencia: dos intentos simultáneos sobre la misma venta -> solo 1 gana
    const [r1, r2] = await Promise.allSettled([
      BillingService.emitInvoiceFromSale(
        { ventaId: venta.id, clienteId: customerId, idempotencyKey: key1 },
        provider
      ),
      BillingService.emitInvoiceFromSale(
        { ventaId: venta.id, clienteId: customerId, idempotencyKey: key2 },
        provider
      ),
    ])

    const fulfilled = [r1, r2].filter(
      (
        r
      ): r is PromiseFulfilledResult<
        Awaited<ReturnType<typeof BillingService.emitInvoiceFromSale>>
      > => r.status === 'fulfilled'
    )
    const rejected = [r1, r2].filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    )

    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0]?.reason as AppError).code).toBe('VENTA_YA_FACTURADA')

    const emitted = fulfilled[0]!.value.factura
    createdInvoiceIds.push(emitted.id)

    expect(emitted.estado).toBe('EMITIDA')
    expect(emitted.tipoDocumento).toBe('FACTURA_AFECTA')
    expect(emitted.folioSimulado).toBeGreaterThan(0)
    expect(emitted.neto).toBe(2000)
    expect(emitted.iva).toBe(380)
    expect(emitted.total).toBe(2380)

    // Idempotencia: repetir la misma clave ganadora devuelve la misma factura
    const winnerKey = r1.status === 'fulfilled' ? key1 : key2
    const replay = await BillingService.emitInvoiceFromSale(
      { ventaId: venta.id, clienteId: customerId, idempotencyKey: winnerKey },
      provider
    )
    expect(replay.deduplicated).toBe(true)
    expect(replay.factura.id).toBe(emitted.id)

    // Snapshot inmutable: editar cliente NO altera factura emitida
    await CustomerService.updateCustomer({
      id: customerId,
      rut: '11111111-1',
      razonSocial: 'Cliente Modificado SpA',
      giro: 'Otro Giro',
      direccion: 'Otra Dir',
      comuna: 'Providencia',
      correo: 'nuevo@test.cl',
      telefono: null,
    })
    const persisted = await BillingService.getInvoiceById(emitted.id)
    expect(persisted?.razonSocial).toBe('Cliente Prueba SpA')
    expect(persisted?.giro).toBe('Servicios TI')

    // Triggers de inmutabilidad en PostgreSQL
    await expect(
      prisma.$executeRaw`DELETE FROM facturas WHERE id = ${emitted.id}::uuid`
    ).rejects.toThrow()
    await expect(
      prisma.$executeRaw`UPDATE facturas SET total = 1 WHERE id = ${emitted.id}::uuid`
    ).rejects.toThrow()
    await expect(
      prisma.$executeRaw`DELETE FROM factura_detalles WHERE factura_id = ${emitted.id}::uuid`
    ).rejects.toThrow()
    await expect(
      prisma.$executeRaw`UPDATE factura_eventos SET mensaje = 'alterado' WHERE factura_id = ${emitted.id}::uuid`
    ).rejects.toThrow()
  })

  it('facturación directa crea venta interna, descuenta stock una vez y maneja EXENTO', async () => {
    const pExento = await ProductService.createProduct({
      nombre: 'Servicio Exento Directo',
      sku: `${testPrefix}-EX`,
      precioVenta: 5000,
      tipoIva: 'EXENTO',
      stockInicial: 4,
      stockMinimo: 1,
    })
    createdProductIds.push(pExento.id)

    const provider = new MockBillingProvider()
    const { factura } = await BillingService.emitDirectInvoice(
      {
        items: [{ productoId: pExento.id, cantidad: 2 }],
        receptor: {
          rut: '76000000-0',
          razonSocial: 'Receptor Exento Ltda',
          giro: 'Educación',
          direccion: 'Av. Exenta 10',
          comuna: 'Santiago',
        },
        idempotencyKey: randomUUID(),
      },
      provider
    )
    createdInvoiceIds.push(factura.id)
    for (const v of factura.ventas) createdSaleIds.push(v.id)

    expect(factura.estado).toBe('EMITIDA')
    expect(factura.tipoDocumento).toBe('FACTURA_EXENTA')
    expect(factura.exento).toBe(10000)
    expect(factura.iva).toBe(0)
    expect((await ProductService.getProductById(pExento.id))?.stockActual).toBe(2)
  })

  it('rechazo definitivo deja factura RECHAZADA sin folio y venta CONFIRMADA', async () => {
    const p = await ProductService.createProduct({
      nombre: 'Producto Rechazo Test',
      sku: `${testPrefix}-REJ`,
      precioVenta: 1000,
      tipoIva: 'AFECTO',
      stockInicial: 5,
      stockMinimo: 1,
    })
    createdProductIds.push(p.id)

    const { venta } = await SalesService.confirmSale({
      items: [{ productoId: p.id, cantidad: 1 }],
      idempotencyKey: randomUUID(),
    })
    createdSaleIds.push(venta.id)

    const provider = new MockBillingProvider({ rejectRuts: ['76000000-0'] })
    const { factura } = await BillingService.emitInvoiceFromSale(
      {
        ventaId: venta.id,
        receptor: {
          rut: '76000000-0',
          razonSocial: 'Receptor Rechazado',
          giro: 'Comercio',
          direccion: 'Calle 2',
          comuna: 'Santiago',
        },
        idempotencyKey: randomUUID(),
      },
      provider
    )
    createdInvoiceIds.push(factura.id)

    expect(factura.estado).toBe('RECHAZADA')
    expect(factura.folioSimulado).toBeNull()
    const saleAfter = await SalesService.getSaleById(venta.id)
    expect(saleAfter?.estado).toBe('CONFIRMADA')
    expect(saleAfter?.facturaId).toBe(factura.id)
  })

  it('error técnico mantiene PENDIENTE y reconcileInvoice finaliza vía getStatus()', async () => {
    const p = await ProductService.createProduct({
      nombre: 'Producto Reconcile Test',
      sku: `${testPrefix}-REC`,
      precioVenta: 1190,
      tipoIva: 'AFECTO',
      stockInicial: 3,
      stockMinimo: 1,
    })
    createdProductIds.push(p.id)

    const { venta } = await SalesService.confirmSale({
      items: [{ productoId: p.id, cantidad: 1 }],
      idempotencyKey: randomUUID(),
    })
    createdSaleIds.push(venta.id)

    let settled = false
    const flakyProvider: BillingProvider = {
      code: 'mock',
      async emit(_request: BillingRequest): Promise<BillingResult> {
        return {
          status: 'RESULTADO_DESCONOCIDO',
          code: 'TIMEOUT_SIMULADO',
          message: 'Timeout al consultar proveedor.',
          occurredAt: new Date().toISOString(),
        }
      },
      async getStatus(_operationId: string): Promise<BillingStatus> {
        if (!settled) {
          return {
            status: 'PENDIENTE',
            checkedAt: new Date().toISOString(),
            message: 'Aún procesando en proveedor.',
          }
        }
        return {
          status: 'EMITIDA',
          providerDocumentId: 'MOCK-RECONCILED-1',
          acceptedAt: new Date().toISOString(),
        }
      },
    }

    const { factura: pending } = await BillingService.emitInvoiceFromSale(
      {
        ventaId: venta.id,
        receptor: {
          rut: '76000000-0',
          razonSocial: 'Receptor Timeout',
          giro: 'Comercio',
          direccion: 'Calle 3',
          comuna: 'Santiago',
        },
        idempotencyKey: randomUUID(),
      },
      flakyProvider
    )
    createdInvoiceIds.push(pending.id)

    expect(pending.estado).toBe('PENDIENTE')
    expect(pending.folioSimulado).toBeNull()

    // Primera reconciliación sigue PENDIENTE
    const stillPending = await BillingService.reconcileInvoice(
      pending.id,
      flakyProvider
    )
    expect(stillPending.estado).toBe('PENDIENTE')

    // Proveedor confirma aceptación y segunda reconciliación finaliza como EMITIDA con folio
    settled = true
    const reconciled = await BillingService.reconcileInvoice(
      pending.id,
      flakyProvider
    )
    expect(reconciled.estado).toBe('EMITIDA')
    expect(reconciled.folioSimulado).toBeGreaterThan(0)
  })
})
