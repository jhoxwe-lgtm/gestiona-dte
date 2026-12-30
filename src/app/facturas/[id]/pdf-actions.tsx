'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Download, Eye, FileSpreadsheet, RefreshCw } from 'lucide-react'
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
          variant={hasPdf ? 'secondary' : 'default'}
          size="sm"
          disabled={isPending}
          onClick={handleGenerate}
        >
          {hasPdf ? (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {isPending
              ? 'Generando PDF...'
              : hasPdf
                ? 'Regenerar PDF'
                : 'Generar PDF'}
          </span>
        </Button>

        {hasPdf && (
          <>
            <a
              href={`/api/facturas/${facturaId}/pdf?download=0`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previsualizar / Imprimir</span>
            </a>
            <a
              href={`/api/facturas/${facturaId}/pdf?download=1`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 text-xs font-medium text-white [box-shadow:var(--accent-primary-glow)] hover:bg-[var(--accent-primary-hover)] hover:text-white transition-colors"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Descargar PDF</span>
            </a>
          </>
        )}
      </div>

      {errorMsg && (
        <p className="text-xs text-[var(--accent-coral)]">{errorMsg}</p>
      )}
      {successMsg && (
        <p className="text-xs text-[var(--status-success-text)]">
          {successMsg}
        </p>
      )}
    </div>
  )
}
