import 'dotenv/config'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import { AuthService } from '@/modules/auth/application/auth.service'
import { hashPassword } from '@/modules/auth/domain/password'
import {
  hashSessionToken,
  MAX_FAILED_ATTEMPTS,
} from '@/modules/auth/domain/session.rules'

const testUsername = `auth_test_${Date.now()}`
const createdUserIds: string[] = []

describe('Integración AuthService (PostgreSQL real)', () => {
  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.usuario.deleteMany({
        where: { id: { in: createdUserIds } },
      })
    }
    await prisma.$disconnect()
  })

  it('autentica usuario, valida sesión, renueva actividad, detecta expiración de 10 min y revoca', async () => {
    const passwordHash = await hashPassword('ClaveTest#2026')
    const user = await prisma.usuario.create({
      data: {
        username: testUsername,
        nombre: 'Usuario Prueba',
        passwordHash,
        activo: true,
      },
    })
    createdUserIds.push(user.id)

    const authResult = await AuthService.authenticate({
      username: testUsername,
      password: 'ClaveTest#2026',
      userAgent: 'Vitest/Integration',
    })

    expect(authResult.user.username).toBe(testUsername)
    expect(authResult.token.length).toBeGreaterThan(20)

    const valid = await AuthService.validateSession(authResult.token, {
      forceTouch: true,
    })
    expect(valid).not.toBeNull()
    expect(valid?.user.id).toBe(user.id)

    // Simular expiración estricta tras 10 minutos de inactividad
    const tokenHash = hashSessionToken(authResult.token)
    await prisma.sesion.update({
      where: { tokenHash },
      data: {
        expiresAt: new Date(Date.now() - 1000),
      },
    })

    const expired = await AuthService.validateSession(authResult.token)
    expect(expired).toBeNull()

    // Crear nueva sesión y probar revocación manual
    const secondAuth = await AuthService.authenticate({
      username: testUsername,
      password: 'ClaveTest#2026',
    })
    await AuthService.revokeSession(secondAuth.token)
    const afterRevoke = await AuthService.validateSession(secondAuth.token)
    expect(afterRevoke).toBeNull()
  })

  it('bloquea la cuenta temporalmente tras 5 intentos fallidos consecutivos', async () => {
    const lockUserName = `${testUsername}_lock`
    const passwordHash = await hashPassword('ClaveCorrecta#1')
    const user = await prisma.usuario.create({
      data: {
        username: lockUserName,
        nombre: 'Usuario Bloqueo',
        passwordHash,
        activo: true,
      },
    })
    createdUserIds.push(user.id)

    for (let i = 1; i < MAX_FAILED_ATTEMPTS; i++) {
      await expect(
        AuthService.authenticate({
          username: lockUserName,
          password: 'incorrecta',
        })
      ).rejects.toMatchObject({
        code: 'CREDENCIALES_INVALIDAS',
      } satisfies Partial<AppError>)
    }

    // 5to intento fallido -> bloquea cuenta
    await expect(
      AuthService.authenticate({
        username: lockUserName,
        password: 'incorrecta',
      })
    ).rejects.toMatchObject({
      code: 'CUENTA_BLOQUEADA',
    } satisfies Partial<AppError>)

    // Incluso con la contraseña correcta sigue bloqueada
    await expect(
      AuthService.authenticate({
        username: lockUserName,
        password: 'ClaveCorrecta#1',
      })
    ).rejects.toMatchObject({
      code: 'CUENTA_BLOQUEADA',
    } satisfies Partial<AppError>)
  })
})
