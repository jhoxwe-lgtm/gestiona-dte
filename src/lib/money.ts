export const MAX_CLP_AMOUNT = 2_000_000_000

const clpFormatter = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
})

export function formatClp(amount: number): string {
  return clpFormatter.format(amount)
}
