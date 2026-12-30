import { requirePageSession } from '@/lib/auth'
import { ProductService } from '@/modules/productos/application/product.service'
import { SalesService } from '@/modules/ventas/application/sales.service'
import { SalesManager } from './sales-manager'

export const dynamic = 'force-dynamic'

export default async function VentasPage() {
  await requirePageSession()
  const [products, sales] = await Promise.all([
    ProductService.listProducts({ includeInactive: false }),
    SalesService.listSales(50),
  ])

  return (
    <SalesManager
      products={products.map((p) => ({
        id: p.id,
        sku: p.sku,
        nombre: p.nombre,
        precioVenta: p.precioVenta,
        tipoIva: p.tipoIva,
        stockActual: p.stockActual,
      }))}
      sales={sales.map((s) => ({
        id: s.id,
        numeroInterno: s.numeroInterno,
        estado: s.estado,
        origen: s.origen,
        neto: s.neto,
        iva: s.iva,
        exento: s.exento,
        total: s.total,
        fecha: s.fecha.toISOString(),
        itemsCount: s.detalles.length,
        facturada: s.facturaId !== null,
      }))}
    />
  )
}
