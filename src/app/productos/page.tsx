import { requirePageSession } from '@/lib/auth'
import { ProductService } from '@/modules/productos/application/product.service'
import { ProductsManager } from './products-manager'

export const dynamic = 'force-dynamic'

interface ProductosPageProps {
  searchParams: Promise<{
    q?: string
    stockBajo?: string
    inactivos?: string
  }>
}

export default async function ProductosPage({ searchParams }: ProductosPageProps) {
  await requirePageSession()
  const params = await searchParams
  const search = params.q ?? ''
  const onlyLowStock = params.stockBajo === '1'
  const includeInactive = params.inactivos === '1'

  const products = await ProductService.listProducts({
    search,
    onlyLowStock,
    includeInactive,
  })

  return (
    <ProductsManager
      products={products}
      initialSearch={search}
      initialLowStock={onlyLowStock}
      initialIncludeInactive={includeInactive}
    />
  )
}
