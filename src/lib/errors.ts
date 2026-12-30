export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'SKU_DUPLICADO'
  | 'RUT_INVALIDO'
  | 'RUT_DUPLICADO'
  | 'CLIENTE_NO_ENCONTRADO'
  | 'CLIENTE_INACTIVO'
  | 'PRODUCTO_NO_ENCONTRADO'
  | 'PRODUCTO_INACTIVO'
  | 'STOCK_INVALIDO'
  | 'STOCK_INSUFICIENTE'
  | 'VENTA_NO_ENCONTRADA'
  | 'VENTA_YA_FACTURADA'
  | 'VENTA_ESTADO_INVALIDO'
  | 'FACTURA_NO_ENCONTRADA'
  | 'FACTURA_YA_VINCULADA'
  | 'FACTURA_ESTADO_INVALIDO'
  | 'PDF_NO_DISPONIBLE'
  | 'STORAGE_INVALIDO'
  | 'PROVEEDOR_NO_DISPONIBLE'
  | 'MONTO_EXCEDIDO'
  | 'NO_AUTENTICADO'
  | 'NO_AUTORIZADO'
  | 'CREDENCIALES_INVALIDAS'
  | 'CUENTA_BLOQUEADA'
  | 'USUARIO_DUPLICADO'
  | 'USUARIO_NO_ENCONTRADO'
  | 'OPERACION_NO_PERMITIDA'
  | 'SESION_NO_ENCONTRADA'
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
