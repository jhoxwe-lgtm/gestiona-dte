'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { isLowStock } from '@/modules/productos/domain/product.rules'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { replenishStockAction } from './actions'

interface InventoryProduct {
  id: string
  sku: string | null
  nombre: string
  stockActual: number
  stockMinimo: number
}

interface MovementRow {
  id: string
  tipoMovimiento: 'ENTRADA' | 'SALIDA'
  cantidad: number
  motivo: string
  createdAt: string
  producto: {
    id: string
    nombre: string
    sku: string | null
    stockActual: number
    activo: boolean
  }
}

interface InventoryManagerProps {
  products: InventoryProduct[]
  movements: MovementRow[]
  selectedProductId: string
}

export function InventoryManager({
  products,
  movements,
  selectedProductId,
}: InventoryManagerProps) {
  const router = useRouter()
  const [productoId, setProductoId] = useState(
    selectedProductId || products[0]?.id || ''
  )
  const [cantidad, setCantidad] = useState('1')
  const [motivo, setMotivo] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID()
  )
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const lowStockProducts = products.filter((p) =>
    isLowStock(p.stockActual, p.stockMinimo)
  )

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    const parsedQty = Number(cantidad)

    startTransition(async () => {
      const res = await replenishStockAction({
        productoId,
        cantidad: Number.isFinite(parsedQty) ? parsedQty : 0,
        motivo,
        idempotencyKey,
      })

      if (!res.ok) {
        setErrorMsg(res.error.message)
        return
      }

      setSuccessMsg(
        `Entrada registrada. Stock actual: ${res.data.stockActual} unidades.`
      )
      setCantidad('1')
      setMotivo('')
      setIdempotencyKey(crypto.randomUUID())
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Inventario</h1>
        <p className="text-sm text-slate-500">
          Registro de entradas de stock y consulta de movimientos auditables.
        </p>
      </div>

      {lowStockProducts.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/50">
          <CardHeader>
            <CardTitle className="text-amber-900">
              Alertas de stock bajo ({lowStockProducts.length})
            </CardTitle>
            <CardDescription className="text-amber-800">
              Productos activos con stock actual igual o inferior al mínimo.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {lowStockProducts.map((p) => (
              <Badge key={p.id} variant="warning">
                {p.sku ? `${p.sku} · ` : ''}
                {p.nombre}: {p.stockActual} / mín. {p.stockMinimo}
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Registrar entrada de stock (ENTRADA)</CardTitle>
          <CardDescription>
            Actualiza el stock actual y registra el movimiento en una sola transacción.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {products.length === 0 ? (
            <p className="text-sm text-slate-500">
              No hay productos activos. Crea un producto primero en el módulo de Productos.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-1">
                  <Label htmlFor="inv-producto">Producto *</Label>
                  <Select
                    id="inv-producto"
                    value={productoId}
                    onChange={(e) => setProductoId(e.target.value)}
                    required
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku ? `${p.sku} - ` : ''}
                        {p.nombre} (stock: {p.stockActual})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-cantidad">Cantidad *</Label>
                  <Input
                    id="inv-cantidad"
                    type="number"
                    min={1}
                    step={1}
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="inv-motivo">Motivo *</Label>
                  <Input
                    id="inv-motivo"
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    minLength={3}
                    maxLength={300}
                    placeholder="Ej. Reposición proveedor"
                    required
                  />
                </div>
              </div>

              <Button type="submit" disabled={isPending}>
                {isPending ? 'Registrando...' : 'Registrar entrada'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Historial de movimientos</CardTitle>
            <CardDescription>
              Últimos movimientos registrados en inventario.
            </CardDescription>
          </div>
          <div className="w-full sm:w-64">
            <Select
              aria-label="Filtrar movimientos por producto"
              value={selectedProductId}
              onChange={(e) => {
                const val = e.target.value
                router.push(
                  val ? `/inventario?productoId=${val}` : '/inventario'
                )
              }}
            >
              <option value="">Todos los productos</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku ? `${p.sku} - ` : ''}
                  {p.nombre}
                </option>
              ))}
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {movements.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No hay movimientos registrados para este filtro.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Cantidad</TableHead>
                  <TableHead>Motivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((mov) => (
                  <TableRow key={mov.id}>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(mov.createdAt).toLocaleString('es-CL', {
                        timeZone: 'America/Santiago',
                      })}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{mov.producto.nombre}</span>
                      {mov.producto.sku && (
                        <span className="ml-2 font-mono text-xs text-slate-400">
                          {mov.producto.sku}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          mov.tipoMovimiento === 'ENTRADA'
                            ? 'success'
                            : 'destructive'
                        }
                      >
                        {mov.tipoMovimiento}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {mov.tipoMovimiento === 'ENTRADA' ? '+' : '-'}
                      {mov.cantidad}
                    </TableCell>
                    <TableCell className="text-sm text-slate-700">
                      {mov.motivo}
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
