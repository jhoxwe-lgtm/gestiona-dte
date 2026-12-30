'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { generateInvoicePdfAction } from '@/app/facturacion/actions'
import { Button } from '@/components/ui/button'

interface PdfActionsProps {
  facturaId: string
  hasPdf: boolean
}

export function PdfActions({ facturaId, hasPdf }: PdfActionsProps) {
  const router = useRouter()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleGenerate() {
    setErrorMsg(null)
    setSuccessMsg(null)
    startTransition(async () => {
      const res = await generateInvoicePdfAction(facturaId)
      if (!res.ok) {
        setErrorMsg(res.error.message)
        return
      }
      setSuccessMsg(`PDF generado: ${res.data.fileName}`)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={hasPdf ? 'outline' : 'default'}
          size="sm"
          disabled={isPending}
          onClick={handleGenerate}
        >
          {isPending
            ? 'Generando PDF...'
            : hasPdf
              ? 'Regenerar PDF'
              : 'Generar PDF'}
        </Button>

        {hasPdf && (
          <>
            <a
              href={`/api/facturas/${facturaId}/pdf?download=0`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50 hover:no-underline"
            >
              Previsualizar / Imprimir
            </a>
            <a
              href={`/api/facturas/${facturaId}/pdf?download=1`}
              className="inline-flex h-8 items-center rounded-md bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 hover:no-underline"
            >
              Descargar PDF
            </a>
          </>
        )}
      </div>

      {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
      {successMsg && <p className="text-xs text-emerald-700">{successMsg}</p>}
    </div>
  )
}
