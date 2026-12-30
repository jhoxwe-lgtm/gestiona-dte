'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { reconcileInvoiceAction } from '@/app/facturacion/actions'
import { Button } from '@/components/ui/button'

export function ReconcileButton({ facturaId }: { facturaId: string }) {
  const router = useRouter()
  const [msg, setMsg] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleReconcile() {
    setMsg(null)
    startTransition(async () => {
      const res = await reconcileInvoiceAction(facturaId)
      if (!res.ok) {
        setMsg(res.error.message)
        return
      }
      setMsg(`Estado actualizado tras reconciliación: ${res.data.estado}`)
      router.refresh()
    })
  }

  return (
    <div className="space-y-2 text-right">
      <Button onClick={handleReconcile} disabled={isPending} variant="secondary">
        <RefreshCw
          className={`h-3.5 w-3.5 ${isPending ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        <span>
          {isPending
            ? 'Consultando estado...'
            : 'Reconciliar estado (getStatus)'}
        </span>
      </Button>
      {msg && <p className="text-xs text-[var(--text-secondary)]">{msg}</p>}
    </div>
  )
}
