'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Ban,
  Globe,
  Monitor,
  Search,
  ShieldAlert,
} from 'lucide-react'
import type { TipoEventoAcceso } from '@/generated/prisma/enums'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { revokeSessionAction } from '../actions'
import {
  formatDateTimeCL,
  summarizeUserAgent,
  type SerializedAccessLog,
  type SerializedAdminSession,
} from './admin-types'

function sessionBadgeVariant(estado: SerializedAdminSession['estado']) {
  switch (estado) {
    case 'ACTIVA':
      return 'success' as const
    case 'CERRADA':
      return 'secondary' as const
    case 'EXPIRADA':
      return 'warning' as const
    case 'REVOCADA':
      return 'destructive' as const
  }
}

function logBadgeVariant(tipo: TipoEventoAcceso) {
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

export function SessionsSecuritySection({
  sessions,
  accessLogs,
  currentSessionId,
}: {
  sessions: SerializedAdminSession[]
  accessLogs: SerializedAccessLog[]
  currentSessionId: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [sessionFilter, setSessionFilter] = useState<
    'TODAS' | 'ACTIVA' | 'INACTIVA'
  >('TODAS')
  const [sessionQuery, setSessionQuery] = useState('')
  const [logTypeFilter, setLogTypeFilter] = useState<'TODOS' | TipoEventoAcceso>(
    'TODOS'
  )
  const [logIpQuery, setLogIpQuery] = useState('')
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const filteredSessions = sessions.filter((s) => {
    if (sessionFilter === 'ACTIVA' && s.estado !== 'ACTIVA') return false
    if (sessionFilter === 'INACTIVA' && s.estado === 'ACTIVA') return false
    const q = sessionQuery.trim().toLowerCase()
    if (!q) return true
    return (
      s.username.toLowerCase().includes(q) ||
      s.nombre.toLowerCase().includes(q) ||
      (s.ipAddress ?? '').toLowerCase().includes(q)
    )
  })

  const filteredLogs = accessLogs.filter((l) => {
    if (logTypeFilter !== 'TODOS' && l.tipo !== logTypeFilter) return false
    const q = logIpQuery.trim().toLowerCase()
    if (!q) return true
    return (
      (l.ipAddress ?? '').toLowerCase().includes(q) ||
      l.usernameIntentado.toLowerCase().includes(q)
    )
  })

  function handleRevoke(sessionId: string) {
    startTransition(async () => {
      const res = await revokeSessionAction(sessionId)
      if (res.ok) {
        setFeedback({ type: 'success', text: res.message ?? 'Sesión revocada.' })
        router.refresh()
      } else {
        setFeedback({
          type: 'error',
          text: res.error ?? 'No se pudo revocar la sesión.',
        })
      }
    })
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[var(--status-success-border)] bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
              : 'border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Sesiones activas e inactivas */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Monitor
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Sesiones Activas e Inactivas</span>
            </CardTitle>
            <CardDescription>
              Control de sesiones en tiempo real con IP de ingreso, navegador y revocación inmediata.
            </CardDescription>
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1">
            {(['TODAS', 'ACTIVA', 'INACTIVA'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSessionFilter(mode)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  sessionFilter === mode
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {mode === 'TODAS'
                  ? 'Todas'
                  : mode === 'ACTIVA'
                    ? 'Activas'
                    : 'No activas'}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={sessionQuery}
              onChange={(e) => setSessionQuery(e.target.value)}
              placeholder="Filtrar sesiones por usuario o dirección IP..."
              className="pl-9"
            />
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario / Rol</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>IP de ingreso</TableHead>
                <TableHead>Dispositivo</TableHead>
                <TableHead>Última actividad</TableHead>
                <TableHead>Expira / Cerrada</TableHead>
                <TableHead className="text-right">Control</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSessions.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-8 text-center text-sm text-[var(--text-muted)]"
                  >
                    No hay sesiones que coincidan con el filtro.
                  </TableCell>
                </TableRow>
              ) : (
                filteredSessions.map((s) => {
                  const isCurrent = s.id === currentSessionId
                  return (
                    <TableRow key={s.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {s.username}
                            {isCurrent && (
                              <span className="ml-2 text-[11px] font-normal text-[var(--accent-primary)]">
                                (actual)
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {s.rol} · {s.nombre}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={sessionBadgeVariant(s.estado)}>
                          {s.estado}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs rounded bg-[var(--bg-surface-subtle)] px-2 py-0.5 border border-[var(--border-subtle)]">
                          <Globe className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                          {s.ipAddress ?? '—'}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {summarizeUserAgent(s.userAgent)}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                        {formatDateTimeCL(s.lastActivityAt)}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                        {s.estado === 'ACTIVA'
                          ? formatDateTimeCL(s.expiresAt)
                          : formatDateTimeCL(s.closedAt ?? s.expiresAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {s.estado === 'ACTIVA' && !isCurrent ? (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => handleRevoke(s.id)}
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Revocar</span>
                          </Button>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">
                            —
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Auditoría de intentos de acceso e IPs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldAlert
              className="h-4 w-4 text-[var(--accent-coral)]"
              aria-hidden="true"
            />
            <span>Auditoría de Accesos e IPs</span>
          </CardTitle>
          <CardDescription>
            Registro histórico de ingresos exitosos, intentos fallidos, bloqueos y revocaciones.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                value={logIpQuery}
                onChange={(e) => setLogIpQuery(e.target.value)}
                placeholder="Buscar por IP o usuario intentado..."
                className="pl-9"
              />
            </div>
            <div className="w-full sm:w-56">
              <Select
                value={logTypeFilter}
                onChange={(e) =>
                  setLogTypeFilter(e.target.value as 'TODOS' | TipoEventoAcceso)
                }
                aria-label="Filtrar por tipo de evento"
              >
                <option value="TODOS">Todos los eventos</option>
                <option value="LOGIN_EXITOSO">LOGIN_EXITOSO</option>
                <option value="LOGIN_FALLIDO">LOGIN_FALLIDO</option>
                <option value="CUENTA_BLOQUEADA">CUENTA_BLOQUEADA</option>
                <option value="LOGOUT">LOGOUT</option>
                <option value="SESION_REVOCADA">SESION_REVOCADA</option>
              </Select>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Evento</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>IP</TableHead>
                <TableHead>Detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-sm text-[var(--text-muted)]"
                  >
                    Sin registros de acceso para mostrar.
                  </TableCell>
                </TableRow>
              ) : (
                filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs tabular-nums text-[var(--text-secondary)]">
                      {formatDateTimeCL(log.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={logBadgeVariant(log.tipo)}>
                        {log.tipo}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium text-xs">
                      {log.usernameIntentado}
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs rounded bg-[var(--bg-surface-subtle)] px-2 py-0.5 border border-[var(--border-subtle)]">
                        {log.ipAddress ?? '—'}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {log.detalle ?? '—'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
