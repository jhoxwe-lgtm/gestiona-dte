import { requirePageSession } from '@/lib/auth'
import { BillingService } from '@/modules/facturacion/application/billing.service'
import { ProductService } from '@/modules/productos/application/product.service'
import { BillingManager } from './billing-manager'

export const dynamic = 'force-dynamic'

export default async function FacturacionPage() {
  await requirePageSession()
  const [sales, products] = await Promise.all([
    BillingService.listUninvoicedSales(),
    ProductService.listProducts({ includeInactive: false }),
  ])

  return (
    <BillingManager
      sales={sales.map((s) => ({
        id: s.id,
        numeroInterno: s.numeroInterno,
        fecha: s.fecha.toISOString(),
        neto: s.neto,
        iva: s.iva,
        exento: s.exento,
        total: s.total,
        itemsCount: s.detalles.length,
      }))}
      products={products.map((p) => ({
        id: p.id,
        sku: p.sku,
        nombre: p.nombre,
        precioVenta: p.precioVenta,
        tipoIva: p.tipoIva,
        stockActual: p.stockActual,
      }))}
    />
  )
}
