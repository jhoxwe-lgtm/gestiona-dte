'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  History,
  Warehouse,
} from 'lucide-react'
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
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Inventario</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Registro transaccional de entradas de stock y trazabilidad completa de movimientos.
        </p>
      </div>

      {lowStockProducts.length > 0 && (
        <Card className="border-[var(--status-warning-border)] bg-[var(--status-warning-soft)]">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[var(--status-warning-text)]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Alertas de stock bajo ({lowStockProducts.length})</span>
            </CardTitle>
            <CardDescription className="text-[var(--text-secondary)]">
              Productos activos cuyo stock actual es igual o inferior al umbral mínimo.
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
          <CardTitle className="flex items-center gap-2">
            <ArrowDownToLine
              className="h-4 w-4 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span>Registrar entrada de stock (ENTRADA)</span>
          </CardTitle>
          <CardDescription>
            Incrementa el stock disponible y crea el movimiento auditable en una sola transacción.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {products.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">
              No hay productos activos. Crea un producto primero en el módulo de Productos.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] px-3.5 py-2.5 text-sm text-[var(--accent-coral)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-soft)] px-3.5 py-2.5 text-sm text-[var(--status-success-text)]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{successMsg}</span>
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
                <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                <span>{isPending ? 'Registrando...' : 'Registrar entrada'}</span>
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <History
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Historial de movimientos</span>
            </CardTitle>
            <CardDescription>
              Últimos movimientos registrados en inventario.
            </CardDescription>
          </div>
          <div className="w-full sm:w-72">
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
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] py-10 text-center">
              <Warehouse
                className="h-8 w-8 text-[var(--text-muted)] mb-2"
                aria-hidden="true"
              />
              <p className="text-sm text-[var(--text-secondary)]">
                No hay movimientos registrados para este filtro.
              </p>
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
                    <TableCell className="text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                      {new Date(mov.createdAt).toLocaleString('es-CL', {
                        timeZone: 'America/Santiago',
                      })}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{mov.producto.nombre}</span>
                      {mov.producto.sku && (
                        <span className="ml-2 font-mono text-xs text-[var(--text-muted)]">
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
                    <TableCell
                      className={`font-semibold tabular-nums ${
                        mov.tipoMovimiento === 'ENTRADA'
                          ? 'text-[var(--status-success-text)]'
                          : 'text-[var(--accent-coral)]'
                      }`}
                    >
                      {mov.tipoMovimiento === 'ENTRADA' ? '+' : '-'}
                      {mov.cantidad}
                    </TableCell>
                    <TableCell className="text-sm text-[var(--text-secondary)]">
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
