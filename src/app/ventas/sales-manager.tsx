'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Zona de ventas</h1>
        <p className="text-sm text-slate-500">
          Arma el carrito, verifica neto/IVA/total y confirma para descontar stock en una transacción atómica.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {successMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Catálogo de productos activos */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Productos disponibles</CardTitle>
            <CardDescription>
              El stock se descuenta únicamente al confirmar la venta.
            </CardDescription>
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto por nombre o SKU..."
              aria-label="Buscar producto para vender"
              className="mt-2"
            />
          </CardHeader>
          <CardContent className="space-y-2 max-h-[420px] overflow-y-auto">
            {filteredProducts.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No hay productos activos que coincidan.
              </p>
            ) : (
              filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-3"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.nombre}</div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                      {p.sku && <span className="font-mono">{p.sku}</span>}
                      <span className="font-medium text-slate-700">
                        {formatClp(p.precioVenta)}
                      </span>
                      <Badge
                        variant={
                          p.tipoIva === 'AFECTO' ? 'secondary' : 'default'
                        }
                      >
                        {p.tipoIva}
                      </Badge>
                      <span>Stock: {p.stockActual}</span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={p.stockActual < 1 || isPending}
                    onClick={() => addToCart(p)}
                  >
                    {p.stockActual < 1 ? 'Sin stock' : 'Agregar'}
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Carrito */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Carrito de venta</CardTitle>
            <CardDescription>
              Precios unitarios con IVA incluido; el servidor recalcula y valida todo al confirmar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {cartLines.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-md">
                El carrito está vacío. Agrega productos desde el catálogo.
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {cartLines.map((line) => (
                    <div
                      key={line.product.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-slate-200 p-3"
                    >
                      <div>
                        <div className="font-medium">{line.product.nombre}</div>
                        <div className="text-xs text-slate-500">
                          {formatClp(line.product.precioVenta)} c/u ·{' '}
                          {line.product.tipoIva} · Subtotal:{' '}
                          <span className="font-semibold text-slate-800">
                            {formatClp(line.total)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() =>
                            updateQuantity(line.product.id, line.cantidad - 1)
                          }
                          aria-label={`Disminuir ${line.product.nombre}`}
                        >
                          -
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
                          className="w-16 text-center"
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
                        >
                          +
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => removeFromCart(line.product.id)}
                        >
                          Quitar
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-200 pt-3 space-y-1 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Neto</span>
                    <span>{formatClp(totals.neto)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>IVA (19%)</span>
                    <span>{formatClp(totals.iva)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Exento</span>
                    <span>{formatClp(totals.exento)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold pt-1 border-t border-slate-100">
                    <span>Total</span>
                    <span>{formatClp(totals.total)}</span>
                  </div>
                </div>

                <Button
                  className="w-full"
                  disabled={cart.length === 0 || isPending}
                  onClick={handleConfirmSale}
                >
                  {isPending ? 'Confirmando venta...' : 'Confirmar venta'}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Historial de ventas */}
      <Card>
        <CardHeader>
          <CardTitle>Historial de ventas</CardTitle>
          <CardDescription>
            Las ventas confirmadas conservan su fotografía histórica y no pueden editarse ni eliminarse.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sales.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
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
                    <TableCell className="font-mono font-medium">
                      {sale.numeroInterno}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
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
                    <TableCell>{formatClp(sale.neto)}</TableCell>
                    <TableCell>{formatClp(sale.iva)}</TableCell>
                    <TableCell className="font-semibold">
                      {formatClp(sale.total)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/ventas/${sale.id}`}
                        className="text-xs font-medium"
                      >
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
