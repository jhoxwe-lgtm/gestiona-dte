'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, LogOut, ShieldAlert } from 'lucide-react'
import {
  INACTIVITY_TIMEOUT_MS,
  WARNING_BEFORE_TIMEOUT_MS,
} from '@/modules/auth/domain/session.rules'

const LAST_ACTIVITY_STORAGE_KEY = 'gdte-last-activity-ts'
const LOGOUT_EVENT_STORAGE_KEY = 'gdte-logout-event-ts'
const HEARTBEAT_INTERVAL_MS = 60_000

export function InactivityGuard() {
  const router = useRouter()
  const [warningSecondsLeft, setWarningSecondsLeft] = useState<number | null>(
    null
  )
  const lastActivityRef = useRef<number>(0)
  const lastHeartbeatRef = useRef<number>(0)
  const closingRef = useRef<boolean>(false)

  const forceLogoutForInactivity = useCallback(async () => {
    if (closingRef.current) return
    closingRef.current = true

    try {
      localStorage.setItem(LOGOUT_EVENT_STORAGE_KEY, String(Date.now()))
    } catch {
      // Ignorar si localStorage falla
    }

    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // Si falla red, igual redirigimos al login
    }

    router.replace('/login?reason=inactivity')
    router.refresh()
  }, [router])

  const sendHeartbeat = useCallback(async () => {
    if (closingRef.current) return
    lastHeartbeatRef.current = Date.now()
    try {
      const res = await fetch('/api/auth/heartbeat', { method: 'POST' })
      if (res.status === 401) {
        await forceLogoutForInactivity()
      }
    } catch {
      // No interrumpir por error transitorio de red
    }
  }, [forceLogoutForInactivity])

  const recordActivity = useCallback(() => {
    if (closingRef.current) return
    const now = Date.now()
    if (now - lastActivityRef.current < 1000) return

    lastActivityRef.current = now
    setWarningSecondsLeft(null)

    try {
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now))
    } catch {
      // Ignorar si localStorage falla
    }

    if (now - lastHeartbeatRef.current >= HEARTBEAT_INTERVAL_MS) {
      void sendHeartbeat()
    }
  }, [sendHeartbeat])

  const handleContinueSession = useCallback(async () => {
    const now = Date.now()
    lastActivityRef.current = now
    setWarningSecondsLeft(null)
    try {
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now))
    } catch {
      // Ignorar
    }
    await sendHeartbeat()
  }, [sendHeartbeat])

  useEffect(() => {
    const now = Date.now()
    lastActivityRef.current = now
    lastHeartbeatRef.current = now
    try {
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now))
    } catch {
      // Ignorar
    }

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'pointerdown',
    ]

    const onActivity = () => {
      // Si ya estamos en la ventana de aviso (último minuto), exigir clic explícito en "Continuar sesión"
      if (
        Date.now() - lastActivityRef.current >=
        INACTIVITY_TIMEOUT_MS - WARNING_BEFORE_TIMEOUT_MS
      ) {
        return
      }
      recordActivity()
    }

    for (const eventName of activityEvents) {
      window.addEventListener(eventName, onActivity, { passive: true })
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key === LOGOUT_EVENT_STORAGE_KEY && event.newValue) {
        closingRef.current = true
        router.replace('/login?reason=inactivity')
        router.refresh()
        return
      }

      if (event.key === LAST_ACTIVITY_STORAGE_KEY && event.newValue) {
        const parsed = Number(event.newValue)
        if (Number.isFinite(parsed) && parsed > lastActivityRef.current) {
          lastActivityRef.current = parsed
          setWarningSecondsLeft(null)
        }
      }
    }
    window.addEventListener('storage', onStorage)

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return
      const elapsed = Date.now() - lastActivityRef.current
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        void forceLogoutForInactivity()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        void forceLogoutForInactivity()
        return
      }

      const remainingMs = INACTIVITY_TIMEOUT_MS - elapsed
      if (remainingMs <= WARNING_BEFORE_TIMEOUT_MS) {
        setWarningSecondsLeft(Math.max(1, Math.ceil(remainingMs / 1000)))
      } else {
        setWarningSecondsLeft(null)
      }
    }, 1000)

    return () => {
      for (const eventName of activityEvents) {
        window.removeEventListener(eventName, onActivity)
      }
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.clearInterval(interval)
    }
  }, [forceLogoutForInactivity, recordActivity, router])

  if (warningSecondsLeft === null) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inactivity-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--status-warning-border)] bg-[var(--bg-surface)] p-6 shadow-2xl animate-scale-in">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--status-warning-soft)] text-[var(--status-warning-text)]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2
              id="inactivity-title"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              Sesión próxima a cerrarse por inactividad
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Por seguridad, tu sesión se cerrará automáticamente si no hay actividad.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] py-3 text-sm font-mono text-[var(--text-primary)] tabular-nums">
          <Clock className="h-4 w-4 text-[var(--status-warning-text)]" aria-hidden="true" />
          <span>Cierre automático en {warningSecondsLeft}s</span>
        </div>

        <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={() => void forceLogoutForInactivity()}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cerrar sesión ahora</span>
          </button>
          <button
            type="button"
            onClick={() => void handleContinueSession()}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] cursor-pointer"
          >
            Continuar sesión
          </button>
        </div>
      </div>
    </div>
  )
}
