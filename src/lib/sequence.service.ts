import { AppError } from './errors'

type RawQueryExecutor = {
  $queryRaw: <T = unknown>(
    query: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<T>
}

export type SequenceKey = 'VENTA' | 'FACTURA_MOCK'

export class SequenceService {
  /**
   * Asigna el siguiente número entero de forma atómica dentro de una transacción abierta.
   */
  static async nextValue(tx: RawQueryExecutor, clave: SequenceKey): Promise<bigint> {
    const rows = await tx.$queryRaw<{ valor: bigint }[]>`
      UPDATE secuencias
      SET valor = valor + 1, updated_at = now()
      WHERE clave = ${clave}
      RETURNING valor
    `
    const value = rows[0]?.valor
    if (value === undefined) {
      throw new AppError(
        'INTERNAL_ERROR',
        `La secuencia "${clave}" no está inicializada en la base de datos.`
      )
    }
    return value
  }

  static formatFolioSimulado(folio: number | null): string {
    if (folio === null) return 'Sin folio'
    return `MOCK-${String(folio).padStart(5, '0')}`
  }
}
