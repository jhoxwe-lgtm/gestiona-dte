import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  Activity,
  ArrowLeft,
  Building2,
  FileText,
  UserSquare2,
} from 'lucide-react'
import { requirePageSession } from '@/lib/auth'
import { formatClp } from '@/lib/money'
import { formatRutDisplay } from '@/lib/rut'
import { SequenceService } from '@/lib/sequence.service'
import { BillingService } from '@/modules/facturacion/application/billing.service'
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
import { PdfActions } from './pdf-actions'
import { ReconcileButton } from './reconcile-button'

export const dynamic = 'force-dynamic'

interface FacturaDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function FacturaDetailPage({
  params,
}: FacturaDetailPageProps) {
  await requirePageSession()
  const { id } = await params
  const factura = await BillingService.getInvoiceById(id)

  if (!factura) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/facturas"
            className="inline-flex items-center gap-1.5 text-xs font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Volver a Facturas</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5 pt-1">
            <FileText
              className="h-5 w-5 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span className="font-mono">
              {SequenceService.formatFolioSimulado(factura.folioSimulado)}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            {factura.tipoDocumento} · Proveedor: {factura.proveedor} · ID
            operación:{' '}
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {factura.id}
            </span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-2.5">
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
            <PdfActions
              facturaId={factura.id}
              hasPdf={Boolean(factura.pdfPath)}
            />
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Building2
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Emisor (fotografía)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p className="font-semibold text-[var(--text-primary)]">
              {factura.emisorRazonSocial}
            </p>
            <p className="font-mono text-xs text-[var(--accent-primary)]">
              {formatRutDisplay(factura.emisorRut)}
            </p>
            <p className="text-[var(--text-secondary)]">{factura.emisorGiro}</p>
            <p className="text-[var(--text-secondary)]">
              {factura.emisorDireccion}, {factura.emisorComuna}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {factura.emisorCorreo}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <UserSquare2
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Receptor (fotografía)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p className="font-semibold text-[var(--text-primary)]">
              {factura.razonSocial}
            </p>
            <p className="font-mono text-xs text-[var(--accent-primary)]">
              {formatRutDisplay(factura.rutReceptor)}
            </p>
            <p className="text-[var(--text-secondary)]">{factura.giro}</p>
            <p className="text-[var(--text-secondary)]">
              {factura.direccion}, {factura.comuna}
            </p>
            {factura.correo && (
              <p className="text-xs text-[var(--text-muted)]">
                {factura.correo}
              </p>
            )}
            {factura.telefono && (
              <p className="text-xs text-[var(--text-muted)]">
                {factura.telefono}
              </p>
            )}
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
              <span>{formatClp(factura.neto)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>IVA</span>
              <span>{formatClp(factura.iva)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Exento</span>
              <span>{formatClp(factura.exento)}</span>
            </div>
            <div className="flex justify-between font-bold text-base border-t border-[var(--border-subtle)] pt-2">
              <span>Total</span>
              <span className="text-[var(--accent-primary)]">
                {formatClp(factura.total)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span>Eventos de facturación</span>
          </CardTitle>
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
                  <TableCell className="text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                    {new Date(ev.createdAt).toLocaleString('es-CL', {
                      timeZone: 'America/Santiago',
                    })}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-[var(--accent-primary)]">
                    {ev.tipo}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-secondary)]">
                    {ev.estadoAnterior ?? '—'} → {ev.estadoNuevo ?? '—'}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-secondary)]">
                    {ev.mensaje ?? '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
