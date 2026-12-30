import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  Database,
  FilePlus2,
  FileText,
  Package,
  ShoppingCart,
  Users,
  Warehouse,
} from 'lucide-react'
import { requirePageSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { isLowStock } from '@/modules/productos/domain/product.rules'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  await requirePageSession()
  let dbConnected = false
  let activeProductsCount = 0
  let lowStockCount = 0
  let movementsCount = 0
  let salesCount = 0
  let invoicesCount = 0
  let customersCount = 0

  try {
    const [products, movs, sales, invoices, customers] = await Promise.all([
      prisma.producto.findMany({
        where: { activo: true },
        select: { stockActual: true, stockMinimo: true },
      }),
      prisma.movimientoStock.count(),
      prisma.venta.count(),
      prisma.factura.count({ where: { estado: 'EMITIDA' } }),
      prisma.cliente.count({ where: { activo: true } }),
    ])
    dbConnected = true
    activeProductsCount = products.length
    lowStockCount = products.filter((p) =>
      isLowStock(p.stockActual, p.stockMinimo)
    ).length
    movementsCount = movs
    salesCount = sales
    invoicesCount = invoices
    customersCount = customers
  } catch {
    dbConnected = false
  }

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Panel general
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Estado operativo en tiempo real, métricas de inventario y facturación simulada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/ventas"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-all"
          >
            <ShoppingCart className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Nueva venta</span>
          </Link>
          <Link
            href="/facturacion"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-xs font-medium text-white [box-shadow:var(--accent-primary-glow)] hover:bg-[var(--accent-primary-hover)] hover:text-white transition-all"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Emitir factura</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="hover:border-[var(--border-strong)]">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
            <div className="space-y-1">
              <CardDescription>Motor PostgreSQL 18</CardDescription>
              <CardTitle className="pt-1">
                {dbConnected ? (
                  <Badge variant="success">Conectado</Badge>
                ) : (
                  <Badge variant="destructive">Sin conexión</Badge>
                )}
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
              <Database className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="text-xs font-mono text-[var(--text-muted)]">
            PostgreSQL · Modo simulación (mock)
          </CardContent>
        </Card>

        <Card className="hover:border-[var(--border-strong)]">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Productos activos</CardDescription>
              <CardTitle className="text-3xl font-bold tabular-nums">
                {activeProductsCount}
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
              <Package className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent>
            <Link
              href="/productos"
              className="inline-flex items-center gap-1 text-xs font-medium"
            >
              <span>Administrar catálogo</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card
          className={
            lowStockCount > 0
              ? 'border-[var(--accent-coral-border)]'
              : 'hover:border-[var(--border-strong)]'
          }
        >
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Alertas de stock bajo</CardDescription>
              <CardTitle className="text-3xl font-bold tabular-nums flex items-center gap-2.5">
                <span>{lowStockCount}</span>
                {lowStockCount > 0 && (
                  <Badge variant="destructive">Atención</Badge>
                )}
              </CardTitle>
            </div>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                lowStockCount > 0
                  ? 'bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent>
            <Link
              href="/productos?stockBajo=1"
              className="inline-flex items-center gap-1 text-xs font-medium"
            >
              <span>Ver productos con stock bajo</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:border-[var(--border-strong)]">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Ventas confirmadas</CardDescription>
              <CardTitle className="text-3xl font-bold tabular-nums">
                {salesCount}
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent>
            <Link
              href="/ventas"
              className="inline-flex items-center gap-1 text-xs font-medium"
            >
              <span>Ir a zona de ventas</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:border-[var(--border-strong)]">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Facturas emitidas</CardDescription>
              <CardTitle className="text-3xl font-bold tabular-nums">
                {invoicesCount}
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--status-success-soft)] text-[var(--status-success-text)]">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent>
            <Link
              href="/facturas"
              className="inline-flex items-center gap-1 text-xs font-medium"
            >
              <span>Ver historial y PDFs</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:border-[var(--border-strong)]">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
            <div className="space-y-1">
              <CardDescription>Clientes activos / Movimientos</CardDescription>
              <CardTitle className="text-3xl font-bold tabular-nums">
                {customersCount}{' '}
                <span className="text-lg font-normal text-[var(--text-muted)]">
                  / {movementsCount}
                </span>
              </CardTitle>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <Link
              href="/clientes"
              className="inline-flex items-center gap-1 text-xs font-medium"
            >
              <Users className="h-3 w-3" aria-hidden="true" />
              <span>Clientes</span>
            </Link>
            <Link
              href="/inventario"
              className="inline-flex items-center gap-1 text-xs font-medium"
            >
              <Warehouse className="h-3 w-3" aria-hidden="true" />
              <span>Inventario</span>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
