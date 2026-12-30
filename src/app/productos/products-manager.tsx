'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  AlertTriangle,
  Package,
  Pencil,
  Power,
  Search,
} from 'lucide-react'
import { formatClp } from '@/lib/money'
import { isLowStock } from '@/modules/productos/domain/product.rules'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toggleProductStatusAction } from './actions'
import { ProductForm, type ProductItem } from './product-form'

interface ProductsManagerProps {
  products: ProductItem[]
  initialSearch: string
  initialLowStock: boolean
  initialIncludeInactive: boolean
}

export function ProductsManager({
  products,
  initialSearch,
  initialLowStock,
  initialIncludeInactive,
}: ProductsManagerProps) {
  const router = useRouter()
  const [search, setSearch] = useState(initialSearch)
  const [onlyLowStock, setOnlyLowStock] = useState(initialLowStock)
  const [includeInactive, setIncludeInactive] = useState(initialIncludeInactive)
  const [showForm, setShowForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function applyFilters(
    nextSearch: string,
    nextLowStock: boolean,
    nextIncludeInactive: boolean
  ) {
    const params = new URLSearchParams()
    if (nextSearch.trim()) params.set('q', nextSearch.trim())
    if (nextLowStock) params.set('stockBajo', '1')
    if (nextIncludeInactive) params.set('inactivos', '1')
    const qs = params.toString()
    router.push(qs ? `/productos?${qs}` : '/productos')
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    applyFilters(search, onlyLowStock, includeInactive)
  }

  function handleToggleStatus(product: ProductItem) {
    setActionError(null)
    startTransition(async () => {
      const res = await toggleProductStatusAction({
        id: product.id,
        activo: !product.activo,
      })
      if (!res.ok) {
        setActionError(res.error.message)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Productos</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Catálogo comercial, precios CLP con IVA incluido y umbrales de stock mínimo.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingProduct(null)
            setShowForm(true)
          }}
        >
          <span>+ Nuevo producto</span>
        </Button>
      </div>

      <ProductForm
        key={editingProduct?.id ?? (showForm ? 'new-open' : 'new-closed')}
        open={showForm}
        editingProduct={editingProduct}
        onClose={() => {
          setShowForm(false)
          setEditingProduct(null)
        }}
        onDone={() => {
          setShowForm(false)
          setEditingProduct(null)
          router.refresh()
        }}
      />

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] px-4 py-3 text-sm text-[var(--accent-coral)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      <Card>
        <CardContent className="pt-5 space-y-5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between"
          >
            <div className="flex-1 flex gap-2 max-w-xl">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nombre o SKU..."
                  aria-label="Buscar por nombre o SKU"
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 cursor-pointer hover:border-[var(--border-strong)] transition-colors">
                <input
                  type="checkbox"
                  checked={onlyLowStock}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setOnlyLowStock(checked)
                    applyFilters(search, checked, includeInactive)
                  }}
                />
                <span>Solo stock bajo</span>
              </label>

              <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 cursor-pointer hover:border-[var(--border-strong)] transition-colors">
                <input
                  type="checkbox"
                  checked={includeInactive}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setIncludeInactive(checked)
                    applyFilters(search, onlyLowStock, checked)
                  }}
                />
                <span>Mostrar inactivos</span>
              </label>
            </div>
          </form>

          {products.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] py-12 text-center">
              <Package
                className="h-8 w-8 text-[var(--text-muted)] mb-2"
                aria-hidden="true"
              />
              <p className="text-sm text-[var(--text-secondary)]">
                No se encontraron productos con los filtros actuales.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Precio</TableHead>
                  <TableHead>IVA</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const low =
                    product.activo &&
                    isLowStock(product.stockActual, product.stockMinimo)
                  return (
                    <TableRow
                      key={product.id}
                      className={!product.activo ? 'opacity-60' : ''}
                    >
                      <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                        {product.sku ?? '—'}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-[var(--text-primary)]">
                          {product.nombre}
                        </div>
                        {product.descripcion && (
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            {product.descripcion}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatClp(product.precioVenta)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            product.tipoIva === 'AFECTO'
                              ? 'secondary'
                              : 'neon'
                          }
                        >
                          {product.tipoIva}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold tabular-nums">
                            {product.stockActual}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">
                            (mín. {product.stockMinimo})
                          </span>
                          {low && (
                            <Badge variant="warning">
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Stock bajo</span>
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {product.activo ? (
                          <Badge variant="success">Activo</Badge>
                        ) : (
                          <Badge variant="secondary">Inactivo</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right space-x-2 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingProduct(product)
                            setShowForm(true)
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </Button>
                        <Button
                          size="sm"
                          variant={product.activo ? 'destructive' : 'secondary'}
                          disabled={isPending}
                          onClick={() => handleToggleStatus(product)}
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {product.activo ? 'Desactivar' : 'Activar'}
                          </span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
