'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Facturación simulada
        </h1>
        <p className="text-sm text-slate-500">
          Emite facturas simuladas desde una venta existente o mediante facturación directa.
        </p>
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant={mode === 'sale' ? 'default' : 'outline'}
          onClick={() => {
            setMode('sale')
            setIdempotencyKey(crypto.randomUUID())
          }}
        >
          Desde venta existente
        </Button>
        <Button
          type="button"
          variant={mode === 'direct' ? 'default' : 'outline'}
          onClick={() => {
            setMode('direct')
            setIdempotencyKey(crypto.randomUUID())
          }}
        >
          Facturación directa
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {successInfo && (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            Factura registrada en estado <strong>{successInfo.estado}</strong>
            {successInfo.folioSimulado
              ? ` · Folio simulado: MOCK-${String(successInfo.folioSimulado).padStart(5, '0')}`
              : ''}
          </span>
          <Link href={`/facturas/${successInfo.id}`} className="font-semibold">
            Ver factura →
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>
              {mode === 'sale' ? '1. Seleccionar venta' : '1. Productos a facturar'}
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
                <p className="text-sm text-slate-500">
                  No hay ventas confirmadas sin facturar. Crea una en{' '}
                  <Link href="/ventas">Ventas</Link> o usa Facturación directa.
                </p>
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
                    <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-sm space-y-1">
                      <div className="flex justify-between">
                        <span>Neto</span>
                        <span>{formatClp(selectedSale.neto)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>IVA</span>
                        <span>{formatClp(selectedSale.iva)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Exento</span>
                        <span>{formatClp(selectedSale.exento)}</span>
                      </div>
                      <div className="flex justify-between font-bold border-t border-slate-200 pt-1">
                        <span>Total</span>
                        <span>{formatClp(selectedSale.total)}</span>
                      </div>
                    </div>
                  )}
                </>
              )
            ) : (
              <div className="space-y-3">
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-md border border-slate-200 p-2 text-sm"
                    >
                      <div>
                        <span className="font-medium">{p.nombre}</span>
                        <span className="ml-2 text-xs text-slate-500">
                          {formatClp(p.precioVenta)} · Stock: {p.stockActual}
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={p.stockActual < 1}
                        onClick={() => addDirectProduct(p)}
                      >
                        Agregar
                      </Button>
                    </div>
                  ))}
                </div>

                {cart.length > 0 && (
                  <div className="rounded-md bg-slate-50 border border-slate-200 p-3 space-y-2 text-sm">
                    {cart.map((i) => (
                      <div
                        key={i.product.id}
                        className="flex items-center justify-between"
                      >
                        <span>
                          {i.cantidad}× {i.product.nombre}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setCart((prev) =>
                              prev.filter((x) => x.product.id !== i.product.id)
                            )
                          }
                        >
                          Quitar
                        </Button>
                      </div>
                    ))}
                    <div className="border-t border-slate-200 pt-2 flex justify-between font-bold">
                      <span>Total</span>
                      <span>{formatClp(directTotals.total)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>2. Datos del receptor</CardTitle>
            <CardDescription>
              Busca un cliente existente por RUT o ingresa los datos manualmente.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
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
                Buscar RUT
              </Button>
            </div>
            {lookupMsg && (
              <p className="text-xs text-slate-600 flex items-center gap-2">
                {clienteId && <Badge variant="success">Cliente vinculado</Badge>}
                {lookupMsg}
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
              className="w-full mt-2"
              disabled={
                isPending ||
                (mode === 'sale' && !selectedSaleId) ||
                (mode === 'direct' && cart.length === 0)
              }
            >
              {isPending ? 'Emitiendo factura simulada...' : 'Emitir factura simulada'}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
