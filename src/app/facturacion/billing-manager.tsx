'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { formatClp } from '@/lib/money'
import {
  calculateLineAmounts,
  sumLineAmounts,
} from '@/modules/ventas/domain/sales.rules'
import { lookupCustomerByRutAction } from '@/app/clientes/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { emitDirectInvoiceAction, emitFromSaleAction } from './actions'

export interface UninvoicedSaleOption {
  id: string
  numeroInterno: string
  fecha: string
  neto: number
  iva: number
  exento: number
  total: number
  itemsCount: number
}

export interface BillingProductOption {
  id: string
  sku: string | null
  nombre: string
  precioVenta: number
  tipoIva: 'AFECTO' | 'EXENTO'
  stockActual: number
}

interface BillingManagerProps {
  sales: UninvoicedSaleOption[]
  products: BillingProductOption[]
}

export function BillingManager({ sales, products }: BillingManagerProps) {
  const router = useRouter()
  const [mode, setMode] = useState<'sale' | 'direct'>('sale')
  const [selectedSaleId, setSelectedSaleId] = useState(sales[0]?.id ?? '')
  const [cart, setCart] = useState<
    { product: BillingProductOption; cantidad: number }[]
  >([])

  // Datos del receptor + autocompletado por RUT
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [rut, setRut] = useState('')
  const [razonSocial, setRazonSocial] = useState('')
  const [giro, setGiro] = useState('')
  const [direccion, setDireccion] = useState('')
  const [comuna, setComuna] = useState('')
  const [correo, setCorreo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [lookupMsg, setLookupMsg] = useState<string | null>(null)

  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID()
  )
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successInfo, setSuccessInfo] = useState<{
    id: string
    estado: string
    folioSimulado: number | null
  } | null>(null)
  const [isPending, startTransition] = useTransition()

  const selectedSale = sales.find((s) => s.id === selectedSaleId) ?? null

  const directTotals = useMemo(() => {
    const lines = cart.map((item) =>
      calculateLineAmounts({
        precioUnitario: item.product.precioVenta,
        cantidad: item.cantidad,
        tipoIva: item.product.tipoIva,
      })
    )
    return sumLineAmounts(lines)
  }, [cart])

  function handleLookupRut() {
    if (!rut.trim()) return
    setLookupMsg(null)
    setErrorMsg(null)

    startTransition(async () => {
      const res = await lookupCustomerByRutAction(rut)
      if (!res.ok) {
        setLookupMsg(res.error.message)
        return
      }
      if (!res.data) {
        setClienteId(null)
        setLookupMsg('Cliente no encontrado; puedes ingresarlo manualmente.')
        return
      }
      if (!res.data.activo) {
        setClienteId(null)
        setLookupMsg('El cliente existe pero está desactivado.')
        return
      }
      setClienteId(res.data.id)
      setRut(res.data.rut)
      setRazonSocial(res.data.razonSocial)
      setGiro(res.data.giro)
      setDireccion(res.data.direccion)
      setComuna(res.data.comuna)
      setCorreo(res.data.correo ?? '')
      setTelefono(res.data.telefono ?? '')
      setLookupMsg(`Cliente autocompletado: ${res.data.razonSocial}`)
    })
  }

  function addDirectProduct(p: BillingProductOption) {
    setIdempotencyKey(crypto.randomUUID())
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === p.id)
      if (existing) {
        if (existing.cantidad + 1 > p.stockActual) return prev
        return prev.map((i) =>
          i.product.id === p.id ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      }
      if (p.stockActual < 1) return prev
      return [...prev, { product: p, cantidad: 1 }]
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessInfo(null)

    const receptorPayload = clienteId
      ? undefined
      : {
          rut,
          razonSocial,
          giro,
          direccion,
          comuna,
          correo: correo || null,
          telefono: telefono || null,
        }

    startTransition(async () => {
      const res =
        mode === 'sale'
          ? await emitFromSaleAction({
              ventaId: selectedSaleId,
              clienteId,
              receptor: receptorPayload,
              idempotencyKey,
            })
          : await emitDirectInvoiceAction({
              items: cart.map((i) => ({
                productoId: i.product.id,
                cantidad: i.cantidad,
              })),
              clienteId,
              receptor: receptorPayload,
              idempotencyKey,
            })

      if (!res.ok) {
        setErrorMsg(res.error.message)
        return
      }

      setSuccessInfo(res.data)
      setCart([])
      setIdempotencyKey(crypto.randomUUID())
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Facturación simulada
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Emite facturas simuladas desde una venta confirmada o mediante facturación directa.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 self-start">
          <button
            type="button"
            onClick={() => {
              setMode('sale')
              setIdempotencyKey(crypto.randomUUID())
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              mode === 'sale'
                ? 'bg-[var(--accent-primary)] text-white [box-shadow:var(--accent-primary-glow)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Desde venta existente</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('direct')
              setIdempotencyKey(crypto.randomUUID())
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              mode === 'direct'
                ? 'bg-[var(--accent-primary)] text-white [box-shadow:var(--accent-primary-glow)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Facturación directa</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] px-4 py-3 text-sm text-[var(--accent-coral)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successInfo && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-soft)] px-4 py-3.5 text-sm text-[var(--status-success-text)]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Factura registrada en estado <strong>{successInfo.estado}</strong>
              {successInfo.folioSimulado
                ? ` · Folio simulado: MOCK-${String(successInfo.folioSimulado).padStart(5, '0')}`
                : ''}
            </span>
          </span>
          <Link href={`/facturas/${successInfo.id}`} className="font-semibold">
            Ver factura →
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] text-xs font-bold text-[var(--accent-primary)]">
                1
              </span>
              <span>
                {mode === 'sale'
                  ? 'Seleccionar venta'
                  : 'Productos a facturar'}
              </span>
            </CardTitle>
            <CardDescription>
              {mode === 'sale'
                ? 'La factura copia líneas y totales exactos de la venta sin recalcular IVA.'
                : 'Se crea automáticamente una venta interna confirmada y se descuenta stock una sola vez.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {mode === 'sale' ? (
              sales.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
                  No hay ventas confirmadas sin facturar. Crea una en{' '}
                  <Link href="/ventas" className="font-medium">
                    Ventas
                  </Link>{' '}
                  o usa Facturación directa.
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="fac-venta">Venta sin facturar *</Label>
                    <Select
                      id="fac-venta"
                      value={selectedSaleId}
                      onChange={(e) => {
                        setSelectedSaleId(e.target.value)
                        setIdempotencyKey(crypto.randomUUID())
                      }}
                      required
                    >
                      {sales.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.numeroInterno} · {formatClp(s.total)} ({s.itemsCount}{' '}
                          líneas)
                        </option>
                      ))}
                    </Select>
                  </div>

                  {selectedSale && (
                    <div className="rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] p-4 text-sm space-y-1.5 tabular-nums">
                      <div className="flex justify-between text-[var(--text-secondary)]">
                        <span>Neto</span>
                        <span>{formatClp(selectedSale.neto)}</span>
                      </div>
                      <div className="flex justify-between text-[var(--text-secondary)]">
                        <span>IVA</span>
                        <span>{formatClp(selectedSale.iva)}</span>
                      </div>
                      <div className="flex justify-between text-[var(--text-secondary)]">
                        <span>Exento</span>
                        <span>{formatClp(selectedSale.exento)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-base border-t border-[var(--border-subtle)] pt-2 mt-1">
                        <span>Total</span>
                        <span className="text-[var(--accent-primary)]">
                          {formatClp(selectedSale.total)}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )
            ) : (
              <div className="space-y-3">
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-sm hover:border-[var(--border-strong)] transition-colors"
                    >
                      <div>
                        <span className="font-medium text-[var(--text-primary)]">
                          {p.nombre}
                        </span>
                        <span className="ml-2 text-xs text-[var(--text-secondary)] tabular-nums">
                          {formatClp(p.precioVenta)} · Stock: {p.stockActual}
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={p.stockActual < 1}
                        onClick={() => addDirectProduct(p)}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Agregar</span>
                      </Button>
                    </div>
                  ))}
                </div>

                {cart.length > 0 && (
                  <div className="rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2 text-sm">
                    {cart.map((i) => (
                      <div
                        key={i.product.id}
                        className="flex items-center justify-between"
                      >
                        <span className="font-medium">
                          {i.cantidad}× {i.product.nombre}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
                          onClick={() =>
                            setCart((prev) =>
                              prev.filter((x) => x.product.id !== i.product.id)
                            )
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Quitar</span>
                        </Button>
                      </div>
                    ))}
                    <div className="border-t border-[var(--border-subtle)] pt-2 flex justify-between font-bold tabular-nums">
                      <span>Total</span>
                      <span className="text-[var(--accent-primary)]">
                        {formatClp(directTotals.total)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] text-xs font-bold text-[var(--accent-primary)]">
                2
              </span>
              <span>Datos del receptor</span>
            </CardTitle>
            <CardDescription>
              Busca un cliente existente por RUT o ingresa los datos manualmente.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="flex gap-2 items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="rec-rut">RUT *</Label>
                <Input
                  id="rec-rut"
                  value={rut}
                  onChange={(e) => {
                    setRut(e.target.value)
                    setClienteId(null)
                  }}
                  placeholder="Ej. 12345678-5"
                  required
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={isPending}
                onClick={handleLookupRut}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buscar RUT</span>
              </Button>
            </div>
            {lookupMsg && (
              <p className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
                {clienteId && (
                  <Badge variant="success">
                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                    <span>Cliente vinculado</span>
                  </Badge>
                )}
                <span>{lookupMsg}</span>
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="rec-razon">Razón social *</Label>
                <Input
                  id="rec-razon"
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-giro">Giro *</Label>
                <Input
                  id="rec-giro"
                  value={giro}
                  onChange={(e) => setGiro(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-comuna">Comuna *</Label>
                <Input
                  id="rec-comuna"
                  value={comuna}
                  onChange={(e) => setComuna(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="rec-dir">Dirección *</Label>
                <Input
                  id="rec-dir"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-correo">Correo (opcional)</Label>
                <Input
                  id="rec-correo"
                  type="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rec-tel">Teléfono (opcional)</Label>
                <Input
                  id="rec-tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                />
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full mt-2"
              disabled={
                isPending ||
                (mode === 'sale' && !selectedSaleId) ||
                (mode === 'direct' && cart.length === 0)
              }
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {isPending
                  ? 'Emitiendo factura simulada...'
                  : 'Emitir factura simulada'}
              </span>
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
