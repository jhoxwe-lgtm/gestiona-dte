'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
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
    <div className="space-y-2">
      <Button onClick={handleReconcile} disabled={isPending} variant="outline">
        {isPending ? 'Consultando estado...' : 'Reconciliar estado (getStatus)'}
      </Button>
      {msg && <p className="text-xs text-slate-600">{msg}</p>}
    </div>
  )
}
