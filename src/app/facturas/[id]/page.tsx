import Link from 'next/link'
import { notFound } from 'next/navigation'
import { formatClp } from '@/lib/money'
import { formatRutDisplay } from '@/lib/rut'
import { SequenceService } from '@/lib/sequence.service'
import { BillingService } from '@/modules/facturacion/application/billing.service'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { PdfActions } from './pdf-actions'
import { ReconcileButton } from './reconcile-button'

export const dynamic = 'force-dynamic'

interface FacturaDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function FacturaDetailPage({
  params,
}: FacturaDetailPageProps) {
  const { id } = await params
  const factura = await BillingService.getInvoiceById(id)

  if (!factura) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/facturas" className="text-xs font-medium">
            ← Volver a Facturas
          </Link>
          <h1 className="text-2xl font-bold tracking-tight mt-1">
            {SequenceService.formatFolioSimulado(factura.folioSimulado)}
          </h1>
          <p className="text-sm text-slate-500">
            {factura.tipoDocumento} · Proveedor: {factura.proveedor} · ID operación:{' '}
            <span className="font-mono text-xs">{factura.id}</span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <Badge
            variant={
              factura.estado === 'EMITIDA'
                ? 'success'
                : factura.estado === 'RECHAZADA'
                  ? 'destructive'
                  : 'warning'
            }
          >
            {factura.estado}
          </Badge>
          {factura.estado === 'PENDIENTE' && (
            <ReconcileButton facturaId={factura.id} />
          )}
          {factura.estado === 'EMITIDA' && (
            <PdfActions facturaId={factura.id} hasPdf={Boolean(factura.pdfPath)} />
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Emisor (fotografía)</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p className="font-medium">{factura.emisorRazonSocial}</p>
            <p className="font-mono text-xs">{formatRutDisplay(factura.emisorRut)}</p>
            <p>{factura.emisorGiro}</p>
            <p>
              {factura.emisorDireccion}, {factura.emisorComuna}
            </p>
            <p className="text-slate-500">{factura.emisorCorreo}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Receptor (fotografía)</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p className="font-medium">{factura.razonSocial}</p>
            <p className="font-mono text-xs">{formatRutDisplay(factura.rutReceptor)}</p>
            <p>{factura.giro}</p>
            <p>
              {factura.direccion}, {factura.comuna}
            </p>
            {factura.correo && <p className="text-slate-500">{factura.correo}</p>}
            {factura.telefono && <p className="text-slate-500">{factura.telefono}</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Líneas del documento</CardTitle>
          <CardDescription>
            Copiadas desde la venta de origen sin recalcular IVA.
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
                <TableHead>Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {factura.detalles.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-mono text-xs">{d.sku ?? '—'}</TableCell>
                  <TableCell className="font-medium">{d.nombreProducto}</TableCell>
                  <TableCell>{d.cantidad}</TableCell>
                  <TableCell>{formatClp(d.precioUnitario)}</TableCell>
                  <TableCell>{d.tipoIva}</TableCell>
                  <TableCell className="font-semibold">{formatClp(d.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="mt-4 border-t border-slate-200 pt-4 max-w-xs ml-auto space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Neto</span>
              <span>{formatClp(factura.neto)}</span>
            </div>
            <div className="flex justify-between">
              <span>IVA</span>
              <span>{formatClp(factura.iva)}</span>
            </div>
            <div className="flex justify-between">
              <span>Exento</span>
              <span>{formatClp(factura.exento)}</span>
            </div>
            <div className="flex justify-between font-bold text-base border-t border-slate-100 pt-1">
              <span>Total</span>
              <span>{formatClp(factura.total)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Eventos de facturación</CardTitle>
          <CardDescription>Registro histórico append-only.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Evento</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Mensaje</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {factura.eventos.map((ev) => (
                <TableRow key={ev.id}>
                  <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                    {new Date(ev.createdAt).toLocaleString('es-CL', {
                      timeZone: 'America/Santiago',
                    })}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{ev.tipo}</TableCell>
                  <TableCell className="text-xs">
                    {ev.estadoAnterior ?? '—'} → {ev.estadoNuevo ?? '—'}
                  </TableCell>
                  <TableCell className="text-xs">{ev.mensaje ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
