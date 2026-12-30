'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Terminal,
  User,
} from 'lucide-react'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { loginAction, type LoginActionState } from './actions'

const REMEMBER_USERNAME_KEY = 'gdte-remembered-username'

interface LoginFormProps {
  nextPath: string
  reason?: string
}

const initialState: LoginActionState = {}

export function LoginForm({ nextPath, reason }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(loginAction, initialState)
  const usernameRef = useRef<HTMLInputElement>(null)
  const rememberRef = useRef<HTMLInputElement>(null)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    try {
      const savedUsername = localStorage.getItem(REMEMBER_USERNAME_KEY)
      if (state.username !== undefined) {
        if (usernameRef.current) usernameRef.current.value = state.username
        if (rememberRef.current) {
          rememberRef.current.checked = Boolean(state.rememberMe)
        }
        return
      }
      if (savedUsername) {
        if (usernameRef.current && !usernameRef.current.value) {
          usernameRef.current.value = savedUsername
        }
        if (rememberRef.current) rememberRef.current.checked = true
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [state])

  function handleSubmit() {
    try {
      const trimmed = usernameRef.current?.value.trim() ?? ''
      const remember = Boolean(rememberRef.current?.checked)
      if (remember && trimmed) {
        localStorage.setItem(REMEMBER_USERNAME_KEY, trimmed)
      } else {
        localStorage.removeItem(REMEMBER_USERNAME_KEY)
      }
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center px-4 py-12">
      {/* Selector de tema oscuro / claro */}
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      {/* Grilla táctica futurista alineada al tema */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60 bg-[linear-gradient(to_right,var(--border-subtle)_1px,transparent_1px),linear-gradient(to_bottom,var(--border-subtle)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_75%_75%_at_50%_50%,#000_55%,transparent_100%)]"
      />

      {/* Halos neón naranja y coral del sistema */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-[var(--accent-primary-soft)] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-[var(--accent-coral-soft)] blur-[130px]"
      />

      <div className="relative z-10 w-full max-w-md animate-scale-in">
        {/* Esquinas HUD */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -left-1.5 h-5 w-5 border-t-2 border-l-2 border-[var(--accent-primary)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -right-1.5 h-5 w-5 border-t-2 border-r-2 border-[var(--accent-coral)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-5 w-5 border-b-2 border-l-2 border-[var(--accent-coral)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-5 w-5 border-b-2 border-r-2 border-[var(--accent-primary)]"
        />

        <div className="relative overflow-hidden rounded-2xl border border-[var(--accent-primary-border)] bg-[var(--bg-surface)]/92 p-7 sm:p-8 [box-shadow:var(--shadow-dialog)] backdrop-blur-xl">
          {/* Línea de escaneo luminoso */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-primary)] to-transparent cyber-scanline"
          />

          {/* Encabezado terminal */}
          <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-widest text-[var(--accent-primary)]">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>SYS.AUTH // GESTIONA-DTE</span>
              </span>
              <span className="rounded-full border border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] px-2.5 py-0.5 text-[10px] text-[var(--accent-coral)]">
                TLS-READY · 10M IDLE
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Acceso al sistema
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Ingresa tus credenciales para operar el terminal tributario.
              </p>
            </div>
          </div>

          {/* Avisos de estado de sesión */}
          {reason === 'inactivity' && !state.error && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-soft)] px-3.5 py-2.5 text-xs text-[var(--status-warning-text)]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Tu sesión se cerró automáticamente tras 10 minutos de inactividad.
              </span>
            </div>
          )}

          {reason === 'logout' && !state.error && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
            >
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Sesión cerrada correctamente.</span>
            </div>
          )}

          {state.error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] px-3.5 py-2.5 text-xs text-[var(--accent-coral)]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{state.error}</span>
            </div>
          )}

          <form
            action={formAction}
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <input type="hidden" name="next" value={nextPath} />

            {/* Usuario */}
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Usuario
              </label>
              <div className="relative">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent-primary)]"
                />
                <input
                  ref={usernameRef}
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  placeholder="admin"
                  className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--accent-primary-soft)]"
                />
              </div>
              {state.fieldErrors?.username?.[0] && (
                <p className="text-xs text-[var(--accent-coral)]">
                  {state.fieldErrors.username[0]}
                </p>
              )}
            </div>

            {/* Contraseña */}
            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--accent-coral)]"
                />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••••••"
                  className="h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] pl-10 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--accent-primary-soft)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? 'Ocultar contraseña'
                      : 'Mostrar contraseña'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {state.fieldErrors?.password?.[0] && (
                <p className="text-xs text-[var(--accent-coral)]">
                  {state.fieldErrors.password[0]}
                </p>
              )}
            </div>

            {/* Remember me */}
            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  ref={rememberRef}
                  id="login-remember"
                  name="rememberMe"
                  type="checkbox"
                  className="h-4 w-4 rounded border-[var(--border-strong)] bg-[var(--bg-input)] cursor-pointer"
                />
                <span>Remember me (recordar usuario)</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--text-on-accent)] [box-shadow:var(--accent-primary-glow)] transition-all hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{pending ? 'Verificando acceso...' : 'Iniciar sesión'}</span>
            </button>
          </form>

          {/* Pie de seguridad */}
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-[11px] font-mono text-[var(--text-muted)] flex items-center justify-between gap-2">
            <span>SESSION: COOKIE HTTPONLY</span>
            <span>TIMEOUT: 10M INACTIVIDAD</span>
          </div>
        </div>
      </div>
    </div>
  )
}
