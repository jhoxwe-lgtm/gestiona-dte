export type BillingDocumentType = 'FACTURA_AFECTA' | 'FACTURA_EXENTA'

export interface BillingLine {
  description: string
  sku: string | null
  quantity: number
  unitGrossAmount: number
  taxType: 'AFECTO' | 'EXENTO'
  netAmount: number
  taxAmount: number
  exemptAmount: number
  totalAmount: number
}

export interface BillingRequest {
  operationId: string // UUID estable: factura.id
  documentType: BillingDocumentType
  requestedAt: string // Fecha de solicitud, no de emisión
  issuer: {
    name: string
    rut: string
    businessActivity: string
    address: string
    commune: string
    email: string | null
  }
  receiver: {
    rut: string
    businessName: string
    businessActivity: string
    address: string
    commune: string
    email: string | null
    phone: string | null
  }
  lines: BillingLine[]
  totals: {
    net: number
    tax: number
    exempt: number
    total: number
  }
}

export type BillingResult =
  | {
      status: 'EMITIDA'
      providerDocumentId: string
      acceptedAt: string
      documentDate?: string
      metadata?: Record<string, unknown>
    }
  | {
      status: 'RECHAZADA'
      code: string
      message: string
      rejectedAt: string
      metadata?: Record<string, unknown>
    }
  | {
      status: 'ERROR_TRANSITORIO'
      code: string
      message: string
      occurredAt: string
      retryable: true
      metadata?: Record<string, unknown>
    }
  | {
      status: 'RESULTADO_DESCONOCIDO'
      code: string
      message: string
      occurredAt: string
      metadata?: Record<string, unknown>
    }

export type BillingStatus =
  | {
      status: 'EMITIDA'
      providerDocumentId: string
      acceptedAt: string
      documentDate?: string
    }
  | {
      status: 'RECHAZADA'
      code: string
      message: string
      rejectedAt: string
    }
  | {
      status: 'PENDIENTE'
      checkedAt: string
      message?: string
    }
  | {
      status: 'NO_ENCONTRADO'
      checkedAt: string
    }

export interface BillingProvider {
  readonly code: string
  /**
   * Debe ser idempotente por operationId.
   * Una repetición no puede crear un segundo documento.
   */
  emit(request: BillingRequest): Promise<BillingResult>
  /**
   * Consulta el estado de una operación cuyo resultado se desconoce.
   * Obligatorio para reconciliar timeouts sin duplicar documentos.
   */
  getStatus(operationId: string): Promise<BillingStatus>
}
