import Link from 'next/link'
import { notFound } from 'next/navigation'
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
  const { id } = await params
  const sale = await SalesService.getSaleById(id)

  if (!sale) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link href="/ventas" className="text-xs font-medium">
            ← Volver a Ventas
          </Link>
          <h1 className="text-2xl font-bold tracking-tight mt-1">
            Venta {sale.numeroInterno}
          </h1>
          <p className="text-sm text-slate-500">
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
                  <TableCell className="font-mono text-xs">
                    {d.sku ?? '—'}
                  </TableCell>
                  <TableCell className="font-medium">
                    {d.nombreProducto}
                  </TableCell>
                  <TableCell>{d.cantidad}</TableCell>
                  <TableCell>{formatClp(d.precioUnitario)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        d.tipoIva === 'AFECTO' ? 'secondary' : 'default'
                      }
                    >
                      {d.tipoIva}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatClp(d.neto)}</TableCell>
                  <TableCell>{formatClp(d.iva)}</TableCell>
                  <TableCell>{formatClp(d.exento)}</TableCell>
                  <TableCell className="font-semibold">
                    {formatClp(d.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="mt-4 border-t border-slate-200 pt-4 max-w-xs ml-auto space-y-1 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Neto</span>
              <span>{formatClp(sale.neto)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>IVA</span>
              <span>{formatClp(sale.iva)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Exento</span>
              <span>{formatClp(sale.exento)}</span>
            </div>
            <div className="flex justify-between font-bold text-base pt-1 border-t border-slate-100">
              <span>Total</span>
              <span>{formatClp(sale.total)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
