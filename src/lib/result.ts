import { ZodError } from 'zod'
import { AppError } from './errors'

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false
      error: {
        code: string
        message: string
        fieldErrors?: Record<string, string[]>
      }
    }

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data }
}

export function fail(
  code: string,
  message: string,
  fieldErrors?: Record<string, string[]>
): ActionResult<never> {
  return { ok: false, error: { code, message, fieldErrors } }
}

export function toActionFailure(err: unknown): ActionResult<never> {
  if (err instanceof AppError) {
    return fail(err.code, err.message, err.fieldErrors)
  }
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {}
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_root'
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message]
    }
    return fail('VALIDATION_ERROR', 'Revisa los campos ingresados.', fieldErrors)
  }
  console.error('Error inesperado en Server Action:', err)
  return fail('INTERNAL_ERROR', 'Ocurrió un error inesperado al procesar la solicitud.')
}
