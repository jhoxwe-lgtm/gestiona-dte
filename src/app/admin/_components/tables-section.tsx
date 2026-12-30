'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Ban,
  Database,
  ExternalLink,
  Pencil,
  Power,
  Search,
} from 'lucide-react'
import type { AdminTableKey } from '@/modules/admin/schemas/admin.schema'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  adminCancelInvoiceAction,
  adminToggleCustomerAction,
  adminToggleProductAction,
  adminUpdateCustomerAction,
  adminUpdateProductAction,
  updateSequenceAction,
} from '../actions'
import {
  formatCLP,
  formatDateTimeCL,
  type AdminTabKey,
  type AdminTablePayload,
  type SerializedClienteRow,
  type SerializedProductoRow,
  type SerializedSecuenciaRow,
  type SerializedTableCounts,
} from './admin-types'

const TABLE_METADATA: Array<{
  key: AdminTableKey
  label: string
  editable: boolean
}> = [
  { key: 'productos', label: 'Productos', editable: true },
  { key: 'clientes', label: 'Clientes', editable: true },
  { key: 'secuencias', label: 'Secuencias', editable: true },
  { key: 'usuarios', label: 'Usuarios', editable: true },
  { key: 'ventas', label: 'Ventas', editable: false },
  { key: 'facturas', label: 'Facturas', editable: false },
  { key: 'movimientos_stock', label: 'Movimientos Stock', editable: false },
  { key: 'factura_eventos', label: 'Eventos DTE', editable: false },
]

