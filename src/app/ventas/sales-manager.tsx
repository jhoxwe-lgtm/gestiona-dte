'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react'
import { formatClp } from '@/lib/money'
import {
  calculateLineAmounts,
  sumLineAmounts,
} from '@/modules/ventas/domain/sales.rules'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { confirmSaleAction } from './actions'

export interface SaleProductOption {
  id: string
  sku: string | null
  nombre: string
  precioVenta: number
  tipoIva: 'AFECTO' | 'EXENTO'
  stockActual: number
}

export interface SaleHistoryRow {
  id: string
  numeroInterno: string
  estado: 'BORRADOR' | 'CONFIRMADA' | 'FACTURADA'
  origen: 'POS' | 'FACTURACION_DIRECTA'
  neto: number
  iva: number
  exento: number
  total: number
  fecha: string
  itemsCount: number
  facturada: boolean
}

interface CartItem {
  product: SaleProductOption
  cantidad: number
}

interface SalesManagerProps {
  products: SaleProductOption[]
  sales: SaleHistoryRow[]
}

export function SalesManager({ products, sales }: SalesManagerProps) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID()
  )
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        (p.sku?.toLowerCase().includes(q) ?? false)
    )
  }, [products, search])

  const cartLines = useMemo(() => {
    return cart.map((item) => {
      const amounts = calculateLineAmounts({
        precioUnitario: item.product.precioVenta,
        cantidad: item.cantidad,
        tipoIva: item.product.tipoIva,
      })
      return {
        ...item,
        ...amounts,
      }
    })
  }, [cart])

  const totals = useMemo(
    () =>
      sumLineAmounts(
        cartLines.map((l) => ({
          neto: l.neto,
          iva: l.iva,
          exento: l.exento,
          total: l.total,
        }))
      ),
    [cartLines]
  )

  function addToCart(product: SaleProductOption) {
    setErrorMsg(null)
    setSuccessMsg(null)
    setIdempotencyKey(crypto.randomUUID())

    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id)
      if (existing) {
        const nextQty = existing.cantidad + 1
        if (nextQty > product.stockActual) {
          setErrorMsg(
            `No puedes superar el stock disponible de "${product.nombre}" (${product.stockActual}).`
          )
          return prev
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, cantidad: nextQty } : i
        )
      }
      if (product.stockActual < 1) {
        setErrorMsg(`"${product.nombre}" no tiene stock disponible.`)
        return prev
      }
      return [...prev, { product, cantidad: 1 }]
    })
  }

  function updateQuantity(productId: string, nextQty: number) {
    setErrorMsg(null)
    setSuccessMsg(null)
    setIdempotencyKey(crypto.randomUUID())

    if (!Number.isInteger(nextQty) || nextQty < 1) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId))
      return
    }

    setCart((prev) =>
      prev.map((i) => {
        if (i.product.id !== productId) return i
        if (nextQty > i.product.stockActual) {
          setErrorMsg(
            `Stock máximo para "${i.product.nombre}": ${i.product.stockActual}.`
          )
          return i
        }
        return { ...i, cantidad: nextQty }
      })
    )
  }

  function removeFromCart(productId: string) {
    setErrorMsg(null)
    setIdempotencyKey(crypto.randomUUID())
    setCart((prev) => prev.filter((i) => i.product.id !== productId))
  }

  function handleConfirmSale() {
    if (cart.length === 0 || isPending) return
    setErrorMsg(null)
    setSuccessMsg(null)

    startTransition(async () => {
      const res = await confirmSaleAction({
        items: cart.map((i) => ({
          productoId: i.product.id,
          cantidad: i.cantidad,
        })),
        idempotencyKey,
        origen: 'POS',
      })

      if (!res.ok) {
        setErrorMsg(res.error.message)
        return
      }

      setSuccessMsg(
        `Venta ${res.data.numeroInterno} confirmada por ${formatClp(res.data.total)}.`
      )
      setCart([])
      setIdempotencyKey(crypto.randomUUID())
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Zona de ventas</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Arma el carrito, revisa el desglose tributario y confirma para descontar stock en una transacción atómica.
        </p>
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

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-soft)] px-4 py-3 text-sm text-[var(--status-success-text)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Catálogo de productos activos */}
        <Card className="lg:col-span-7">
          <CardHeader className="space-y-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Package
                  className="h-4 w-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <span>Productos disponibles</span>
              </CardTitle>
              <CardDescription className="mt-1">
                El stock se descuenta únicamente al confirmar la venta.
              </CardDescription>
            </div>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar producto por nombre o SKU..."
                aria-label="Buscar producto para vender"
                className="pl-9"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-[440px] overflow-y-auto">
            {filteredProducts.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] py-8 text-center">
                No hay productos activos que coincidan.
              </p>
            ) : (
              filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 hover:border-[var(--border-strong)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--text-primary)] truncate">
                      {p.nombre}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-2 mt-1">
                      {p.sku && (
                        <span className="font-mono text-[var(--text-muted)]">
                          {p.sku}
                        </span>
                      )}
                      <span className="font-semibold text-[var(--accent-primary)] tabular-nums">
                        {formatClp(p.precioVenta)}
                      </span>
                      <Badge
                        variant={
                          p.tipoIva === 'AFECTO' ? 'secondary' : 'neon'
                        }
                      >
                        {p.tipoIva}
                      </Badge>
                      <span className="tabular-nums">Stock: {p.stockActual}</span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={p.stockActual < 1 || isPending}
                    onClick={() => addToCart(p)}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{p.stockActual < 1 ? 'Sin stock' : 'Agregar'}</span>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Carrito */}
        <Card className="lg:col-span-5 flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ShoppingCart
                  className="h-4 w-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <span>Carrito de venta</span>
              </span>
              {cartLines.length > 0 && (
                <Badge variant="neon">{cartLines.length} ítems</Badge>
              )}
            </CardTitle>
            <CardDescription>
              Precios unitarios con IVA incluido; el servidor recalcula y valida todo al confirmar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
            {cartLines.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-[var(--text-secondary)] border border-dashed border-[var(--border-subtle)] rounded-xl">
                <ShoppingCart
                  className="h-8 w-8 text-[var(--text-muted)] mb-2"
                  aria-hidden="true"
                />
                <span>El carrito está vacío. Agrega productos desde el catálogo.</span>
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  {cartLines.map((line) => (
                    <div
                      key={line.product.id}
                      className="flex flex-col gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-[var(--text-primary)]">
                            {line.product.nombre}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
                            {formatClp(line.product.precioVenta)} c/u ·{' '}
                            {line.product.tipoIva}
                          </div>
                        </div>
                        <span className="font-semibold text-sm text-[var(--text-primary)] tabular-nums">
                          {formatClp(line.total)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              updateQuantity(line.product.id, line.cantidad - 1)
                            }
                            aria-label={`Disminuir ${line.product.nombre}`}
                            className="h-7 w-7 px-0"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Input
                            type="number"
                            min={1}
                            max={line.product.stockActual}
                            value={line.cantidad}
                            onChange={(e) =>
                              updateQuantity(
                                line.product.id,
                                Number.parseInt(e.target.value, 10) || 0
                              )
                            }
                            className="h-7 w-14 text-center px-1 tabular-nums"
                            aria-label={`Cantidad ${line.product.nombre}`}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              isPending ||
                              line.cantidad >= line.product.stockActual
                            }
                            onClick={() =>
                              updateQuantity(line.product.id, line.cantidad + 1)
                            }
                            aria-label={`Aumentar ${line.product.nombre}`}
                            className="h-7 w-7 px-0"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>

                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => removeFromCart(line.product.id)}
                          className="h-7 px-2 text-xs text-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Quitar</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 space-y-1.5 text-sm tabular-nums">
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>Neto</span>
                      <span>{formatClp(totals.neto)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>IVA (19%)</span>
                      <span>{formatClp(totals.iva)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>Exento</span>
                      <span>{formatClp(totals.exento)}</span>
                    </div>
                    <div className="flex justify-between text-base font-bold pt-2 mt-1 border-t border-[var(--border-subtle)]">
                      <span>Total</span>
                      <span className="text-[var(--accent-primary)]">
                        {formatClp(totals.total)}
                      </span>
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    size="lg"
                    disabled={cart.length === 0 || isPending}
                    onClick={handleConfirmSale}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isPending ? 'Confirmando venta...' : 'Confirmar venta'}
                    </span>
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Historial de ventas */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span>Historial de ventas</span>
          </CardTitle>
          <CardDescription>
            Las ventas confirmadas conservan su fotografía histórica y no pueden editarse ni eliminarse.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sales.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
              Aún no hay ventas confirmadas.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Facturación</TableHead>
                  <TableHead>Neto</TableHead>
                  <TableHead>IVA</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead className="text-right">Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="font-mono font-semibold text-[var(--text-primary)]">
                      {sale.numeroInterno}
                    </TableCell>
                    <TableCell className="text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                      {new Date(sale.fecha).toLocaleString('es-CL', {
                        timeZone: 'America/Santiago',
                      })}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          sale.estado === 'FACTURADA' ? 'success' : 'secondary'
                        }
                      >
                        {sale.estado}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {sale.facturada ? (
                        <Badge variant="success">Facturada</Badge>
                      ) : (
                        <Badge variant="warning">Sin facturar</Badge>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums text-[var(--text-secondary)]">
                      {formatClp(sale.neto)}
                    </TableCell>
                    <TableCell className="tabular-nums text-[var(--text-secondary)]">
                      {formatClp(sale.iva)}
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {formatClp(sale.total)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/ventas/${sale.id}`}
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
