/**
 * Contract conceptual para proveedores de facturación.
 * No implementa lógica, solo define la interfaz.
 */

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

export interface BillingIssuer {
  rut: string
  razonSocial: string
  businessActivity: string
  address: string
  commune: string
  email: string | null
}

export interface BillingReceiver {
  rut: string
  razonSocial: string
  businessActivity: string
  address: string
  commune: string
  email: string | null
}

export interface BillingRequest {
  operationId: string // UUID estable: factura.id
  documentType: BillingDocumentType
  requestedAt: string // Fecha de solicitud, no de emisión
  issuer: BillingIssuer
  receiver: BillingReceiver
  lines: BillingLine[]
}

export type BillingStatus = 'EMITIDA' | 'RECHAZADA' | 'PENDIENTE' | 'NO_ENCONTRADO'

export interface BillingResult {
  operationId: string
  status: BillingStatus
  folio?: string
  acceptedAt?: string
  rejectedAt?: string
  providerDocumentId?: string
  errorCode?: string
  errorMessage?: string
}

export interface BillingProvider {
  /**
   * Emite un documento tributario.
   * El operationId (UUID de la factura) se pasa como identificador estable.
   */
  emit(request: BillingRequest): Promise<BillingResult>

  /**
   * Consulta el estado de una operación pendiente o desconocida.
   * Obligatorio para reconciliar timeouts o respuestas perdidas.
   * Prohíbe reintentos ciegos: si el proveedor ya aceptó, se finaliza el doc.
   */
  getStatus(operationId: string): Promise<BillingResult>
}