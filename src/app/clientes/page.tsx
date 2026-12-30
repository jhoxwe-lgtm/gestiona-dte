import { requirePageSession } from '@/lib/auth'
import { CustomerService } from '@/modules/clientes/application/customer.service'
import { CustomersManager } from './customers-manager'

export const dynamic = 'force-dynamic'

interface ClientesPageProps {
  searchParams: Promise<{ q?: string; inactivos?: string }>
}

export default async function ClientesPage({ searchParams }: ClientesPageProps) {
  await requirePageSession()
  const params = await searchParams
  const search = params.q ?? ''
  const includeInactive = params.inactivos === '1'

  const customers = await CustomerService.listCustomers({
    search,
    includeInactive,
  })

  return (
    <CustomersManager
      customers={customers}
      initialSearch={search}
      initialIncludeInactive={includeInactive}
    />
  )
}
