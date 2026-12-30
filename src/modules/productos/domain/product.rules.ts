export function normalizeSku(sku: string | null | undefined): string | null {
  if (!sku) return null
  const trimmed = sku.trim().toUpperCase()
  return trimmed.length > 0 ? trimmed : null
}

export function isLowStock(stockActual: number, stockMinimo: number): boolean {
  return stockActual <= stockMinimo
}
