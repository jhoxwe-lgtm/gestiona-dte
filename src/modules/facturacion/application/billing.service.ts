import { prisma } from '@/lib/db'
import { getIssuerSnapshot } from '@/lib/env'
import { AppError, isPrismaUniqueError } from '@/lib/errors'
import { MAX_CLP_AMOUNT } from '@/lib/money'
import { SequenceService } from '@/lib/sequence.service'
import type { TipoDocumento, TipoIva } from '@/generated/prisma/enums'
import {
  calculateLineAmounts,
  formatSaleNumber,
  sumLineAmounts,
} from '@/modules/ventas/domain/sales.rules'
import type {
  BillingProvider,
  BillingRequest,
  BillingResult,
  BillingStatus,
} from '@/providers/billing/billing-provider'
import { getBillingProvider } from '@/providers/billing/billing-provider.factory'
import {
  emitDirectInvoiceSchema,
  emitFromSaleSchema,
  type EmitDirectInvoiceInput,
  type EmitFromSaleInput,
} from '../schemas/billing.schema'

interface LockedSaleRow {
  id: string
  estado: string
  factura_id: string | null
  neto: number
  iva: number
  exento: number
  total: number
}

interface LockedProductRow {
  id: string
  nombre: string
  sku: string | null
  precio_venta: number
  tipo_iva: TipoIva
  stock_actual: number
  activo: boolean
}

function deriveDocumentType(
  lines: { tipoIva: TipoIva }[]
): Extract<TipoDocumento, 'FACTURA_AFECTA' | 'FACTURA_EXENTA'> {
  return lines.some((l) => l.tipoIva === 'AFECTO')
    ? 'FACTURA_AFECTA'
    : 'FACTURA_EXENTA'
}

export class BillingService {
  static async listInvoices(limit = 50) {
    return prisma.factura.findMany({
      include: {
        detalles: true,
        ventas: {
          select: { id: true, numeroInterno: true, estado: true },
        },
        eventos: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: limit,
    })
  }

  static async getInvoiceById(id: string) {
    return prisma.factura.findUnique({
      where: { id },
      include: {
        detalles: { orderBy: { nombreProducto: 'asc' } },
        ventas: { select: { id: true, numeroInterno: true, estado: true, fecha: true } },
        eventos: { orderBy: { createdAt: 'asc' } },
        cliente: { select: { id: true, rut: true, razonSocial: true } },
      },
    })
  }

  static async listUninvoicedSales() {
    return prisma.venta.findMany({
      where: {
        estado: 'CONFIRMADA',
        facturaId: null,
      },
      include: {
        detalles: { orderBy: { nombreProducto: 'asc' } },
      },
      orderBy: { fecha: 'desc' },
    })
  }

  static async emitInvoiceFromSale(
    input: EmitFromSaleInput,
    provider: BillingProvider = getBillingProvider()
  ) {
    const data = emitFromSaleSchema.parse(input)

    const existingByKey = await prisma.factura.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      include: { detalles: true, ventas: true, eventos: true },
    })
    if (existingByKey) {
      return { factura: existingByKey, deduplicated: true }
    }

    const issuer = getIssuerSnapshot()

    let pendingFacturaId: string
    let billingRequest: BillingRequest

