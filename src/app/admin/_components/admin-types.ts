import type {
  EstadoFactura,
  EstadoSesion,
  EstadoVenta,
  OrigenVenta,
  RolUsuario,
  TipoDocumento,
  TipoEventoAcceso,
  TipoEventoFactura,
  TipoIva,
  TipoMovimientoStock,
} from '@/generated/prisma/enums'
import type { AdminTableKey } from '@/modules/admin/schemas/admin.schema'

export type AdminTabKey = 'monitoreo' | 'usuarios' | 'sesiones' | 'tablas'

export interface SerializedTableCounts {
  productos: number
  clientes: number
  usuarios: number
  secuencias: number
  ventas: number
  facturas: number
  movimientos_stock: number
  factura_eventos: number
  sesiones: number
  registros_acceso: number
}

export interface SerializedAccessLog {
  id: string
  usuarioId: string | null
  usernameIntentado: string
  tipo: TipoEventoAcceso
  ipAddress: string | null
  userAgent: string | null
  detalle: string | null
  createdAt: string
}

export interface SerializedMonitoringOverview {
  dbConnected: boolean
  dbLatencyMs: number
  counts: SerializedTableCounts
  usersSummary: {
    total: number
    activos: number
    admins: number
    vendedores: number
    bloqueados: number
  }
  securitySummary: {
    activeSessions: number
    inactiveSessions24h: number
    failedLogins24h: number
    blockedEvents24h: number
    uniqueIps24h: number
  }
  recentAccessLogs: SerializedAccessLog[]
}

export interface SerializedAdminUser {
  id: string
  username: string
  nombre: string
  rol: RolUsuario
  activo: boolean
  failedLoginAttempts: number
  lockedUntil: string | null
  isLocked: boolean
  lastLoginAt: string | null
  createdAt: string
  activeSessionsCount: number
}

export interface SerializedAdminSession {
  id: string
  usuarioId: string
  username: string
  nombre: string
  rol: RolUsuario
  estado: EstadoSesion
  ipAddress: string | null
  userAgent: string | null
  lastActivityAt: string
  expiresAt: string
  closedAt: string | null
  createdAt: string
}

export interface SerializedProductoRow {
  id: string
  sku: string | null
  nombre: string
  descripcion: string | null
  precioVenta: number
  tipoIva: TipoIva
  stockActual: number
  stockMinimo: number
  activo: boolean
  updatedAt: string
}

export interface SerializedClienteRow {
  id: string
  rut: string
  razonSocial: string
  giro: string
  direccion: string
  comuna: string
  correo: string | null
  telefono: string | null
  activo: boolean
  updatedAt: string
}

export interface SerializedSecuenciaRow {
  clave: string
  valor: string
  updatedAt: string
}

export interface SerializedVentaRow {
  id: string
  numeroInterno: string
  estado: EstadoVenta
  origen: OrigenVenta
  total: number
  fecha: string
  cliente: { rut: string; razonSocial: string } | null
  factura: { id: string; folioSimulado: number | null; estado: EstadoFactura } | null
}

export interface SerializedFacturaRow {
  id: string
  folioSimulado: number | null
  tipoDocumento: TipoDocumento
  estado: EstadoFactura
  rutReceptor: string
  razonSocial: string
  total: number
  fechaSolicitud: string
}

export interface SerializedMovimientoRow {
  id: string
  tipoMovimiento: TipoMovimientoStock
  cantidad: number
  motivo: string
  createdAt: string
  producto: { sku: string | null; nombre: string }
}

export interface SerializedFacturaEventoRow {
  id: string
  tipo: TipoEventoFactura
  estadoAnterior: EstadoFactura | null
  estadoNuevo: EstadoFactura | null
  codigo: string | null
  mensaje: string | null
  createdAt: string
  factura: { folioSimulado: number | null; tipoDocumento: TipoDocumento }
}

export interface AdminTablePayload {
  activeTable: AdminTableKey
  search: string
  productos?: SerializedProductoRow[]
  clientes?: SerializedClienteRow[]
  usuarios?: SerializedAdminUser[]
  secuencias?: SerializedSecuenciaRow[]
  ventas?: SerializedVentaRow[]
  facturas?: SerializedFacturaRow[]
  movimientos_stock?: SerializedMovimientoRow[]
  factura_eventos?: SerializedFacturaEventoRow[]
}

export function formatDateTimeCL(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso))
}

export function formatCLP(amount: number): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function summarizeUserAgent(ua: string | null | undefined): string {
  if (!ua) return 'Desconocido'
  if (ua.includes('Edg/')) return 'Microsoft Edge'
  if (ua.includes('Chrome/')) return 'Google Chrome'
  if (ua.includes('Firefox/')) return 'Mozilla Firefox'
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari'
  if (ua.includes('Playwright')) return 'Playwright Test'
  if (ua.includes('Vitest')) return 'Vitest'
  return ua.slice(0, 36)
}
