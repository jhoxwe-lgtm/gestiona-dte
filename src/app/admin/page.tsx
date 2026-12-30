import { requireAdminPageSession } from '@/lib/auth'
import { AdminService } from '@/modules/admin/application/admin.service'
import {
  AdminTableKeySchema,
  type AdminTableKey,
} from '@/modules/admin/schemas/admin.schema'
import { AdminDashboard } from './_components/admin-dashboard'
import type { AdminTabKey, AdminTablePayload } from './_components/admin-types'

export const dynamic = 'force-dynamic'

function parseTab(raw?: string): AdminTabKey {
  if (
    raw === 'monitoreo' ||
    raw === 'usuarios' ||
    raw === 'sesiones' ||
    raw === 'tablas'
  ) {
    return raw
  }
  return 'monitoreo'
}

function parseTable(raw?: string): AdminTableKey {
  const parsed = AdminTableKeySchema.safeParse(raw)
  return parsed.success ? parsed.data : 'productos'
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; tabla?: string; q?: string }>
}) {
  const session = await requireAdminPageSession()
  const sp = await searchParams
  const activeTab = parseTab(sp.tab)
  const activeTable = parseTable(sp.tabla)
  const tableSearch = sp.q?.trim() ?? ''

  const [overview, users, sessions, accessLogs] = await Promise.all([
    AdminService.getMonitoringOverview(),
    activeTab === 'usuarios' || activeTable === 'usuarios'
      ? AdminService.listUsers()
      : Promise.resolve([]),
    activeTab === 'sesiones'
      ? AdminService.listSessions({ estado: 'TODAS', limit: 120 })
      : Promise.resolve([]),
    activeTab === 'sesiones'
      ? AdminService.listAccessLogs({ limit: 120 })
      : Promise.resolve([]),
  ])

  const tableData: AdminTablePayload = {
    activeTable,
    search: tableSearch,
  }

  if (activeTab === 'tablas') {
    switch (activeTable) {
      case 'productos': {
        const rows = (await AdminService.listTableRecords(
          'productos',
          tableSearch
        )) as Awaited<ReturnType<typeof AdminService.listTableRecords>>
        tableData.productos = (
          rows as Array<{
            id: string
            sku: string | null
            nombre: string
            descripcion: string | null
            precioVenta: number
            tipoIva: 'AFECTO' | 'EXENTO'
            stockActual: number
            stockMinimo: number
            activo: boolean
            updatedAt: Date
          }>
        ).map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }))
        break
      }
      case 'clientes': {
        const rows = (await AdminService.listTableRecords(
          'clientes',
          tableSearch
        )) as Array<{
          id: string
          rut: string
          razonSocial: string
          giro: string
          direccion: string
          comuna: string
          correo: string | null
          telefono: string | null
          activo: boolean
          updatedAt: Date
        }>
        tableData.clientes = rows.map((r) => ({
          ...r,
          updatedAt: r.updatedAt.toISOString(),
        }))
        break
      }
      case 'secuencias': {
        const rows = (await AdminService.listTableRecords(
          'secuencias',
          tableSearch
        )) as Array<{ clave: string; valor: bigint; updatedAt: Date }>
        tableData.secuencias = rows.map((r) => ({
          clave: r.clave,
          valor: r.valor.toString(),
          updatedAt: r.updatedAt.toISOString(),
        }))
        break
      }
      case 'usuarios': {
        tableData.usuarios = users.map((u) => ({
          ...u,
          lockedUntil: u.lockedUntil?.toISOString() ?? null,
          lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
          createdAt: u.createdAt.toISOString(),
        }))
        break
      }
      case 'ventas': {
        const rows = (await AdminService.listTableRecords(
          'ventas',
          tableSearch
        )) as Array<{
          id: string
          numeroInterno: string
          estado: 'BORRADOR' | 'CONFIRMADA' | 'FACTURADA'
          origen: 'POS' | 'FACTURACION_DIRECTA'
          total: number
          fecha: Date
          cliente: { rut: string; razonSocial: string } | null
          factura: {
            id: string
            folioSimulado: number | null
            estado: 'PENDIENTE' | 'EMITIDA' | 'RECHAZADA' | 'ANULADA'
          } | null
        }>
        tableData.ventas = rows.map((r) => ({
          ...r,
          fecha: r.fecha.toISOString(),
        }))
        break
      }
      case 'facturas': {
        const rows = (await AdminService.listTableRecords(
          'facturas',
          tableSearch
        )) as Array<{
          id: string
          folioSimulado: number | null
          tipoDocumento: 'FACTURA_AFECTA' | 'FACTURA_EXENTA' | 'NOTA_CREDITO'
          estado: 'PENDIENTE' | 'EMITIDA' | 'RECHAZADA' | 'ANULADA'
          rutReceptor: string
          razonSocial: string
          total: number
          fechaSolicitud: Date
        }>
        tableData.facturas = rows.map((r) => ({
          ...r,
          fechaSolicitud: r.fechaSolicitud.toISOString(),
        }))
        break
      }
      case 'movimientos_stock': {
        const rows = (await AdminService.listTableRecords(
          'movimientos_stock',
          tableSearch
        )) as Array<{
          id: string
          tipoMovimiento: 'ENTRADA' | 'SALIDA'
          cantidad: number
          motivo: string
          createdAt: Date
          producto: { sku: string | null; nombre: string }
        }>
        tableData.movimientos_stock = rows.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        }))
        break
      }
      case 'factura_eventos': {
        const rows = (await AdminService.listTableRecords(
          'factura_eventos',
          tableSearch
        )) as Array<{
          id: string
          tipo:
            | 'CREADA'
            | 'EMISION_INICIADA'
            | 'EMISION_ACEPTADA'
            | 'EMISION_RECHAZADA'
            | 'REINTENTO_SOLICITADO'
            | 'PDF_GENERADO'
            | 'PDF_ERROR'
          estadoAnterior:
            | 'PENDIENTE'
            | 'EMITIDA'
            | 'RECHAZADA'
            | 'ANULADA'
            | null
          estadoNuevo: 'PENDIENTE' | 'EMITIDA' | 'RECHAZADA' | 'ANULADA' | null
          codigo: string | null
          mensaje: string | null
          createdAt: Date
          factura: {
            folioSimulado: number | null
            tipoDocumento: 'FACTURA_AFECTA' | 'FACTURA_EXENTA' | 'NOTA_CREDITO'
          }
        }>
        tableData.factura_eventos = rows.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        }))
        break
      }
    }
  }

  return (
    <AdminDashboard
      activeTab={activeTab}
      currentAdminId={session.user.id}
      currentSessionId={session.sessionId}
      overview={{
        ...overview,
        recentAccessLogs: overview.recentAccessLogs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        })),
      }}
      users={users.map((u) => ({
        ...u,
        lockedUntil: u.lockedUntil?.toISOString() ?? null,
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        createdAt: u.createdAt.toISOString(),
      }))}
      sessions={sessions.map((s) => ({
        ...s,
        lastActivityAt: s.lastActivityAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        closedAt: s.closedAt?.toISOString() ?? null,
        createdAt: s.createdAt.toISOString(),
      }))}
      accessLogs={accessLogs.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      }))}
      tableData={tableData}
    />
  )
}
