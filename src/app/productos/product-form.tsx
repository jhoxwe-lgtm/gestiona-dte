'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { createProductAction, updateProductAction } from './actions'

export interface ProductItem {
  id: string
  sku: string | null
  nombre: string
  descripcion: string | null
  precioVenta: number
  tipoIva: 'AFECTO' | 'EXENTO'
  stockActual: number
  stockMinimo: number
  activo: boolean
}

interface ProductFormProps {
  editingProduct: ProductItem | null
  onDone: () => void
}

export function ProductForm({ editingProduct, onDone }: ProductFormProps) {
  const isEditing = editingProduct !== null
  const [nombre, setNombre] = useState(editingProduct?.nombre ?? '')
  const [sku, setSku] = useState(editingProduct?.sku ?? '')
  const [descripcion, setDescripcion] = useState(
    editingProduct?.descripcion ?? ''
  )
  const [precioVenta, setPrecioVenta] = useState(
    editingProduct ? String(editingProduct.precioVenta) : ''
  )
  const [tipoIva, setTipoIva] = useState<'AFECTO' | 'EXENTO'>(
    editingProduct?.tipoIva ?? 'AFECTO'
  )
  const [stockInicial, setStockInicial] = useState('0')
  const [stockMinimo, setStockMinimo] = useState(
    editingProduct ? String(editingProduct.stockMinimo) : '0'
  )
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    setFieldErrors({})

    const parsedPrice = Number(precioVenta)
    const parsedMin = Number(stockMinimo)
    const parsedInitial = Number(stockInicial)

    startTransition(async () => {
      const result = isEditing
        ? await updateProductAction({
            id: editingProduct.id,
            nombre,
            sku: sku || null,
            descripcion: descripcion || null,
            precioVenta: Number.isFinite(parsedPrice) ? parsedPrice : -1,
            tipoIva,
            stockMinimo: Number.isFinite(parsedMin) ? parsedMin : -1,
          })
        : await createProductAction({
            nombre,
            sku: sku || null,
            descripcion: descripcion || null,
            precioVenta: Number.isFinite(parsedPrice) ? parsedPrice : -1,
            tipoIva,
            stockInicial: Number.isFinite(parsedInitial) ? parsedInitial : -1,
            stockMinimo: Number.isFinite(parsedMin) ? parsedMin : -1,
          })

      if (!result.ok) {
        setErrorMsg(result.error.message)
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors)
        }
        return
      }

      onDone()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isEditing ? 'Editar producto' : 'Nuevo producto'}
        </CardTitle>
        <CardDescription>
          {isEditing
            ? 'El stock actual no se edita desde aquí; utiliza el módulo de Inventario.'
            : 'El precio debe ser entero en CLP con IVA incluido.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prod-nombre">Nombre *</Label>
              <Input
                id="prod-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                maxLength={200}
                placeholder="Ej. Jugo de naranja"
              />
              {fieldErrors.nombre?.[0] && (
                <p className="text-xs text-red-600">{fieldErrors.nombre[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-sku">SKU (opcional)</Label>
              <Input
                id="prod-sku"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                maxLength={50}
                placeholder="Ej. PROD-003"
              />
              {fieldErrors.sku?.[0] && (
                <p className="text-xs text-red-600">{fieldErrors.sku[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-precio">Precio venta CLP (IVA incl.) *</Label>
              <Input
                id="prod-precio"
                type="number"
                min={0}
                max={2000000000}
                step={1}
                value={precioVenta}
                onChange={(e) => setPrecioVenta(e.target.value)}
                required
              />
              {fieldErrors.precioVenta?.[0] && (
                <p className="text-xs text-red-600">
                  {fieldErrors.precioVenta[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-iva">Tipo de IVA *</Label>
              <Select
                id="prod-iva"
                value={tipoIva}
                onChange={(e) =>
                  setTipoIva(e.target.value as 'AFECTO' | 'EXENTO')
                }
              >
                <option value="AFECTO">AFECTO (19% IVA)</option>
                <option value="EXENTO">EXENTO</option>
              </Select>
              {fieldErrors.tipoIva?.[0] && (
                <p className="text-xs text-red-600">{fieldErrors.tipoIva[0]}</p>
              )}
            </div>

            {!isEditing && (
              <div className="space-y-1.5">
                <Label htmlFor="prod-stock-inicial">Stock inicial</Label>
                <Input
                  id="prod-stock-inicial"
                  type="number"
                  min={0}
                  step={1}
                  value={stockInicial}
                  onChange={(e) => setStockInicial(e.target.value)}
                />
                <p className="text-xs text-slate-500">
                  Si es mayor a 0, genera un movimiento ENTRADA automático.
                </p>
                {fieldErrors.stockInicial?.[0] && (
                  <p className="text-xs text-red-600">
                    {fieldErrors.stockInicial[0]}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="prod-stock-min">Stock mínimo</Label>
              <Input
                id="prod-stock-min"
                type="number"
                min={0}
                step={1}
                value={stockMinimo}
                onChange={(e) => setStockMinimo(e.target.value)}
              />
              {fieldErrors.stockMinimo?.[0] && (
                <p className="text-xs text-red-600">
                  {fieldErrors.stockMinimo[0]}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-desc">Descripción (opcional)</Label>
            <Input
              id="prod-desc"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              maxLength={1000}
              placeholder="Descripción breve del producto"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button type="submit" disabled={isPending}>
              {isPending
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Crear producto'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onDone}
              disabled={isPending}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
