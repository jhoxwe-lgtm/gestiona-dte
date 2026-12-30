'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const navItems = [
  { href: '/', label: 'Inicio' },
  { href: '/ventas', label: 'Ventas' },
  { href: '/facturacion', label: 'Facturación' },
  { href: '/facturas', label: 'Facturas' },
  { href: '/clientes', label: 'Clientes' },
  { href: '/productos', label: 'Productos' },
  { href: '/inventario', label: 'Inventario' },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      <aside className="w-full md:w-60 border-b md:border-b-0 md:border-r border-slate-200 bg-white flex flex-col justify-between">
        <div>
          <div className="p-4 border-b border-slate-200">
            <Link
              href="/"
              className="text-lg font-bold tracking-tight text-slate-900 hover:no-underline"
            >
              GestionaDTE
            </Link>
            <p className="text-xs text-slate-500 mt-0.5">MVP Local — Simulación</p>
          </div>
          <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap hover:no-underline transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="hidden md:block p-4 border-t border-slate-200 text-xs text-slate-500">
          <p className="font-medium text-amber-700">Simulación tributaria</p>
          <p>Solo localhost · Sin validez legal</p>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between">
          <span>
            <strong>Entorno de simulación:</strong> sin integración SII ni validez tributaria. Ejecución local sin autenticación.
          </span>
        </div>
        <main className="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
