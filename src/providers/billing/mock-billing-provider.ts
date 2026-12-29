import {
  type BillingProvider,
  type BillingRequest,
  type BillingResult,
} from './billing-provider'

/**
 * MockBillingProvider - Simula un proveedor de facturación.
 * Para Fase 1, el Mock:
 * - NO asigna folio (lo asigna BillingService usando SequenceService)
 * - Acepta o rechaza de forma determinista según un RUT preconfigurado
 * - Registra eventos en el historial
 */
export class MockBillingProvider implements BillingProvider {
  private rechazarRut: string | null = null
  private resultadosCache = new Map<string, BillingResult>()

  constructor(options?: { rechazarRut?: string }) {
    if (options?.RechazarRut) this.rechazarRut = options.RechazarRut
  }

  async emit(request: BillingRequest): Promise<BillingResult> {
    // Verificar si ya existe un resultado cacheado (idempotencia)
    if (this.resultadosCache.has(request.operationId)) {
      return this.resultadosCache.get(request.operationId)!
    }

    // Simular latencia mínima
    await new Promise((resolve) => setTimeout(resolve, 10))

    const result: BillingResult = {
      operationId: request.operationId,
      status: this.isRutARechazar(request.receiver.rut) ? 'RECHAZADA' : 'EMITIDA',
      providerDocumentId: `MOCK-${Date.now()}`,
      acceptedAt: this.isRutARechazar(request.receiver.rut) ? undefined : new Date().toISOString(),
      rejectedAt: this.isRutARechazar(request.receiver.rut)
        ? new Date().toISOString()
        : undefined,
      folio: this.isRutARechazar(request.receiver.rut) ? undefined : undefined, // El folio se asigna en el servicio
    }

    if (this.isRutARechazar(request.receiver.rut)) {
      result.errorCode = 'RECHAZADO_SIN_CONCEPTO'
      result.errorMessage = 'Documento rechazado por el proveedor'
    }

    this.resultadosCache.set(request.operationId, result)
    return result
  }

  async getStatus(operationId: string): Promise<BillingResult> {
    // Si está en cache, devolver el resultado
    if (this.resultadosCache.has(operationId)) {
      return this.resultadosCache.get(operationId)!
    }

    // Si no está en cache, el documento no se ha emitido
    return {
      operationId,
      status: 'NO_ENCONTRADO',
    }
  }

  /**
   * Configura el RUT que debe rechazar el Mock.
   * Útil para pruebas de rechazo y reintento.
   */
  setRechazarRut(rut: string | null): void {
    this.rechazarRut = rut
  }

  private isRutARechazar(rut: string): boolean {
    // Normalizar RUT para comparación
    const rutNormalizado = rut.replace(/[.\-]/g, '')
    const rutRechazarNormalizado = this.rechazarRut?.replace(/[.\-]/g, '')
    return rutNormalizado === rutRechazarNormalizado
  }
}