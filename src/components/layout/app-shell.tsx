'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  FilePlus2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  Users,
  Warehouse,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { logoutAction } from '@/app/login/actions'
import { InactivityGuard } from '@/components/auth/inactivity-guard'
import { ThemeToggle } from './theme-toggle'

interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

const operationNav: NavItem[] = [
  { href: '/', label: 'Inicio', icon: LayoutDashboard },
  { href: '/ventas', label: 'Ventas', icon: ShoppingCart },
  { href: '/facturacion', label: 'Facturación', icon: FilePlus2 },
  { href: '/facturas', label: 'Facturas', icon: FileText },
]

const catalogNav: NavItem[] = [
  { href: '/productos', label: 'Productos', icon: Package },
  { href: '/inventario', label: 'Inventario', icon: Warehouse },
  { href: '/clientes', label: 'Clientes', icon: Users },
]

const adminNav: NavItem[] = [
  { href: '/admin', label: 'Panel Admin', icon: ShieldCheck },
]

const allNavItems = [...operationNav, ...catalogNav, ...adminNav]

interface AppShellUser {
  id: string
  username: string
  nombre: string
  rol: 'ADMIN' | 'VENDEDOR'
}

export function AppShell({
  children,
  user,
}: {
  children: React.ReactNode
  user: AppShellUser | null
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (pathname === '/login') {
    return <>{children}</>
  }

  function isActive(href: string) {
    if (href === '/') return pathname === '/'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const currentSection =
    allNavItems.find((i) => isActive(i.href))?.label ?? 'Panel'

  function renderNavGroup(title: string, items: NavItem[]) {
    return (
      <div className="space-y-1">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {title}
        </p>
        {items.map((item) => {
          const active = isActive(item.href)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150 hover:no-underline ${
                active
                  ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[var(--accent-primary)]"
                />
              )}
              <Icon
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                }`}
              />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    )
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 text-[var(--text-primary)] hover:text-[var(--text-primary)] hover:no-underline"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white [box-shadow:var(--accent-primary-glow)]">
              <Zap className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-base font-bold tracking-tight leading-none">
                GestionaDTE
              </span>
              <span className="mt-1 block text-[11px] font-medium text-[var(--text-muted)]">
                MVP Local — Simulación
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú lateral"
            className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Navegación principal"
          className="space-y-6 px-3 py-5"
        >
          {renderNavGroup('Operación', operationNav)}
          {renderNavGroup('Catálogo y maestros', catalogNav)}
          {user?.rol === 'ADMIN' && renderNavGroup('Administración', adminNav)}
        </nav>
      </div>

      <div className="border-t border-[var(--border-subtle)] p-4 pb-14">
        <div className="rounded-lg border border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] p-3 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-coral)]">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Simulación tributaria</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            Solo localhost (127.0.0.1) · Sin conexión SII ni validez legal.
          </p>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {user && <InactivityGuard />}
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs animate-backdrop-in"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Abrir menú de navegación"
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline text-[var(--text-muted)]">
                  GestionaDTE
                </span>
                <span
                  className="hidden sm:inline text-[var(--border-strong)]"
                  aria-hidden="true"
                >
                  /
                </span>
                <span className="font-semibold text-[var(--text-primary)] truncate">
                  {currentSection}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {user && (
                <div className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">
                  <UserCheck
                    className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[var(--text-primary)]">
                    {user.username}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      user.rol === 'ADMIN'
                        ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                        : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {user.rol}
                  </span>
                </div>
              )}
              <ThemeToggle />
              {user && (
                <form action={logoutAction}>
                  <button
                    type="submit"
                    aria-label="Cerrar sesión"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-coral-border)] hover:text-[var(--accent-coral)] transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Cerrar sesión</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] bg-[var(--status-warning-soft)] px-4 md:px-6 py-1.5">
            <div className="mx-auto flex max-w-7xl items-center gap-2 text-[11px] text-[var(--status-warning-text)]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                <strong>Entorno de simulación:</strong> sin integración SII ni
                validez tributaria. Ejecución local con sesión protegida.
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 md:px-6 md:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
