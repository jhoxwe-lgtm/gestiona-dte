'use client'

import { useState, useTransition } from 'react'
import { AlertCircle, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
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
  open: boolean
  editingProduct: ProductItem | null
  onClose: () => void
  onDone: () => void
}

export function ProductForm({
  open,
  editingProduct,
  onClose,
  onDone,
}: ProductFormProps) {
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
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar producto' : 'Nuevo producto'}
      description={
        isEditing
          ? 'El stock actual no se edita desde aquí; utiliza el módulo de Inventario.'
          : 'El precio debe ingresarse como entero en CLP con IVA incluido.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] px-3.5 py-2.5 text-sm text-[var(--accent-coral)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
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
              <p className="text-xs text-[var(--accent-coral)]">
                {fieldErrors.nombre[0]}
              </p>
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
              <p className="text-xs text-[var(--accent-coral)]">
                {fieldErrors.sku[0]}
              </p>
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
              <p className="text-xs text-[var(--accent-coral)]">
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
              <p className="text-xs text-[var(--accent-coral)]">
                {fieldErrors.tipoIva[0]}
              </p>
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
              <p className="text-[11px] text-[var(--text-muted)]">
                Si es mayor a 0, genera un movimiento ENTRADA automático.
              </p>
              {fieldErrors.stockInicial?.[0] && (
                <p className="text-xs text-[var(--accent-coral)]">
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
              <p className="text-xs text-[var(--accent-coral)]">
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

        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isPending}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isPending}>
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>
              {isPending
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Crear producto'}
            </span>
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
