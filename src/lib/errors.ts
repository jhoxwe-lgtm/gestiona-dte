export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'SKU_DUPLICADO'
  | 'PRODUCTO_NO_ENCONTRADO'
  | 'PRODUCTO_INACTIVO'
  | 'STOCK_INVALIDO'
  | 'STOCK_INSUFICIENTE'
  | 'VENTA_NO_ENCONTRADA'
  | 'MONTO_EXCEDIDO'
  | 'INTERNAL_ERROR'

export class AppError extends Error {
  readonly code: AppErrorCode
  readonly fieldErrors?: Record<string, string[]>

  constructor(
    code: AppErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export function isPrismaUniqueError(err: unknown, targetField?: string): boolean {
  if (typeof err !== 'object' || err === null) return false
  const e = err as { code?: string; meta?: { target?: unknown } }
  if (e.code !== 'P2002') return false
  if (!targetField) return true
  const target = e.meta?.target
  if (Array.isArray(target)) return target.includes(targetField)
  if (typeof target === 'string') return target.includes(targetField)
  return true
}