    try {
      const prepared = await prisma.$transaction(async (tx) => {
        // 1. Bloquear venta para garantizar 1:1 y evitar doble facturación
        const saleRows = await tx.$queryRaw<LockedSaleRow[]>`
          SELECT id, estado, factura_id, neto, iva, exento, total
          FROM ventas
          WHERE id = ${data.ventaId}::uuid
          FOR UPDATE
        `
        const sale = saleRows[0]
        if (!sale) {
          throw new AppError('VENTA_NO_ENCONTRADA', 'La venta seleccionada no existe.')
        }
        if (sale.factura_id !== null) {
          throw new AppError(
            'VENTA_YA_FACTURADA',
            'Esta venta ya se encuentra asociada a una factura.'
          )
        }
        if (sale.estado !== 'CONFIRMADA') {
          throw new AppError(
            'VENTA_ESTADO_INVALIDO',
            `La venta está en estado ${sale.estado} y no puede facturarse.`
          )
        }

        // 2. Resolver snapshot del receptor
        let receiverId: string | null = null
        let receiver: {
          rut: string
          razonSocial: string
          giro: string
          direccion: string
          comuna: string
          correo: string | null
          telefono: string | null
        }

        if (data.clienteId) {
          const customer = await tx.cliente.findUnique({
            where: { id: data.clienteId },
          })
          if (!customer) {
            throw new AppError('CLIENTE_NO_ENCONTRADO', 'El cliente seleccionado no existe.')
          }
          if (!customer.activo) {
            throw new AppError('CLIENTE_INACTIVO', 'El cliente seleccionado está desactivado.')
          }
          receiverId = customer.id
          receiver = {
            rut: customer.rut,
            razonSocial: customer.razonSocial,
            giro: customer.giro,
            direccion: customer.direccion,
            comuna: customer.comuna,
            correo: customer.correo,
            telefono: customer.telefono,
          }
        } else {
          const r = data.receptor!
          receiver = {
            rut: r.rut,
            razonSocial: r.razonSocial,
            giro: r.giro,
            direccion: r.direccion,
            comuna: r.comuna,
            correo: r.correo,
            telefono: r.telefono,
          }
        }

        // 3. Copiar líneas desde venta_detalles sin recalcular IVA
        const saleLines = await tx.ventaDetalle.findMany({
          where: { ventaId: sale.id },
          orderBy: { nombreProducto: 'asc' },
        })
        const tipoDocumento = deriveDocumentType(saleLines)
        const now = new Date()

        // 4. Crear factura PENDIENTE con snapshots de emisor y receptor
        const factura = await tx.factura.create({
          data: {
            folioSimulado: null,
            tipoDocumento,
            estado: 'PENDIENTE',
            clienteId: receiverId,
            rutReceptor: receiver.rut,
            razonSocial: receiver.razonSocial,
            giro: receiver.giro,
            direccion: receiver.direccion,
            comuna: receiver.comuna,
            correo: receiver.correo,
            telefono: receiver.telefono,
            emisorRut: issuer.rut,
            emisorRazonSocial: issuer.razonSocial,
            emisorGiro: issuer.giro,
            emisorDireccion: issuer.direccion,
            emisorComuna: issuer.comuna,
            emisorCorreo: issuer.correo,
            neto: sale.neto,
            iva: sale.iva,
            exento: sale.exento,
            total: sale.total,
            fechaSolicitud: now,
            fechaAceptacion: null,
            fechaEmisionEfectiva: null,
            idempotencyKey: data.idempotencyKey,
            proveedor: provider.code,
            detalles: {
              create: saleLines.map((l) => ({
                productoId: l.productoId,
                ventaDetalleId: l.id,
                nombreProducto: l.nombreProducto,
                sku: l.sku,
                cantidad: l.cantidad,
                precioUnitario: l.precioUnitario,
                tipoIva: l.tipoIva,
                neto: l.neto,
                iva: l.iva,
                exento: l.exento,
                total: l.total,
              })),
            },
          },
        })

        // 5. Bloquear factura y verificar que no tenga otra venta asociada (MVP 1:1)
        await tx.$queryRaw`SELECT id FROM facturas WHERE id = ${factura.id}::uuid FOR UPDATE`
        const linkedCount = await tx.venta.count({
          where: { facturaId: factura.id },
        })
        if (linkedCount > 0) {
          throw new AppError(
            'FACTURA_YA_VINCULADA',
            'La factura ya se encuentra vinculada a otra venta.'
          )
        }

        await tx.venta.update({
          where: { id: sale.id },
          data: { facturaId: factura.id },
        })

        await tx.facturaEvento.create({
          data: {
            facturaId: factura.id,
            tipo: 'CREADA',
            estadoAnterior: null,
            estadoNuevo: 'PENDIENTE',
            proveedor: provider.code,
            mensaje: 'Factura simulada creada en estado PENDIENTE.',
          },
        })

        const request: BillingRequest = {
          operationId: factura.id,
          documentType: tipoDocumento,
          requestedAt: now.toISOString(),
          issuer: {
            name: issuer.razonSocial,
            rut: issuer.rut,
            businessActivity: issuer.giro,
            address: issuer.direccion,
            commune: issuer.comuna,
            email: issuer.correo,
          },
          receiver: {
            rut: receiver.rut,
            businessName: receiver.razonSocial,
            businessActivity: receiver.giro,
            address: receiver.direccion,
            commune: receiver.comuna,
            email: receiver.correo,
            phone: receiver.telefono,
          },
          lines: saleLines.map((l) => ({
            description: l.nombreProducto,
            sku: l.sku,
            quantity: l.cantidad,
            unitGrossAmount: l.precioUnitario,
            taxType: l.tipoIva,
            netAmount: l.neto,
            taxAmount: l.iva,
            exemptAmount: l.exento,
            totalAmount: l.total,
          })),
          totals: {
            net: sale.neto,
            tax: sale.iva,
            exempt: sale.exento,
            total: sale.total,
          },
        }

        return { facturaId: factura.id, request }
      })

      pendingFacturaId = prepared.facturaId
      billingRequest = prepared.request
    } catch (err) {
      if (isPrismaUniqueError(err, 'idempotency_key')) {
        const existing = await prisma.factura.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
          include: { detalles: true, ventas: true, eventos: true },
        })
        if (existing) {
          return { factura: existing, deduplicated: true }
        }
      }
      if (isPrismaUniqueError(err, 'venta_detalle_id')) {
        throw new AppError(
          'VENTA_YA_FACTURADA',
          'Las líneas de esta venta ya fueron facturadas.'
        )
      }
      throw err
    }

    // 6. Llamada al proveedor FUERA de la transacción de base de datos
    await prisma.facturaEvento.create({
      data: {
        facturaId: pendingFacturaId,
        tipo: 'EMISION_INICIADA',
        estadoAnterior: 'PENDIENTE',
        estadoNuevo: 'PENDIENTE',
        proveedor: provider.code,
        mensaje: 'Solicitud de emisión enviada al proveedor.',
      },
    })

    const result = await provider.emit(billingRequest)
    const finalized = await this.applyProviderResult(
      pendingFacturaId,
      provider.code,
      result
    )

    return { factura: finalized, deduplicated: false }
  }

  static async emitDirectInvoice(
    input: EmitDirectInvoiceInput,
    provider: BillingProvider = getBillingProvider()
  ) {
    const data = emitDirectInvoiceSchema.parse(input)

    const existingByKey = await prisma.factura.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      include: { detalles: true, ventas: true, eventos: true },
    })
    if (existingByKey) {
      return { factura: existingByKey, deduplicated: true }
    }

    const issuer = getIssuerSnapshot()
    const sortedItems = [...data.items].sort((a, b) =>
      a.productoId.localeCompare(b.productoId)
    )
    const productIds = sortedItems.map((i) => i.productoId)

    let pendingFacturaId: string
    let billingRequest: BillingRequest

    try {
      const prepared = await prisma.$transaction(async (tx) => {
        // 1. Resolver receptor
        let receiverId: string | null = null
        let receiver: {
          rut: string
          razonSocial: string
          giro: string
          direccion: string
          comuna: string
          correo: string | null
          telefono: string | null
        }

        if (data.clienteId) {
          const customer = await tx.cliente.findUnique({
            where: { id: data.clienteId },
          })
          if (!customer) {
            throw new AppError('CLIENTE_NO_ENCONTRADO', 'El cliente seleccionado no existe.')
          }
          if (!customer.activo) {
            throw new AppError('CLIENTE_INACTIVO', 'El cliente seleccionado está desactivado.')
          }
          receiverId = customer.id
          receiver = {
            rut: customer.rut,
            razonSocial: customer.razonSocial,
            giro: customer.giro,
            direccion: customer.direccion,
            comuna: customer.comuna,
            correo: customer.correo,
            telefono: customer.telefono,
          }
        } else {
          const r = data.receptor!
          receiver = {
            rut: r.rut,
            razonSocial: r.razonSocial,
            giro: r.giro,
            direccion: r.direccion,
            comuna: r.comuna,
            correo: r.correo,
            telefono: r.telefono,
          }
        }

        // 2. Bloquear productos activos y validar stock
        const lockedProducts = await tx.$queryRaw<LockedProductRow[]>`
          SELECT id, nombre, sku, precio_venta, tipo_iva, stock_actual, activo
          FROM productos
          WHERE id = ANY(${productIds}::uuid[])
          ORDER BY id
          FOR UPDATE
        `
        const productMap = new Map(lockedProducts.map((p) => [p.id, p]))

        const preparedLines = sortedItems.map((item) => {
          const product = productMap.get(item.productoId)
          if (!product) {
            throw new AppError(
              'PRODUCTO_NO_ENCONTRADO',
              'Uno de los productos seleccionados no existe.'
            )
          }
          if (!product.activo) {
            throw new AppError(
              'PRODUCTO_INACTIVO',
              `El producto "${product.nombre}" está desactivado.`
            )
          }
          if (product.stock_actual < item.cantidad) {
            throw new AppError(
              'STOCK_INSUFICIENTE',
              `Stock insuficiente para "${product.nombre}". Disponible: ${product.stock_actual}, solicitado: ${item.cantidad}.`
            )
          }

          const amounts = calculateLineAmounts({
            precioUnitario: product.precio_venta,
            cantidad: item.cantidad,
            tipoIva: product.tipo_iva,
          })

          return {
            productoId: product.id,
            nombreProducto: product.nombre,
            sku: product.sku,
            cantidad: item.cantidad,
            precioUnitario: product.precio_venta,
            tipoIva: product.tipo_iva,
            ...amounts,
          }
        })

        const totals = sumLineAmounts(preparedLines)
        if (totals.total > MAX_CLP_AMOUNT) {
          throw new AppError(
            'MONTO_EXCEDIDO',
            `El total supera el máximo permitido de ${MAX_CLP_AMOUNT.toLocaleString('es-CL')} CLP.`
          )
        }

        const seqValue = await SequenceService.nextValue(tx, 'VENTA')
        const numeroInterno = formatSaleNumber(seqValue)
        const now = new Date()
        const tipoDocumento = deriveDocumentType(preparedLines)

        // 3. Crear factura PENDIENTE
        const factura = await tx.factura.create({
          data: {
            folioSimulado: null,
            tipoDocumento,
            estado: 'PENDIENTE',
            clienteId: receiverId,
            rutReceptor: receiver.rut,
            razonSocial: receiver.razonSocial,
            giro: receiver.giro,
            direccion: receiver.direccion,
            comuna: receiver.comuna,
            correo: receiver.correo,
            telefono: receiver.telefono,
            emisorRut: issuer.rut,
            emisorRazonSocial: issuer.razonSocial,
            emisorGiro: issuer.giro,
            emisorDireccion: issuer.direccion,
            emisorComuna: issuer.comuna,
            emisorCorreo: issuer.correo,
            neto: totals.neto,
            iva: totals.iva,
            exento: totals.exento,
            total: totals.total,
            fechaSolicitud: now,
            fechaAceptacion: null,
            fechaEmisionEfectiva: null,
            idempotencyKey: data.idempotencyKey,
            proveedor: provider.code,
          },
        })

        // 4. Crear venta interna CONFIRMADA vinculada a la factura
        const venta = await tx.venta.create({
          data: {
            numeroInterno,
            estado: 'CONFIRMADA',
            origen: 'FACTURACION_DIRECTA',
            clienteId: receiverId,
            facturaId: factura.id,
            idempotencyKey: data.idempotencyKey,
            neto: totals.neto,
            iva: totals.iva,
            exento: totals.exento,
            total: totals.total,
            fecha: now,
            detalles: {
              create: preparedLines,
            },
          },
          include: { detalles: true },
        })

        // 5. Copiar detalles a factura_detalles vinculando venta_detalle_id
        await tx.facturaDetalle.createMany({
          data: venta.detalles.map((d) => ({
            facturaId: factura.id,
            productoId: d.productoId,
            ventaDetalleId: d.id,
            nombreProducto: d.nombreProducto,
            sku: d.sku,
            cantidad: d.cantidad,
            precioUnitario: d.precioUnitario,
            tipoIva: d.tipoIva,
            neto: d.neto,
            iva: d.iva,
            exento: d.exento,
            total: d.total,
          })),
        })

        // 6. Descontar stock condicional y registrar SALIDA
        for (const line of preparedLines) {
          const updatedCount = await tx.$executeRaw`
            UPDATE productos
            SET stock_actual = stock_actual - ${line.cantidad}, updated_at = now()
            WHERE id = ${line.productoId}::uuid
              AND stock_actual >= ${line.cantidad}
              AND activo = true
          `
          if (updatedCount !== 1) {
            throw new AppError(
              'STOCK_INSUFICIENTE',
              `Stock insuficiente al descontar "${line.nombreProducto}".`
            )
          }

          await tx.movimientoStock.create({
            data: {
              productoId: line.productoId,
              ventaId: venta.id,
              tipoMovimiento: 'SALIDA',
              cantidad: line.cantidad,
              motivo: `Facturación directa ${numeroInterno}`,
              idempotencyKey: `venta:${venta.id}:salida:${line.productoId}`,
            },
          })
        }

        await tx.facturaEvento.create({
          data: {
            facturaId: factura.id,
            tipo: 'CREADA',
            estadoAnterior: null,
            estadoNuevo: 'PENDIENTE',
            proveedor: provider.code,
            mensaje: `Factura creada por facturación directa (venta ${numeroInterno}).`,
          },
        })

        const request: BillingRequest = {
          operationId: factura.id,
          documentType: tipoDocumento,
          requestedAt: now.toISOString(),
          issuer: {
            name: issuer.razonSocial,
            rut: issuer.rut,
            businessActivity: issuer.giro,
            address: issuer.direccion,
            commune: issuer.comuna,
            email: issuer.correo,
          },
          receiver: {
            rut: receiver.rut,
            businessName: receiver.razonSocial,
            businessActivity: receiver.giro,
            address: receiver.direccion,
            commune: receiver.comuna,
            email: receiver.correo,
            phone: receiver.telefono,
          },
          lines: preparedLines.map((l) => ({
            description: l.nombreProducto,
            sku: l.sku,
            quantity: l.cantidad,
            unitGrossAmount: l.precioUnitario,
            taxType: l.tipoIva,
            netAmount: l.neto,
            taxAmount: l.iva,
            exemptAmount: l.exento,
            totalAmount: l.total,
          })),
          totals: {
            net: totals.neto,
            tax: totals.iva,
            exempt: totals.exento,
            total: totals.total,
          },
        }

        return { facturaId: factura.id, request }
      })

      pendingFacturaId = prepared.facturaId
      billingRequest = prepared.request
    } catch (err) {
      if (isPrismaUniqueError(err, 'idempotency_key')) {
        const existing = await prisma.factura.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
          include: { detalles: true, ventas: true, eventos: true },
        })
        if (existing) {
          return { factura: existing, deduplicated: true }
        }
      }
      throw err
    }

    await prisma.facturaEvento.create({
      data: {
        facturaId: pendingFacturaId,
        tipo: 'EMISION_INICIADA',
        estadoAnterior: 'PENDIENTE',
        estadoNuevo: 'PENDIENTE',
        proveedor: provider.code,
        mensaje: 'Solicitud de emisión directa enviada al proveedor.',
      },
    })

    const result = await provider.emit(billingRequest)
    const finalized = await this.applyProviderResult(
      pendingFacturaId,
      provider.code,
      result
    )

    return { factura: finalized, deduplicated: false }
  }

  static async reconcileInvoice(
    facturaId: string,
    provider: BillingProvider = getBillingProvider()
  ) {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
      include: { detalles: true, ventas: true, eventos: true },
    })
    if (!factura) {
      throw new AppError('FACTURA_NO_ENCONTRADA', 'La factura no existe.')
    }
    if (factura.estado !== 'PENDIENTE') {
      throw new AppError(
        'FACTURA_ESTADO_INVALIDO',
        `Solo se pueden reconciliar facturas PENDIENTE (estado actual: ${factura.estado}).`
      )
    }

    // Consultar estado fuera de transacción de BD
    const status = await provider.getStatus(factura.id)
    return this.applyStatusResult(factura.id, provider.code, status)
  }

  private static async applyProviderResult(
    facturaId: string,
    providerCode: string,
    result: BillingResult
  ) {
    if (result.status === 'EMITIDA') {
      return this.finalizeAccepted(
        facturaId,
        providerCode,
        result.providerDocumentId,
        result.acceptedAt,
        result.documentDate
      )
    }

    if (result.status === 'RECHAZADA') {
      return this.finalizeRejected(
        facturaId,
        providerCode,
        result.code,
        result.message
      )
    }

    // ERROR_TRANSITORIO o RESULTADO_DESCONOCIDO: mantener PENDIENTE y registrar evento
    await prisma.facturaEvento.create({
      data: {
        facturaId,
        tipo: 'REINTENTO_SOLICITADO',
        estadoAnterior: 'PENDIENTE',
        estadoNuevo: 'PENDIENTE',
        proveedor: providerCode,
        codigo: result.code,
        mensaje: `${result.status}: ${result.message} Requiere reconciliación vía getStatus().`,
      },
    })

    return prisma.factura.findUniqueOrThrow({
      where: { id: facturaId },
      include: { detalles: true, ventas: true, eventos: true },
    })
  }

  private static async applyStatusResult(
    facturaId: string,
    providerCode: string,
    status: BillingStatus
  ) {
    if (status.status === 'EMITIDA') {
      return this.finalizeAccepted(
        facturaId,
        providerCode,
        status.providerDocumentId,
        status.acceptedAt,
        status.documentDate
      )
    }

    if (status.status === 'RECHAZADA') {
      return this.finalizeRejected(
        facturaId,
        providerCode,
        status.code,
        status.message
      )
    }

    await prisma.facturaEvento.create({
      data: {
        facturaId,
        tipo: 'REINTENTO_SOLICITADO',
        estadoAnterior: 'PENDIENTE',
        estadoNuevo: 'PENDIENTE',
        proveedor: providerCode,
        codigo: status.status,
        mensaje:
          status.status === 'PENDIENTE'
            ? status.message ?? 'La operación sigue PENDIENTE en el proveedor.'
            : 'La operación aún no figura registrada en el proveedor.',
      },
    })

    return prisma.factura.findUniqueOrThrow({
      where: { id: facturaId },
      include: { detalles: true, ventas: true, eventos: true },
    })
  }

  private static async finalizeAccepted(
    facturaId: string,
    providerCode: string,
    providerDocumentId: string,
    acceptedAtIso: string,
    documentDateIso?: string
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM facturas WHERE id = ${facturaId}::uuid FOR UPDATE`
      const current = await tx.factura.findUniqueOrThrow({
        where: { id: facturaId },
      })

      if (current.estado === 'EMITIDA') {
        return tx.factura.findUniqueOrThrow({
          where: { id: facturaId },
          include: { detalles: true, ventas: true, eventos: true },
        })
      }

      const folioBigInt = await SequenceService.nextValue(tx, 'FACTURA_MOCK')
      const folio = Number(folioBigInt)
      const acceptedAt = new Date(acceptedAtIso)
      const effectiveDate = documentDateIso ? new Date(documentDateIso) : acceptedAt

      await tx.factura.update({
        where: { id: facturaId },
        data: {
          estado: 'EMITIDA',
          folioSimulado: folio,
          fechaAceptacion: acceptedAt,
          fechaEmisionEfectiva: effectiveDate,
          proveedorDocumentoId: providerDocumentId,
        },
      })

      await tx.venta.updateMany({
        where: { facturaId },
        data: { estado: 'FACTURADA' },
      })

      await tx.facturaEvento.create({
        data: {
          facturaId,
          tipo: 'EMISION_ACEPTADA',
          estadoAnterior: current.estado,
          estadoNuevo: 'EMITIDA',
          proveedor: providerCode,
          codigo: 'ACEPTADA',
          mensaje: `Factura emitida con folio simulado ${SequenceService.formatFolioSimulado(folio)}.`,
        },
      })

      return tx.factura.findUniqueOrThrow({
        where: { id: facturaId },
        include: { detalles: true, ventas: true, eventos: true },
      })
    })
  }

  private static async finalizeRejected(
    facturaId: string,
    providerCode: string,
    code: string,
    message: string
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM facturas WHERE id = ${facturaId}::uuid FOR UPDATE`
      const current = await tx.factura.findUniqueOrThrow({
        where: { id: facturaId },
      })

      if (current.estado === 'RECHAZADA') {
        return tx.factura.findUniqueOrThrow({
          where: { id: facturaId },
          include: { detalles: true, ventas: true, eventos: true },
        })
      }

      await tx.factura.update({
        where: { id: facturaId },
        data: {
          estado: 'RECHAZADA',
        },
      })

      // La venta permanece CONFIRMADA y vinculada a esta factura rechazada (no consume folio)
      await tx.facturaEvento.create({
        data: {
          facturaId,
          tipo: 'EMISION_RECHAZADA',
          estadoAnterior: current.estado,
          estadoNuevo: 'RECHAZADA',
          proveedor: providerCode,
          codigo: code,
          mensaje: message,
        },
      })

      return tx.factura.findUniqueOrThrow({
        where: { id: facturaId },
        include: { detalles: true, ventas: true, eventos: true },
      })
    })
  }
}
