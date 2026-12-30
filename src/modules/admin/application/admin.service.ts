import type {
  EstadoFactura,
  EstadoSesion,
  RolUsuario,
  TipoEventoAcceso,
} from '@/generated/prisma/enums'
import { prisma } from '@/lib/db'
import { AppError, isPrismaUniqueError } from '@/lib/errors'
import { hashPassword } from '@/modules/auth/domain/password'
import {
  type AdminTableKey,
  CreateUserSchema,
  ResetUserPasswordSchema,
  UpdateSequenceSchema,
  UpdateUserSchema,
} from '../schemas/admin.schema'

export interface TableCounts {
  productos: number
  clientes: number
  usuarios: number
  secuencias: number
  ventas: number
  facturas: number
  movimientos_stock: number
  factura_eventos: number
  sesiones: number
  registros_acceso: number
}

export interface AdminUserItem {
  id: string
  username: string
  nombre: string
  rol: RolUsuario
  activo: boolean
  failedLoginAttempts: number
  lockedUntil: Date | null
  isLocked: boolean
  lastLoginAt: Date | null
  createdAt: Date
  activeSessionsCount: number
}

export interface AdminSessionItem {
  id: string
  usuarioId: string
  username: string
  nombre: string
  rol: RolUsuario
  estado: EstadoSesion
  ipAddress: string | null
  userAgent: string | null
  lastActivityAt: Date
  expiresAt: Date
  closedAt: Date | null
  createdAt: Date
}

export interface AdminAccessLogItem {
  id: string
  usuarioId: string | null
  usernameIntentado: string
  tipo: TipoEventoAcceso
  ipAddress: string | null
  userAgent: string | null
  detalle: string | null
  createdAt: Date
}

async function syncExpiredSessions(now: Date = new Date()): Promise<void> {
  await prisma.sesion.updateMany({
    where: {
      estado: 'ACTIVA',
      expiresAt: { lte: now },
    },
    data: {
      estado: 'EXPIRADA',
      closedAt: now,
    },
  })
}

async function assertNotRemovingLastActiveAdmin(
  targetUserId: string,
  nextRol: RolUsuario,
  nextActivo: boolean
): Promise<void> {
  if (nextRol === 'ADMIN' && nextActivo) return

  const otherActiveAdmins = await prisma.usuario.count({
    where: {
      id: { not: targetUserId },
      rol: 'ADMIN',
      activo: true,
    },
  })

  if (otherActiveAdmins === 0) {
    throw new AppError(
      'OPERACION_NO_PERMITIDA',
      'Debe existir al menos un administrador activo en el sistema.'
    )
  }
}

