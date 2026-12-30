import { requirePageSession } from '@/lib/auth'
import { InventoryService } from '@/modules/inventario/application/inventory.service'
import { ProductService } from '@/modules/productos/application/product.service'
import { InventoryManager } from './inventory-manager'

export const dynamic = 'force-dynamic'

interface InventarioPageProps {
  searchParams: Promise<{
    productoId?: string
  }>
}

export default async function InventarioPage({
  searchParams,
}: InventarioPageProps) {
  await requirePageSession()
  const params = await searchParams
  const selectedProductId = params.productoId ?? ''

  const [products, movements] = await Promise.all([
    ProductService.listProducts({ includeInactive: false }),
    InventoryService.listMovements({
      productoId: selectedProductId || undefined,
      limit: 100,
    }),
  ])

  return (
    <InventoryManager
      products={products.map((p) => ({
        id: p.id,
        sku: p.sku,
        nombre: p.nombre,
        stockActual: p.stockActual,
        stockMinimo: p.stockMinimo,
      }))}
      movements={movements.map((m) => ({
        id: m.id,
        tipoMovimiento: m.tipoMovimiento,
        cantidad: m.cantidad,
        motivo: m.motivo,
        createdAt: m.createdAt.toISOString(),
        producto: m.producto,
      }))}
      selectedProductId={selectedProductId}
    />
  )
}
