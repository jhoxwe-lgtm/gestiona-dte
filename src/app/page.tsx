import Link from 'next/link'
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Panel general</h1>
        <p className="text-sm text-slate-500">
          Estado del sistema y acceso rápido a todos los módulos del MVP.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>PostgreSQL 18</CardDescription>
            <CardTitle className="flex items-center gap-2">
              {dbConnected ? (
                <Badge variant="success">Conectado</Badge>
              ) : (
                <Badge variant="destructive">Sin conexión</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Puerto local 127.0.0.1:5433
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Productos activos</CardDescription>
            <CardTitle className="text-2xl">{activeProductsCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link href="/productos" className="text-xs font-medium">
              Administrar catálogo →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Alertas de stock bajo</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              {lowStockCount}
              {lowStockCount > 0 && <Badge variant="warning">Atención</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/productos?stockBajo=1"
              className="text-xs font-medium"
            >
              Ver productos con stock bajo →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Ventas confirmadas</CardDescription>
            <CardTitle className="text-2xl">{salesCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link href="/ventas" className="text-xs font-medium">
              Ir a ventas →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Facturas emitidas</CardDescription>
            <CardTitle className="text-2xl">{invoicesCount}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link href="/facturas" className="text-xs font-medium">
              Ver historial de facturas →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Clientes activos / Movimientos</CardDescription>
            <CardTitle className="text-2xl">
              {customersCount} / {movementsCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex gap-4">
            <Link href="/clientes" className="text-xs font-medium">
              Clientes →
            </Link>
            <Link href="/inventario" className="text-xs font-medium">
              Inventario →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
