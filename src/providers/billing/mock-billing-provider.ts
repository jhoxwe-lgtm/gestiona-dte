import { normalizeRut } from '@/lib/rut'
import type {
  BillingProvider,
  BillingRequest,
  BillingResult,
  BillingStatus,
} from './billing-provider'

export interface MockBillingProviderOptions {
  rejectRuts?: string[]
  transientErrorRuts?: string[]
  unknownResultRuts?: string[]
}

/**
 * MockBillingProvider — simula un proveedor de facturación sin conexión al SII.
 * NO genera ni asigna folios (responsabilidad de BillingService + SequenceService).
 */
export class MockBillingProvider implements BillingProvider {
  readonly code = 'mock'
  private rejectRuts: Set<string>
  private transientErrorRuts: Set<string>
  private unknownResultRuts: Set<string>
  private results = new Map<string, BillingStatus>()
  private sequence = 0

  constructor(options: MockBillingProviderOptions = {}) {
    this.rejectRuts = new Set(
      (options.rejectRuts ?? []).map((r) => normalizeRut(r)).filter(Boolean)
    )
    this.transientErrorRuts = new Set(
      (options.transientErrorRuts ?? [])
        .map((r) => normalizeRut(r))
        .filter(Boolean)
    )
    this.unknownResultRuts = new Set(
      (options.unknownResultRuts ?? [])
        .map((r) => normalizeRut(r))
        .filter(Boolean)
    )
  }

  async emit(request: BillingRequest): Promise<BillingResult> {
    const existing = this.results.get(request.operationId)
    if (existing) {
      if (existing.status === 'EMITIDA') {
        return {
          status: 'EMITIDA',
          providerDocumentId: existing.providerDocumentId,
          acceptedAt: existing.acceptedAt,
          documentDate: existing.documentDate,
        }
      }
      if (existing.status === 'RECHAZADA') {
        return {
          status: 'RECHAZADA',
          code: existing.code,
          message: existing.message,
          rejectedAt: existing.rejectedAt,
        }
      }
    }

    const receiverRut = normalizeRut(request.receiver.rut)
    const now = new Date().toISOString()

    if (this.transientErrorRuts.has(receiverRut)) {
      this.results.set(request.operationId, {
        status: 'PENDIENTE',
        checkedAt: now,
        message: 'Error transitorio simulado en proveedor mock.',
      })
      return {
        status: 'ERROR_TRANSITORIO',
        code: 'MOCK_ERROR_TRANSITORIO',
        message: 'El proveedor simulado tuvo un error temporal.',
        occurredAt: now,
        retryable: true,
      }
    }

    if (this.unknownResultRuts.has(receiverRut)) {
      this.results.set(request.operationId, {
        status: 'PENDIENTE',
        checkedAt: now,
        message: 'Resultado desconocido simulado; requiere reconciliación.',
      })
      return {
        status: 'RESULTADO_DESCONOCIDO',
        code: 'MOCK_RESULTADO_DESCONOCIDO',
        message: 'No se recibió confirmación del proveedor simulado.',
        occurredAt: now,
      }
    }

    if (this.rejectRuts.has(receiverRut)) {
      const rejected: BillingResult = {
        status: 'RECHAZADA',
        code: 'RUT_RECHAZADO_SIMULADO',
        message: `El RUT receptor ${receiverRut} está configurado para rechazo simulado.`,
        rejectedAt: now,
      }
      this.results.set(request.operationId, rejected)
      return rejected
    }

    this.sequence += 1
    const providerDocumentId = `MOCK-DOC-${Date.now()}-${this.sequence}`
    const accepted: BillingResult = {
      status: 'EMITIDA',
      providerDocumentId,
      acceptedAt: now,
      documentDate: now,
    }
    this.results.set(request.operationId, {
      status: 'EMITIDA',
      providerDocumentId,
      acceptedAt: now,
      documentDate: now,
    })
    return accepted
  }

  async getStatus(operationId: string): Promise<BillingStatus> {
    const existing = this.results.get(operationId)
    if (existing) return existing
    return {
      status: 'NO_ENCONTRADO',
      checkedAt: new Date().toISOString(),
    }
  }
}
