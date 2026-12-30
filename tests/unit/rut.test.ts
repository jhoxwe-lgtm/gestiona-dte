import { describe, expect, it } from 'vitest'
import { formatRutDisplay, isValidRut, normalizeRut } from '@/lib/rut'

describe('Validación y normalización de RUT (módulo 11)', () => {
  it('valida RUTs correctos con puntos, sin puntos, sin guion y ceros iniciales', () => {
    expect(isValidRut('12.345.678-5')).toBe(true)
    expect(isValidRut('12345678-5')).toBe(true)
    expect(isValidRut('123456785')).toBe(true)
    expect(isValidRut('012345678-5')).toBe(true)
    expect(isValidRut('11111111-1')).toBe(true)
    expect(isValidRut('76000000-0')).toBe(true)
    expect(isValidRut('10000013-k')).toBe(true)
    expect(isValidRut('10000013-K')).toBe(true)
  })

  it('rechaza RUTs inválidos, con DV incorrecto o caracteres ajenos', () => {
    expect(isValidRut('12.345.678-6')).toBe(false)
    expect(isValidRut('0-0')).toBe(false)
    expect(isValidRut('')).toBe(false)
    expect(isValidRut('abc-1')).toBe(false)
    expect(isValidRut('12.345.678-X')).toBe(false)
  })

  it('normaliza y formatea correctamente', () => {
    expect(normalizeRut('12.345.678-5')).toBe('12345678-5')
    expect(normalizeRut('012.345.678-5')).toBe('12345678-5')
    expect(normalizeRut('10000013k')).toBe('10000013-K')
    expect(formatRutDisplay('12345678-5')).toBe('12.345.678-5')
  })
})
