import Link from 'next/link'
import { ArrowRight, FilePlus2, FileText } from 'lucide-react'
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

export const dynamic = 'force-dynamic'

function estadoVariant(estado: string) {
  if (estado === 'EMITIDA') return 'success' as const
  if (estado === 'RECHAZADA') return 'destructive' as const
  return 'warning' as const
}

export default async function FacturasPage() {
  await requirePageSession()
  const invoices = await BillingService.listInvoices(50)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Facturas</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Historial auditable de facturas simuladas emitidas, pendientes y rechazadas.
          </p>
        </div>
        <Link
          href="/facturacion"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-medium text-white [box-shadow:var(--accent-primary-glow)] hover:bg-[var(--accent-primary-hover)] hover:text-white transition-all self-start"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          <span>+ Emitir factura</span>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span>Documentos registrados</span>
          </CardTitle>
          <CardDescription>
            Las facturas emitidas son inmutables y permiten generar, previsualizar y descargar su PDF simulado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] py-12 text-center">
              <FileText
                className="h-8 w-8 text-[var(--text-muted)] mb-2"
                aria-hidden="true"
              />
              <p className="text-sm text-[var(--text-secondary)]">
                Aún no hay facturas registradas.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Folio</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Receptor</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-mono font-semibold text-[var(--accent-primary)]">
                      {SequenceService.formatFolioSimulado(f.folioSimulado)}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {f.tipoDocumento}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{f.razonSocial}</div>
                      <div className="text-xs font-mono text-[var(--text-muted)]">
                        {formatRutDisplay(f.rutReceptor)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={estadoVariant(f.estado)}>{f.estado}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {formatClp(f.total)}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                      {new Date(
                        f.fechaEmisionEfectiva ?? f.fechaSolicitud
                      ).toLocaleString('es-CL', {
                        timeZone: 'America/Santiago',
                      })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/facturas/${f.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium"
                      >
                        <span>Ver detalle</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
