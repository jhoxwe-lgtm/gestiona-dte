'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Productos</h1>
          <p className="text-sm text-slate-500">
            Catálogo de productos, precios CLP con IVA incluido y alertas de stock.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingProduct(null)
            setShowForm(true)
          }}
        >
          + Nuevo producto
        </Button>
      </div>

      {showForm && (
        <ProductForm
          key={editingProduct?.id ?? 'new'}
          editingProduct={editingProduct}
          onDone={() => {
            setShowForm(false)
            setEditingProduct(null)
            router.refresh()
          }}
        />
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {actionError}
        </div>
      )}

      <Card>
        <CardContent className="pt-5 space-y-4">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col md:flex-row gap-3 md:items-center"
          >
            <div className="flex-1 flex gap-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre o SKU..."
                aria-label="Buscar por nombre o SKU"
              />
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyLowStock}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setOnlyLowStock(checked)
                    applyFilters(search, checked, includeInactive)
                  }}
                />
                Solo stock bajo
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeInactive}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setIncludeInactive(checked)
                    applyFilters(search, onlyLowStock, checked)
                  }}
                />
                Mostrar inactivos
              </label>
            </div>
          </form>

          {products.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No se encontraron productos con los filtros actuales.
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
                      <TableCell className="font-mono text-xs">
                        {product.sku ?? '—'}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{product.nombre}</div>
                        {product.descripcion && (
                          <div className="text-xs text-slate-500">
                            {product.descripcion}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatClp(product.precioVenta)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            product.tipoIva === 'AFECTO'
                              ? 'secondary'
                              : 'default'
                          }
                        >
                          {product.tipoIva}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {product.stockActual}
                          </span>
                          <span className="text-xs text-slate-400">
                            (mín. {product.stockMinimo})
                          </span>
                          {low && <Badge variant="warning">Stock bajo</Badge>}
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
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant={product.activo ? 'destructive' : 'secondary'}
                          disabled={isPending}
                          onClick={() => handleToggleStatus(product)}
                        >
                          {product.activo ? 'Desactivar' : 'Activar'}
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
