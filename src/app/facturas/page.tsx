import Link from 'next/link'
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

export const dynamic = 'force-dynamic'

function estadoVariant(estado: string) {
  if (estado === 'EMITIDA') return 'success' as const
  if (estado === 'RECHAZADA') return 'destructive' as const
  return 'warning' as const
}

export default async function FacturasPage() {
  const invoices = await BillingService.listInvoices(50)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Facturas</h1>
          <p className="text-sm text-slate-500">
            Historial de facturas simuladas emitidas, pendientes y rechazadas.
          </p>
        </div>
        <Link
          href="/facturacion"
          className="inline-flex h-9 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 hover:no-underline"
        >
          + Emitir factura
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Documentos registrados</CardTitle>
          <CardDescription>
            Las facturas emitidas son inmutables y permiten generar, previsualizar y descargar su PDF simulado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Aún no hay facturas registradas.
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
                    <TableCell className="font-mono font-medium">
                      {SequenceService.formatFolioSimulado(f.folioSimulado)}
                    </TableCell>
                    <TableCell className="text-xs">{f.tipoDocumento}</TableCell>
                    <TableCell>
                      <div className="font-medium">{f.razonSocial}</div>
                      <div className="text-xs font-mono text-slate-500">
                        {formatRutDisplay(f.rutReceptor)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={estadoVariant(f.estado)}>{f.estado}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatClp(f.total)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(f.fechaEmisionEfectiva ?? f.fechaSolicitud).toLocaleString(
                        'es-CL',
                        { timeZone: 'America/Santiago' }
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/facturas/${f.id}`} className="text-xs font-medium">
                        Ver detalle →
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
