import 'dotenv/config'
import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import { AdminService } from '@/modules/admin/application/admin.service'
import { AuthService } from '@/modules/auth/application/auth.service'

const suffix = Date.now()
const createdUserIds: string[] = []

describe('Integración AdminService y Auditoría (PostgreSQL real)', () => {
  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.registroAcceso.deleteMany({
        where: { usuarioId: { in: createdUserIds } },
      })
      await prisma.usuario.deleteMany({
        where: { id: { in: createdUserIds } },
      })
    }
    await prisma.$disconnect()
  })

  it('crea usuarios ADMIN y VENDEDOR, registra IP en sesión y revoca en vivo', async () => {
    const adminUser = await AdminService.createUser({
      username: `adm_test_${suffix}`,
      nombre: 'Admin Test',
      password: 'AdminPass#2026',
      rol: 'ADMIN',
      activo: true,
    })
    createdUserIds.push(adminUser.id)

    const vendorUser = await AdminService.createUser({
      username: `vend_test_${suffix}`,
      nombre: 'Vendedor Test',
      password: 'VendorPass#2026',
      rol: 'VENDEDOR',
      activo: true,
    })
    createdUserIds.push(vendorUser.id)

    expect(adminUser.rol).toBe('ADMIN')
    expect(vendorUser.rol).toBe('VENDEDOR')

    // Autenticar ambos con IP explícita
    const adminAuth = await AuthService.authenticate({
      username: adminUser.username,
      password: 'AdminPass#2026',
      ipAddress: '10.10.0.1',
      userAgent: 'Vitest/Admin',
    })
    const vendorAuth = await AuthService.authenticate({
      username: vendorUser.username,
      password: 'VendorPass#2026',
      ipAddress: '10.10.0.55',
      userAgent: 'Vitest/Vendor',
    })

    const adminValid = await AuthService.validateSession(adminAuth.token)
    const vendorValid = await AuthService.validateSession(vendorAuth.token)
    expect(adminValid?.user.rol).toBe('ADMIN')
    expect(vendorValid?.user.rol).toBe('VENDEDOR')

    // Verificar sesiones activas con IP en listado
    const sessions = await AdminService.listSessions({
      estado: 'ACTIVA',
      query: '10.10.0.55',
    })
    const vendorSession = sessions.find((s) => s.usuarioId === vendorUser.id)
    expect(vendorSession).toBeDefined()
    expect(vendorSession?.ipAddress).toBe('10.10.0.55')

    // Admin no puede auto-desactivarse
    await expect(
      AdminService.updateUser(
        {
          id: adminUser.id,
          nombre: 'Admin Test',
          rol: 'ADMIN',
          activo: false,
        },
        adminUser.id
      )
    ).rejects.toMatchObject({
      code: 'OPERACION_NO_PERMITIDA',
    } satisfies Partial<AppError>)

    // Admin revoca sesión de vendedor en vivo
    await AdminService.revokeSessionById(
      vendorSession!.id,
      adminUser.id,
      adminValid!.sessionId
    )

    // La sesión del vendedor queda inválida y preservada como REVOCADA
    expect(await AuthService.validateSession(vendorAuth.token)).toBeNull()
    const revokedRecord = await prisma.sesion.findUnique({
      where: { id: vendorSession!.id },
    })
    expect(revokedRecord?.estado).toBe('REVOCADA')

    // Auditoría de accesos registró LOGIN_EXITOSO y SESION_REVOCADA con IP
    const logs = await AdminService.listAccessLogs({ ip: '10.10.0.55' })
    expect(logs.some((l) => l.tipo === 'LOGIN_EXITOSO')).toBe(true)
    expect(logs.some((l) => l.tipo === 'SESION_REVOCADA')).toBe(true)
  })
})