export const AdminService = {
  /**
   * Sincroniza sesiones expiradas y retorna conteos globales de todas las tablas.
   */
  async getTableCounts(): Promise<TableCounts> {
    await syncExpiredSessions()

    const [
      productos,
      clientes,
      usuarios,
      secuencias,
      ventas,
      facturas,
      movimientos_stock,
      factura_eventos,
      sesiones,
      registros_acceso,
    ] = await Promise.all([
      prisma.producto.count(),
      prisma.cliente.count(),
      prisma.usuario.count(),
      prisma.secuencia.count(),
      prisma.venta.count(),
      prisma.factura.count(),
      prisma.movimientoStock.count(),
      prisma.facturaEvento.count(),
      prisma.sesion.count({ where: { estado: 'ACTIVA' } }),
      prisma.registroAcceso.count(),
    ])

    return {
      productos,
      clientes,
      usuarios,
      secuencias,
      ventas,
      facturas,
      movimientos_stock,
      factura_eventos,
      sesiones,
      registros_acceso,
    }
  },

  /**
   * Monitoreo general del sistema: salud de BD, métricas de usuarios,
   * sesiones activas/inactivas, alertas de seguridad e IPs recientes.
   */
  async getMonitoringOverview() {
    const startMs = Date.now()
    await syncExpiredSessions()
    const now = new Date()
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    const [
      counts,
      users,
      activeSessions,
      inactiveSessions24h,
      failedLogins24h,
      blockedEvents24h,
      recentIpsRaw,
      recentAccessLogs,
    ] = await Promise.all([
      this.getTableCounts(),
      prisma.usuario.findMany({
        select: { rol: true, activo: true, lockedUntil: true },
      }),
      prisma.sesion.count({ where: { estado: 'ACTIVA' } }),
      prisma.sesion.count({
        where: {
          estado: { in: ['CERRADA', 'EXPIRADA', 'REVOCADA'] },
          createdAt: { gte: last24h },
        },
      }),
      prisma.registroAcceso.count({
        where: { tipo: 'LOGIN_FALLIDO', createdAt: { gte: last24h } },
      }),
      prisma.registroAcceso.count({
        where: { tipo: 'CUENTA_BLOQUEADA', createdAt: { gte: last24h } },
      }),
      prisma.registroAcceso.findMany({
        where: { createdAt: { gte: last24h }, ipAddress: { not: null } },
        select: { ipAddress: true },
        distinct: ['ipAddress'],
      }),
      prisma.registroAcceso.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ])

    const dbLatencyMs = Math.max(1, Date.now() - startMs)

    return {
      dbConnected: true,
      dbLatencyMs,
      counts,
      usersSummary: {
        total: users.length,
        activos: users.filter((u) => u.activo).length,
        admins: users.filter((u) => u.rol === 'ADMIN' && u.activo).length,
        vendedores: users.filter((u) => u.rol === 'VENDEDOR' && u.activo).length,
        bloqueados: users.filter(
          (u) => u.lockedUntil !== null && u.lockedUntil > now
        ).length,
      },
      securitySummary: {
        activeSessions,
        inactiveSessions24h,
        failedLogins24h,
        blockedEvents24h,
        uniqueIps24h: recentIpsRaw.length,
      },
      recentAccessLogs,
    }
  },

  /**
   * Lista usuarios con conteo de sesiones activas.
   */
  async listUsers(filter?: {
    query?: string
    rol?: RolUsuario | 'TODOS'
  }): Promise<AdminUserItem[]> {
    await syncExpiredSessions()
    const query = filter?.query?.trim()

    const users = await prisma.usuario.findMany({
      where: {
        ...(filter?.rol && filter.rol !== 'TODOS' ? { rol: filter.rol } : {}),
        ...(query
          ? {
              OR: [
                { username: { contains: query, mode: 'insensitive' } },
                { nombre: { contains: query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        _count: {
          select: {
            sesiones: { where: { estado: 'ACTIVA' } },
          },
        },
      },
      orderBy: [{ rol: 'asc' }, { createdAt: 'desc' }],
    })

    const now = new Date()
    return users.map((u) => ({
      id: u.id,
      username: u.username,
      nombre: u.nombre,
      rol: u.rol,
      activo: u.activo,
      failedLoginAttempts: u.failedLoginAttempts,
      lockedUntil: u.lockedUntil,
      isLocked: u.lockedUntil !== null && u.lockedUntil > now,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      activeSessionsCount: u._count.sesiones,
    }))
  },

  /**
   * Crea un nuevo usuario con rol ADMIN o VENDEDOR.
   */
  async createUser(rawInput: unknown) {
    const input = CreateUserSchema.parse(rawInput)
    const passwordHash = await hashPassword(input.password)

    try {
      return await prisma.usuario.create({
        data: {
          username: input.username,
          nombre: input.nombre,
          passwordHash,
          rol: input.rol,
          activo: input.activo,
        },
        select: {
          id: true,
          username: true,
          nombre: true,
          rol: true,
          activo: true,
          createdAt: true,
        },
      })
    } catch (err) {
      if (isPrismaUniqueError(err, 'username')) {
        throw new AppError(
          'USUARIO_DUPLICADO',
          `El nombre de usuario "${input.username}" ya está registrado.`
        )
      }
      throw err
    }
  },

  /**
   * Actualiza nombre, rol y estado activo de un usuario.
   * Impide auto-desactivarse o eliminar el último ADMIN activo.
   */
  async updateUser(rawInput: unknown, actingAdminId: string) {
    const input = UpdateUserSchema.parse(rawInput)

    const existing = await prisma.usuario.findUnique({
      where: { id: input.id },
    })
    if (!existing) {
      throw new AppError('USUARIO_NO_ENCONTRADO', 'El usuario no existe.')
    }

    if (input.id === actingAdminId && !input.activo) {
      throw new AppError(
        'OPERACION_NO_PERMITIDA',
        'No puedes desactivar tu propia cuenta mientras estás conectado.'
      )
    }

    if (input.id === actingAdminId && input.rol !== 'ADMIN') {
      throw new AppError(
        'OPERACION_NO_PERMITIDA',
        'No puedes quitarte el rol de administrador a ti mismo.'
      )
    }

    await assertNotRemovingLastActiveAdmin(input.id, input.rol, input.activo)

    const now = new Date()
    return prisma.$transaction(async (tx) => {
      const updated = await tx.usuario.update({
        where: { id: input.id },
        data: {
          nombre: input.nombre,
          rol: input.rol,
          activo: input.activo,
        },
        select: {
          id: true,
          username: true,
          nombre: true,
          rol: true,
          activo: true,
        },
      })

      if (!input.activo) {
        await tx.sesion.updateMany({
          where: { usuarioId: input.id, estado: 'ACTIVA' },
          data: {
            estado: 'REVOCADA',
            closedAt: now,
            revokedById: actingAdminId,
          },
        })
      }

      return updated
    })
  },

  /**
   * Desbloquea manualmente una cuenta bloqueada por intentos fallidos.
   */
  async unlockUser(userId: string) {
    const existing = await prisma.usuario.findUnique({ where: { id: userId } })
    if (!existing) {
      throw new AppError('USUARIO_NO_ENCONTRADO', 'El usuario no existe.')
    }

    return prisma.usuario.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
      select: { id: true, username: true },
    })
  },

  /**
   * Cambia la contraseña de un usuario y revoca sus sesiones activas.
   */
  async resetUserPassword(rawInput: unknown, actingAdminId: string) {
    const input = ResetUserPasswordSchema.parse(rawInput)
    const existing = await prisma.usuario.findUnique({
      where: { id: input.id },
    })
    if (!existing) {
      throw new AppError('USUARIO_NO_ENCONTRADO', 'El usuario no existe.')
    }

    const passwordHash = await hashPassword(input.newPassword)
    const now = new Date()

    await prisma.$transaction(async (tx) => {
      await tx.usuario.update({
        where: { id: input.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      })

      if (input.id !== actingAdminId) {
        await tx.sesion.updateMany({
          where: { usuarioId: input.id, estado: 'ACTIVA' },
          data: {
            estado: 'REVOCADA',
            closedAt: now,
            revokedById: actingAdminId,
          },
        })
      }
    })
  },

  /**
   * Lista sesiones activas o inactivas con IP y User-Agent.
   */
  async listSessions(filter?: {
    estado?: 'ACTIVA' | 'INACTIVA' | 'TODAS'
    query?: string
    limit?: number
  }): Promise<AdminSessionItem[]> {
    await syncExpiredSessions()

    const estadoFilter = filter?.estado ?? 'TODAS'
    const query = filter?.query?.trim()

    const whereEstado =
      estadoFilter === 'ACTIVA'
        ? { estado: 'ACTIVA' as const }
        : estadoFilter === 'INACTIVA'
          ? { estado: { in: ['CERRADA', 'EXPIRADA', 'REVOCADA'] as EstadoSesion[] } }
          : {}

    const sessions = await prisma.sesion.findMany({
      where: {
        ...whereEstado,
        ...(query
          ? {
              OR: [
                { ipAddress: { contains: query, mode: 'insensitive' } },
                { usuario: { username: { contains: query, mode: 'insensitive' } } },
                { usuario: { nombre: { contains: query, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        usuario: {
          select: {
            username: true,
            nombre: true,
            rol: true,
          },
        },
      },
      orderBy: [{ estado: 'asc' }, { lastActivityAt: 'desc' }],
      take: filter?.limit ?? 100,
    })

    return sessions.map((s) => ({
      id: s.id,
      usuarioId: s.usuarioId,
      username: s.usuario.username,
      nombre: s.usuario.nombre,
      rol: s.usuario.rol,
      estado: s.estado,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      lastActivityAt: s.lastActivityAt,
      expiresAt: s.expiresAt,
      closedAt: s.closedAt,
      createdAt: s.createdAt,
    }))
  },

  /**
   * Revoca una sesión activa en vivo desde el panel de administración.
   */
  async revokeSessionById(
    sessionId: string,
    actingAdminId: string,
    currentSessionId: string
  ) {
    if (sessionId === currentSessionId) {
      throw new AppError(
        'OPERACION_NO_PERMITIDA',
        'No puedes revocar tu propia sesión actual desde aquí. Usa "Cerrar sesión".'
      )
    }

    const session = await prisma.sesion.findUnique({
      where: { id: sessionId },
      include: { usuario: { select: { id: true, username: true } } },
    })

    if (!session) {
      throw new AppError('SESION_NO_ENCONTRADA', 'La sesión no existe.')
    }

    if (session.estado !== 'ACTIVA') {
      return
    }

    const now = new Date()
    await prisma.$transaction([
      prisma.sesion.update({
        where: { id: session.id },
        data: {
          estado: 'REVOCADA',
          closedAt: now,
          revokedById: actingAdminId,
        },
      }),
      prisma.registroAcceso.create({
        data: {
          usuarioId: session.usuario.id,
          usernameIntentado: session.usuario.username,
          tipo: 'SESION_REVOCADA',
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          detalle: 'Sesión revocada manualmente por administrador',
        },
      }),
    ])
  },

  /**
   * Lista registros de acceso e IPs para auditoría de seguridad.
   */
  async listAccessLogs(filter?: {
    tipo?: TipoEventoAcceso | 'TODOS'
    ip?: string
    limit?: number
  }): Promise<AdminAccessLogItem[]> {
    const ip = filter?.ip?.trim()
    return prisma.registroAcceso.findMany({
      where: {
        ...(filter?.tipo && filter.tipo !== 'TODOS'
          ? { tipo: filter.tipo }
          : {}),
        ...(ip
          ? {
              OR: [
                { ipAddress: { contains: ip, mode: 'insensitive' } },
                { usernameIntentado: { contains: ip, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: filter?.limit ?? 100,
    })
  },

  /**
   * Consulta registros de cualquier tabla del sistema para la sección de Gestión de Tablas.
   */
  async listTableRecords(table: AdminTableKey, query?: string) {
    const q = query?.trim() ?? ''

    switch (table) {
      case 'productos':
        return prisma.producto.findMany({
          where: q
            ? {
                OR: [
                  { nombre: { contains: q, mode: 'insensitive' } },
                  { sku: { contains: q, mode: 'insensitive' } },
                ],
              }
            : undefined,
          orderBy: { updatedAt: 'desc' },
          take: 100,
        })

      case 'clientes':
        return prisma.cliente.findMany({
          where: q
            ? {
                OR: [
                  { razonSocial: { contains: q, mode: 'insensitive' } },
                  { rut: { contains: q, mode: 'insensitive' } },
                  { comuna: { contains: q, mode: 'insensitive' } },
                ],
              }
            : undefined,
          orderBy: { updatedAt: 'desc' },
          take: 100,
        })

      case 'usuarios':
        return this.listUsers({ query: q })

      case 'secuencias':
        return prisma.secuencia.findMany({
          where: q
            ? { clave: { contains: q, mode: 'insensitive' } }
            : undefined,
          orderBy: { clave: 'asc' },
        })

      case 'ventas':
        return prisma.venta.findMany({
          where: q
            ? {
                OR: [
                  { numeroInterno: { contains: q, mode: 'insensitive' } },
                  {
                    cliente: {
                      razonSocial: { contains: q, mode: 'insensitive' },
                    },
                  },
                ],
              }
            : undefined,
          include: {
            cliente: { select: { rut: true, razonSocial: true } },
            factura: { select: { id: true, folioSimulado: true, estado: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 80,
        })

      case 'facturas':
        return prisma.factura.findMany({
          where: q
            ? {
                OR: [
                  { rutReceptor: { contains: q, mode: 'insensitive' } },
                  { razonSocial: { contains: q, mode: 'insensitive' } },
                ],
              }
            : undefined,
          orderBy: { createdAt: 'desc' },
          take: 80,
        })

      case 'movimientos_stock':
        return prisma.movimientoStock.findMany({
          where: q
            ? {
                OR: [
                  { motivo: { contains: q, mode: 'insensitive' } },
                  {
                    producto: { nombre: { contains: q, mode: 'insensitive' } },
                  },
                ],
              }
            : undefined,
          include: {
            producto: { select: { sku: true, nombre: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 80,
        })

      case 'factura_eventos':
        return prisma.facturaEvento.findMany({
          where: q
            ? {
                OR: [
                  { codigo: { contains: q, mode: 'insensitive' } },
                  { mensaje: { contains: q, mode: 'insensitive' } },
                ],
              }
            : undefined,
          include: {
            factura: { select: { folioSimulado: true, tipoDocumento: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 80,
        })
    }
  },

  /**
   * Actualiza de forma segura el contador de una secuencia del sistema.
   */
  async updateSequence(rawInput: unknown) {
    const input = UpdateSequenceSchema.parse(rawInput)
    const seq = await prisma.secuencia.findUnique({
      where: { clave: input.clave },
    })

    if (!seq) {
      throw new AppError(
        'VALIDATION_ERROR',
        `La secuencia "${input.clave}" no existe.`
      )
    }

    if (BigInt(input.valor) < seq.valor) {
      throw new AppError(
        'OPERACION_NO_PERMITIDA',
        `No puedes retroceder la secuencia "${input.clave}" por debajo de su valor actual (${seq.valor.toString()}).`
      )
    }

    return prisma.secuencia.update({
      where: { clave: input.clave },
      data: { valor: BigInt(input.valor) },
    })
  },

  /**
   * Permite al administrador anular una factura emitida o pendiente desde Gestión de Tablas.
   */
  async cancelInvoice(facturaId: string, actingAdminUsername: string) {
    const factura = await prisma.factura.findUnique({
      where: { id: facturaId },
    })

    if (!factura) {
      throw new AppError('FACTURA_NO_ENCONTRADA', 'La factura no existe.')
    }

    if (factura.estado === 'ANULADA') {
      throw new AppError(
        'FACTURA_ESTADO_INVALIDO',
        'La factura ya se encuentra anulada.'
      )
    }

    const previousEstado: EstadoFactura = factura.estado
    await prisma.$transaction([
      prisma.factura.update({
        where: { id: facturaId },
        data: { estado: 'ANULADA' },
      }),
      prisma.facturaEvento.create({
        data: {
          facturaId,
          tipo: 'EMISION_RECHAZADA',
          estadoAnterior: previousEstado,
          estadoNuevo: 'ANULADA',
          codigo: 'ADMIN_ANULACION',
          mensaje: `Anulada administrativamente por ${actingAdminUsername}`,
        },
      }),
    ])
  },
}