export function TablesSection({
  counts,
  tableData,
  onSelectTable,
  onSearchTable,
  onNavigateTab,
}: {
  counts: SerializedTableCounts
  tableData: AdminTablePayload
  onSelectTable: (table: AdminTableKey) => void
  onSearchTable: (search: string) => void
  onNavigateTab: (tab: AdminTabKey) => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [searchInput, setSearchInput] = useState(tableData.search)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // Modal editar producto
  const [editProd, setEditProd] = useState<SerializedProductoRow | null>(null)
  const [prodNombre, setProdNombre] = useState('')
  const [prodSku, setProdSku] = useState('')
  const [prodPrecio, setProdPrecio] = useState('0')
  const [prodIva, setProdIva] = useState<'AFECTO' | 'EXENTO'>('AFECTO')
  const [prodStockMin, setProdStockMin] = useState('0')

  // Modal editar cliente
  const [editCust, setEditCust] = useState<SerializedClienteRow | null>(null)
  const [custRut, setCustRut] = useState('')
  const [custRazon, setCustRazon] = useState('')
  const [custGiro, setCustGiro] = useState('')
  const [custDireccion, setCustDireccion] = useState('')
  const [custComuna, setCustComuna] = useState('')
  const [custCorreo, setCustCorreo] = useState('')
  const [custTelefono, setCustTelefono] = useState('')

  // Modal editar secuencia
  const [editSeq, setEditSeq] = useState<SerializedSecuenciaRow | null>(null)
  const [seqValor, setSeqValor] = useState('0')

  function notify(res: { ok: boolean; error?: string; message?: string }) {
    if (res.ok) {
      setFeedback({ type: 'success', text: res.message ?? 'Actualizado.' })
      router.refresh()
    } else {
      setFeedback({ type: 'error', text: res.error ?? 'Error al guardar.' })
    }
  }

  function openProductModal(p: SerializedProductoRow) {
    setEditProd(p)
    setProdNombre(p.nombre)
    setProdSku(p.sku ?? '')
    setProdPrecio(String(p.precioVenta))
    setProdIva(p.tipoIva)
    setProdStockMin(String(p.stockMinimo))
  }

  function openCustomerModal(c: SerializedClienteRow) {
    setEditCust(c)
    setCustRut(c.rut)
    setCustRazon(c.razonSocial)
    setCustGiro(c.giro)
    setCustDireccion(c.direccion)
    setCustComuna(c.comuna)
    setCustCorreo(c.correo ?? '')
    setCustTelefono(c.telefono ?? '')
  }

  function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault()
    if (!editProd) return
    startTransition(async () => {
      const res = await adminUpdateProductAction({
        id: editProd.id,
        sku: prodSku || undefined,
        nombre: prodNombre,
        descripcion: editProd.descripcion ?? undefined,
        precioVenta: Number(prodPrecio),
        tipoIva: prodIva,
        stockMinimo: Number(prodStockMin),
      })
      notify(res)
      if (res.ok) setEditProd(null)
    })
  }

  function handleSaveCustomer(e: React.FormEvent) {
    e.preventDefault()
    if (!editCust) return
    startTransition(async () => {
      const res = await adminUpdateCustomerAction({
        id: editCust.id,
        rut: custRut,
        razonSocial: custRazon,
        giro: custGiro,
        direccion: custDireccion,
        comuna: custComuna,
        correo: custCorreo || undefined,
        telefono: custTelefono || undefined,
      })
      notify(res)
      if (res.ok) setEditCust(null)
    })
  }

  function handleSaveSequence(e: React.FormEvent) {
    e.preventDefault()
    if (!editSeq) return
    startTransition(async () => {
      const res = await updateSequenceAction({
        clave: editSeq.clave,
        valor: Number(seqValor),
      })
      notify(res)
      if (res.ok) setEditSeq(null)
    })
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[var(--status-success-border)] bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
              : 'border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Selector visual de tablas */}
      <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-4">
        {TABLE_METADATA.map((item) => {
          const active = tableData.activeTable === item.key
          const count = counts[item.key]
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectTable(item.key)}
              className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {item.label}
                </span>
                <span className="text-xs font-mono font-bold tabular-nums text-[var(--accent-primary)]">
                  {count}
                </span>
              </div>
              <span className="text-[10px] text-[var(--text-muted)]">
                {item.editable ? 'Maestra · Editable' : 'Transaccional · Control'}
              </span>
            </button>
          )
        })}
      </div>

      {/* Tabla activa */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Database
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>
                Tabla:{' '}
                {TABLE_METADATA.find((t) => t.key === tableData.activeTable)
                  ?.label ?? tableData.activeTable}
              </span>
            </CardTitle>
            <CardDescription>
              Modificación segura de tablas maestras e inspección/control de tablas transaccionales.
            </CardDescription>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              onSearchTable(searchInput)
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar en tabla..."
                className="pl-9 w-56"
              />
            </div>
            <Button type="submit" size="sm" variant="secondary">
              Filtrar
            </Button>
          </form>
        </CardHeader>

        <CardContent>
          {tableData.activeTable === 'productos' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Precio</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableData.productos ?? []).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">
                      {p.sku ?? '—'}
                    </TableCell>
                    <TableCell className="font-medium">{p.nombre}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatCLP(p.precioVenta)}
                    </TableCell>
                    <TableCell className="tabular-nums text-xs">
                      {p.stockActual} (mín {p.stockMinimo})
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.activo ? 'success' : 'destructive'}>
                        {p.activo ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isPending}
                          onClick={() => openProductModal(p)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              notify(
                                await adminToggleProductAction({
                                  id: p.id,
                                  activo: !p.activo,
                                })
                              )
                            })
                          }
                          title={p.activo ? 'Desactivar' : 'Activar'}
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tableData.activeTable === 'clientes' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>RUT</TableHead>
                  <TableHead>Razón Social</TableHead>
                  <TableHead>Comuna</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableData.clientes ?? []).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.rut}</TableCell>
                    <TableCell className="font-medium">{c.razonSocial}</TableCell>
                    <TableCell className="text-xs">{c.comuna}</TableCell>
                    <TableCell>
                      <Badge variant={c.activo ? 'success' : 'destructive'}>
                        {c.activo ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isPending}
                          onClick={() => openCustomerModal(c)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              notify(
                                await adminToggleCustomerAction({
                                  id: c.id,
                                  activo: !c.activo,
                                })
                              )
                            })
                          }
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tableData.activeTable === 'secuencias' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Clave</TableHead>
                  <TableHead>Valor actual</TableHead>
                  <TableHead>Actualizado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableData.secuencias ?? []).map((s) => (
                  <TableRow key={s.clave}>
                    <TableCell className="font-mono font-semibold text-xs">
                      {s.clave}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums">
                      {s.valor}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {formatDateTimeCL(s.updatedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setEditSeq(s)
                          setSeqValor(s.valor)
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ajustar</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tableData.activeTable === 'usuarios' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-xs">
                <span>
                  Para crear cuentas, cambiar roles o resetear contraseñas usa la pestaña{' '}
                  <strong>Usuarios y Roles</strong>.
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigateTab('usuarios')}
                >
                  Ir a Usuarios
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuario</TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Rol</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(tableData.usuarios ?? []).map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-semibold">{u.username}</TableCell>
                      <TableCell>{u.nombre}</TableCell>
                      <TableCell>
                        <Badge variant={u.rol === 'ADMIN' ? 'neon' : 'secondary'}>
                          {u.rol}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.activo ? 'success' : 'destructive'}>
                          {u.activo ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {tableData.activeTable === 'ventas' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° Interno</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Inspección</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableData.ventas ?? []).map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {v.numeroInterno}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{v.estado}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {v.cliente?.razonSocial ?? 'Sin cliente'}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCLP(v.total)}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {formatDateTimeCL(v.fecha)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/ventas/${v.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium"
                      >
                        <span>Ver</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tableData.activeTable === 'facturas' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Folio</TableHead>
                  <TableHead>Receptor</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Solicitud</TableHead>
                  <TableHead className="text-right">Control</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableData.facturas ?? []).map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {f.folioSimulado ? `#${f.folioSimulado}` : 'Pendiente'}
                    </TableCell>
                    <TableCell className="text-xs">
                      <span className="font-medium">{f.razonSocial}</span>
                      <span className="ml-1.5 font-mono text-[var(--text-muted)]">
                        ({f.rutReceptor})
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          f.estado === 'EMITIDA'
                            ? 'success'
                            : f.estado === 'ANULADA'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {f.estado}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCLP(f.total)}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {formatDateTimeCL(f.fechaSolicitud)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/facturas/${f.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium"
                        >
                          <span>Ver</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                        {f.estado !== 'ANULADA' && (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                notify(await adminCancelInvoiceAction(f.id))
                              })
                            }
                          >
                            <Ban className="h-3 w-3" aria-hidden="true" />
                            <span>Anular</span>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tableData.activeTable === 'movimientos_stock' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Cantidad</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead>Fecha</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableData.movimientos_stock ?? []).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs font-medium">
                      {m.producto.nombre}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          m.tipoMovimiento === 'ENTRADA' ? 'success' : 'warning'
                        }
                      >
                        {m.tipoMovimiento}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums font-mono text-xs">
                      {m.cantidad}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {m.motivo}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)]">
                      {formatDateTimeCL(m.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tableData.activeTable === 'factura_eventos' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Folio</TableHead>
                  <TableHead>Evento</TableHead>
                  <TableHead>Transición</TableHead>
                  <TableHead>Mensaje</TableHead>
                  <TableHead>Fecha</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(tableData.factura_eventos ?? []).map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-mono text-xs">
                      {ev.factura.folioSimulado
                        ? `#${ev.factura.folioSimulado}`
                        : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{ev.tipo}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {ev.estadoAnterior ?? '—'} → {ev.estadoNuevo ?? '—'}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-secondary)]">
                      {ev.mensaje ?? ev.codigo ?? '—'}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)]">
                      {formatDateTimeCL(ev.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Modal Editar Producto */}
      <Dialog
        open={editProd !== null}
        onClose={() => setEditProd(null)}
        title={`Editar producto: ${editProd?.nombre ?? ''}`}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prod-sku">SKU</Label>
              <Input
                id="prod-sku"
                value={prodSku}
                onChange={(e) => setProdSku(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-iva">Tipo IVA</Label>
              <Select
                id="prod-iva"
                value={prodIva}
                onChange={(e) =>
                  setProdIva(e.target.value as 'AFECTO' | 'EXENTO')
                }
              >
                <option value="AFECTO">AFECTO (19%)</option>
                <option value="EXENTO">EXENTO</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prod-nombre">Nombre</Label>
            <Input
              id="prod-nombre"
              required
              value={prodNombre}
              onChange={(e) => setProdNombre(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prod-precio">Precio venta (CLP)</Label>
              <Input
                id="prod-precio"
                type="number"
                required
                min={1}
                value={prodPrecio}
                onChange={(e) => setProdPrecio(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-stockmin">Stock mínimo</Label>
              <Input
                id="prod-stockmin"
                type="number"
                required
                min={0}
                value={prodStockMin}
                onChange={(e) => setProdStockMin(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditProd(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Guardando...' : 'Guardar'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal Editar Cliente */}
      <Dialog
        open={editCust !== null}
        onClose={() => setEditCust(null)}
        title={`Editar cliente: ${editCust?.razonSocial ?? ''}`}
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cust-rut">RUT</Label>
              <Input
                id="cust-rut"
                required
                value={custRut}
                onChange={(e) => setCustRut(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-comuna">Comuna</Label>
              <Input
                id="cust-comuna"
                required
                value={custComuna}
                onChange={(e) => setCustComuna(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-razon">Razón Social</Label>
            <Input
              id="cust-razon"
              required
              value={custRazon}
              onChange={(e) => setCustRazon(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-giro">Giro</Label>
            <Input
              id="cust-giro"
              required
              value={custGiro}
              onChange={(e) => setCustGiro(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-direccion">Dirección</Label>
            <Input
              id="cust-direccion"
              required
              value={custDireccion}
              onChange={(e) => setCustDireccion(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cust-correo">Correo</Label>
              <Input
                id="cust-correo"
                type="email"
                value={custCorreo}
                onChange={(e) => setCustCorreo(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-telefono">Teléfono</Label>
              <Input
                id="cust-telefono"
                value={custTelefono}
                onChange={(e) => setCustTelefono(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditCust(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Guardando...' : 'Guardar'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal Editar Secuencia */}
      <Dialog
        open={editSeq !== null}
        onClose={() => setEditSeq(null)}
        title={`Ajustar secuencia: ${editSeq?.clave ?? ''}`}
        description="Solo se permite avanzar la secuencia hacia adelante para mantener la integridad de folios."
      >
        <form onSubmit={handleSaveSequence} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="seq-valor">Nuevo valor entero</Label>
            <Input
              id="seq-valor"
              type="number"
              required
              min={Number(editSeq?.valor ?? 0)}
              value={seqValor}
              onChange={(e) => setSeqValor(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditSeq(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Actualizando...' : 'Actualizar secuencia'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
