import { describe, expect, it } from 'vitest'
import { extractClientIp } from '@/lib/request-ip'
import {
  CreateUserSchema,
  UpdateSequenceSchema,
  UpdateUserSchema,
} from '@/modules/admin/schemas/admin.schema'

describe('Admin rules & IP extraction', () => {
  it('extrae IP del cliente desde x-forwarded-for, x-real-ip y normaliza ::ffff:', () => {
    const h1 = new Headers({ 'x-forwarded-for': '200.14.10.5, 10.0.0.1' })
    expect(extractClientIp(h1)).toBe('200.14.10.5')

    const h2 = new Headers({ 'x-real-ip': '::ffff:192.168.1.44' })
    expect(extractClientIp(h2)).toBe('192.168.1.44')

    const h3 = new Headers()
    expect(extractClientIp(h3)).toBe('127.0.0.1')
  })

  it('valida creación de usuarios con rol ADMIN o VENDEDOR', () => {
    const ok = CreateUserSchema.parse({
      username: 'vendedor_01',
      nombre: 'Camila Rojas',
      password: 'Password#2026',
      rol: 'VENDEDOR',
      activo: true,
    })
    expect(ok.rol).toBe('VENDEDOR')

    expect(() =>
      CreateUserSchema.parse({
        username: 'ab',
        nombre: 'X',
        password: '123',
        rol: 'OTRO',
      })
    ).toThrow()
  })

  it('valida actualización de usuario y secuencia no negativa', () => {
    const u = UpdateUserSchema.parse({
      id: '01950000-0000-7000-8000-000000000001',
      nombre: 'Admin Actualizado',
      rol: 'ADMIN',
      activo: true,
    })
    expect(u.rol).toBe('ADMIN')

    expect(
      UpdateSequenceSchema.parse({ clave: 'VENTA', valor: '15' }).valor
    ).toBe(15)
    expect(() =>
      UpdateSequenceSchema.parse({ clave: 'VENTA', valor: -1 })
    ).toThrow()
  })
})
