'use client'

import { useRouter } from 'next/navigation'
import {
  Activity,
  Database,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import type { AdminTableKey } from '@/modules/admin/schemas/admin.schema'
import { Badge } from '@/components/ui/badge'
import type {
  AdminTabKey,
  AdminTablePayload,
  SerializedAccessLog,
  SerializedAdminSession,
  SerializedAdminUser,
  SerializedMonitoringOverview,
} from './admin-types'
import { MonitoringSection } from './monitoring-section'
import { SessionsSecuritySection } from './sessions-security-section'
import { TablesSection } from './tables-section'
import { UsersSection } from './users-section'

export function AdminDashboard({
  activeTab,
  currentAdminId,
  currentSessionId,
  overview,
  users,
  sessions,
  accessLogs,
  tableData,
}: {
  activeTab: AdminTabKey
  currentAdminId: string
  currentSessionId: string
  overview: SerializedMonitoringOverview
  users: SerializedAdminUser[]
  sessions: SerializedAdminSession[]
  accessLogs: SerializedAccessLog[]
  tableData: AdminTablePayload
}) {
  const router = useRouter()

  function navigateTab(tab: AdminTabKey) {
    const params = new URLSearchParams()
    params.set('tab', tab)
    if (tab === 'tablas' && tableData.activeTable) {
      params.set('tabla', tableData.activeTable)
    }
    router.push(`/admin?${params.toString()}`)
  }

  function selectTable(table: AdminTableKey) {
    const params = new URLSearchParams()
    params.set('tab', 'tablas')
    params.set('tabla', table)
    router.push(`/admin?${params.toString()}`)
  }

  function searchTable(search: string) {
    const params = new URLSearchParams()
    params.set('tab', 'tablas')
    params.set('tabla', tableData.activeTable)
    if (search.trim()) {
      params.set('q', search.trim())
    }
    router.push(`/admin?${params.toString()}`)
  }

  const tabs: Array<{
    key: AdminTabKey
    label: string
    subtitle: string
    badge: string
    icon: typeof Activity
  }> = [
    {
      key: 'monitoreo',
      label: 'Monitoreo General',
      subtitle: 'Salud y métricas',
      badge: `${overview.dbLatencyMs}ms`,
      icon: Activity,
    },
    {
      key: 'usuarios',
      label: 'Usuarios y Roles',
      subtitle: 'Admin / Vendedor',
      badge: `${overview.usersSummary.total}`,
      icon: Users,
    },
    {
      key: 'sesiones',
      label: 'Sesiones y Seguridad',
      subtitle: 'Activas, historial e IPs',
      badge: `${overview.securitySummary.activeSessions} activas`,
      icon: ShieldAlert,
    },
    {
      key: 'tablas',
      label: 'Gestión de Tablas',
      subtitle: 'Maestras y control',
      badge: '8 tablas',
      icon: Database,
    },
  ]

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Cabecera protagonista del panel de administración */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white [box-shadow:var(--accent-primary-glow)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Centro de Administración
            </h1>
            <Badge variant="neon">Solo ADMIN</Badge>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Control centralizado de usuarios, sesiones activas e inactivas, auditoría de IPs y tablas del sistema.
          </p>
        </div>
      </div>

      {/* Sub-navegación protagonista con 4 secciones claras */}
      <div
        role="tablist"
        aria-label="Secciones del panel de administración"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => navigateTab(tab.key)}
              className={`group flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] [box-shadow:var(--accent-primary-glow)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {tab.label}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {tab.subtitle}
                  </p>
                </div>
              </div>
              <Badge variant={active ? 'neon' : 'secondary'}>
                {tab.badge}
              </Badge>
            </button>
          )
        })}
      </div>

      {/* Sección activa */}
      {activeTab === 'monitoreo' && (
        <MonitoringSection
          overview={overview}
          onNavigateTab={navigateTab}
        />
      )}

      {activeTab === 'usuarios' && (
        <UsersSection users={users} currentAdminId={currentAdminId} />
      )}

      {activeTab === 'sesiones' && (
        <SessionsSecuritySection
          sessions={sessions}
          accessLogs={accessLogs}
          currentSessionId={currentSessionId}
        />
      )}

      {activeTab === 'tablas' && (
        <TablesSection
          counts={overview.counts}
          tableData={tableData}
          onSelectTable={selectTable}
          onSearchTable={searchTable}
          onNavigateTab={navigateTab}
        />
      )}
    </div>
  )
}
