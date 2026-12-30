'use client'

import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Database,
  FilePlus2,
  FileText,
  Globe,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Users,
  Warehouse,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  formatDateTimeCL,
  type AdminTabKey,
  type SerializedMonitoringOverview,
} from './admin-types'

function accessBadgeVariant(tipo: string) {
  switch (tipo) {
    case 'LOGIN_EXITOSO':
      return 'success' as const
    case 'LOGIN_FALLIDO':
      return 'warning' as const
    case 'CUENTA_BLOQUEADA':
    case 'SESION_REVOCADA':
      return 'destructive' as const
    default:
      return 'secondary' as const
  }
}

export function MonitoringSection({
  overview,
  onNavigateTab,
}: {
  overview: SerializedMonitoringOverview
  onNavigateTab: (tab: AdminTabKey) => void
}) {
  const { counts, usersSummary, securitySummary, recentAccessLogs } = overview

  const platformModules = [
    {
      href: '/ventas',
      title: 'Ventas / POS',
      count: counts.ventas,
      label: 'ventas registradas',
      icon: ShoppingCart,
    },
    {
      href: '/facturacion',
      title: 'Facturación DTE',
      count: counts.facturas,
      label: 'facturas emitidas/hist.',
      icon: FilePlus2,
    },
    {
      href: '/facturas',
      title: 'Historial Facturas',
      count: counts.factura_eventos,
      label: 'eventos DTE',
      icon: FileText,
    },
    {
      href: '/productos',
      title: 'Productos',
      count: counts.productos,
      label: 'productos totales',
      icon: Package,
    },
    {
      href: '/inventario',
      title: 'Inventario',
      count: counts.movimientos_stock,
      label: 'movimientos stock',
      icon: Warehouse,
    },
    {
      href: '/clientes',
      title: 'Clientes',
      count: counts.clientes,
      label: 'clientes maestros',
      icon: Users,
    },
  ]

  return (
    <div className="space-y-6">
      {/* KPIs principales de monitoreo y seguridad */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Salud de Base de Datos</CardDescription>
              <CardTitle className="flex items-center gap-2 pt-1">
                <Badge variant={overview.dbConnected ? 'success' : 'destructive'}>
                  {overview.dbConnected ? 'Operativa' : 'Sin conexión'}
                </Badge>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  {overview.dbLatencyMs} ms
                </span>
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--status-success-soft)] text-[var(--status-success-text)]">
              <Database className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            PostgreSQL local · {counts.secuencias} secuencias activas
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Sesiones en vivo / 24h</CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums">
                {securitySummary.activeSessions}{' '}
                <span className="text-sm font-normal text-[var(--text-muted)]">
                  activas · {securitySummary.inactiveSessions24h} inactivas
                </span>
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent>
            <button
              type="button"
              onClick={() => onNavigateTab('sesiones')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              <span>Ver sesiones e IPs</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Usuarios y Roles</CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums">
                {usersSummary.activos}{' '}
                <span className="text-sm font-normal text-[var(--text-muted)]">
                  / {usersSummary.total} totales
                </span>
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              {usersSummary.admins} Admin · {usersSummary.vendedores} Vendedor
            </span>
            {usersSummary.bloqueados > 0 && (
              <Badge variant="destructive">{usersSummary.bloqueados} bloq.</Badge>
            )}
          </CardContent>
        </Card>

        <Card
          className={
            securitySummary.failedLogins24h > 0 ||
            securitySummary.blockedEvents24h > 0
              ? 'border-[var(--accent-coral-border)]'
              : ''
          }
        >
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Seguridad (últimas 24h)</CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums">
                {securitySummary.failedLogins24h}{' '}
                <span className="text-sm font-normal text-[var(--text-muted)]">
                  fallos · {securitySummary.uniqueIps24h} IPs
                </span>
              </CardTitle>
            </div>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                securitySummary.failedLogins24h > 0
                  ? 'bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                  : 'bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {securitySummary.failedLogins24h > 0 ? (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Globe className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-secondary)]">
            {securitySummary.blockedEvents24h} bloqueos por fuerza bruta
          </CardContent>
        </Card>
      </div>

      {/* Control integral de secciones de la plataforma */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">
              Control de Secciones de la Plataforma
            </CardTitle>
            <CardDescription>
              Acceso directo y volumen operativo en tiempo real de todos los módulos.
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('tablas')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <span>Ir a Gestión de Tablas</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {platformModules.map((mod) => {
              const Icon = mod.icon
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="group flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 transition-all hover:border-[var(--accent-primary-border)] hover:bg-[var(--bg-surface-elevated)] hover:no-underline"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {mod.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {mod.count} {mod.label}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                </Link>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Actividad reciente de seguridad e IPs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldAlert
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Últimos eventos de acceso e IPs</span>
            </CardTitle>
            <CardDescription>
              Trazabilidad reciente de inicios de sesión, cierres y bloqueos.
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('sesiones')}
            className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            Ver auditoría completa →
          </button>
        </CardHeader>
        <CardContent>
          {recentAccessLogs.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-4 text-center">
              Aún no hay eventos de acceso registrados.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {recentAccessLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Badge variant={accessBadgeVariant(log.tipo)}>
                      {log.tipo}
                    </Badge>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {log.usernameIntentado}
                    </span>
                    {log.detalle && (
                      <span className="text-[var(--text-muted)] truncate max-w-xs">
                        · {log.detalle}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[var(--text-secondary)]">
                    <span className="font-mono rounded bg-[var(--bg-surface-subtle)] px-2 py-0.5 border border-[var(--border-subtle)]">
                      {log.ipAddress ?? '—'}
                    </span>
                    <span className="tabular-nums text-[var(--text-muted)]">
                      {formatDateTimeCL(log.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
