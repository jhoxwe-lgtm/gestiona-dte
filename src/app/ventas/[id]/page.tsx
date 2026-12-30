import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Receipt } from 'lucide-react'
import { requirePageSession } from '@/lib/auth'
import { formatClp } from '@/lib/money'
import { SalesService } from '@/modules/ventas/application/sales.service'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export const dynamic = 'force-dynamic'

interface SaleDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function SaleDetailPage({ params }: SaleDetailPageProps) {
  await requirePageSession()
  const { id } = await params
  const sale = await SalesService.getSaleById(id)

  if (!sale) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/ventas"
            className="inline-flex items-center gap-1.5 text-xs font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Volver a Ventas</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5 pt-1">
            <Receipt
              className="h-5 w-5 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span>Venta {sale.numeroInterno}</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {new Date(sale.fecha).toLocaleString('es-CL', {
              timeZone: 'America/Santiago',
            })}{' '}
            · Origen: {sale.origen}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={sale.estado === 'FACTURADA' ? 'success' : 'secondary'}
          >
            {sale.estado}
          </Badge>
          {sale.facturaId ? (
            <Badge variant="success">Facturada</Badge>
          ) : (
            <Badge variant="warning">Sin facturar</Badge>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detalle de líneas (fotografía histórica)</CardTitle>
          <CardDescription>
            Los precios y nombres mostrados corresponden al momento exacto de la venta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead>Cant.</TableHead>
                <TableHead>P. Unit.</TableHead>
                <TableHead>IVA</TableHead>
                <TableHead>Neto</TableHead>
                <TableHead>IVA $</TableHead>
                <TableHead>Exento</TableHead>
                <TableHead>Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sale.detalles.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-mono text-xs text-[var(--text-muted)]">
                    {d.sku ?? '—'}
                  </TableCell>
                  <TableCell className="font-medium">
                    {d.nombreProducto}
                  </TableCell>
                  <TableCell className="tabular-nums">{d.cantidad}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatClp(d.precioUnitario)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={d.tipoIva === 'AFECTO' ? 'secondary' : 'neon'}
                    >
                      {d.tipoIva}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums text-[var(--text-secondary)]">
                    {formatClp(d.neto)}
                  </TableCell>
                  <TableCell className="tabular-nums text-[var(--text-secondary)]">
                    {formatClp(d.iva)}
                  </TableCell>
                  <TableCell className="tabular-nums text-[var(--text-secondary)]">
                    {formatClp(d.exento)}
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">
                    {formatClp(d.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 max-w-xs ml-auto space-y-1.5 text-sm tabular-nums">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Neto</span>
              <span>{formatClp(sale.neto)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>IVA</span>
              <span>{formatClp(sale.iva)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Exento</span>
              <span>{formatClp(sale.exento)}</span>
            </div>
            <div className="flex justify-between font-bold text-base pt-2 border-t border-[var(--border-subtle)]">
              <span>Total</span>
              <span className="text-[var(--accent-primary)]">
                {formatClp(sale.total)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
