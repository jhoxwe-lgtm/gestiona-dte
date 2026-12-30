import type { RolUsuario } from '@/generated/prisma/enums'
import { prisma } from '@/lib/db'
import { AppError } from '@/lib/errors'
import { verifyDummyPassword, verifyPassword } from '../domain/password'
import {
  computeSessionExpiry,
  generateSessionToken,
  getRemainingLockoutMinutes,
  hashSessionToken,
  isAccountLocked,
  isSessionExpired,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  shouldTouchSession,
} from '../domain/session.rules'
import { LoginSchema } from '../schemas/auth.schema'

export interface AuthenticatedUser {
  id: string
  username: string
  nombre: string
  rol: RolUsuario
}

export interface SessionInfo {
  sessionId: string
  expiresAt: Date
  user: AuthenticatedUser
}

async function logAccessEvent(input: {
  usuarioId?: string | null
  usernameIntentado: string
  tipo:
    | 'LOGIN_EXITOSO'
    | 'LOGIN_FALLIDO'
    | 'CUENTA_BLOQUEADA'
    | 'LOGOUT'
    | 'SESION_REVOCADA'
  ipAddress?: string | null
  userAgent?: string | null
  detalle?: string | null
}): Promise<void> {
  await prisma.registroAcceso
    .create({
      data: {
        usuarioId: input.usuarioId ?? null,
        usernameIntentado: input.usernameIntentado.slice(0, 60),
        tipo: input.tipo,
        ipAddress: input.ipAddress?.slice(0, 64) ?? null,
        userAgent: input.userAgent?.slice(0, 255) ?? null,
        detalle: input.detalle?.slice(0, 255) ?? null,
      },
    })
    .catch(() => undefined)
}

export const AuthService = {
  /**
   * Autentica por usuario y contraseña, aplica bloqueo temporal por fuerza bruta
   * (5 intentos / 5 min), registra el intento con IP y crea una nueva sesión
   * en PostgreSQL con expiración por inactividad de 10 minutos.
   */
  async authenticate(input: {
    username: string
    password: string
    userAgent?: string | null
    ipAddress?: string | null
  }): Promise<{ token: string; expiresAt: Date; user: AuthenticatedUser }> {
    const parsed = LoginSchema.parse({
      username: input.username,
      password: input.password,
    })

    const now = new Date()
    const ipAddress = input.ipAddress?.slice(0, 64) ?? null
    const userAgent = input.userAgent?.slice(0, 255) ?? null

    const user = await prisma.usuario.findUnique({
      where: { username: parsed.username },
    })

    if (!user || !user.activo) {
      await verifyDummyPassword(parsed.password)
      await logAccessEvent({
        usuarioId: user?.id ?? null,
        usernameIntentado: parsed.username,
        tipo: 'LOGIN_FALLIDO',
        ipAddress,
        userAgent,
        detalle: !user ? 'Usuario no encontrado' : 'Usuario inactivo',
      })
      throw new AppError(
        'CREDENCIALES_INVALIDAS',
        'Usuario o contraseña incorrectos.'
      )
    }

    if (isAccountLocked(user.lockedUntil, now)) {
      const minutes = getRemainingLockoutMinutes(user.lockedUntil!, now)
      await logAccessEvent({
        usuarioId: user.id,
        usernameIntentado: parsed.username,
        tipo: 'CUENTA_BLOQUEADA',
        ipAddress,
        userAgent,
        detalle: `Intento durante bloqueo (${minutes} min restantes)`,
      })
      throw new AppError(
        'CUENTA_BLOQUEADA',
        `Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intenta nuevamente en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`
      )
    }

    const passwordValid = await verifyPassword(parsed.password, user.passwordHash)
    if (!passwordValid) {
      const nextAttempts = user.failedLoginAttempts + 1
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS

      await prisma.usuario.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock
            ? new Date(now.getTime() + LOCKOUT_DURATION_MS)
            : null,
        },
      })

      await logAccessEvent({
        usuarioId: user.id,
        usernameIntentado: parsed.username,
        tipo: shouldLock ? 'CUENTA_BLOQUEADA' : 'LOGIN_FALLIDO',
        ipAddress,
        userAgent,
        detalle: shouldLock
          ? 'Cuenta bloqueada por 5 intentos fallidos'
          : `Contraseña incorrecta (intento ${nextAttempts}/${MAX_FAILED_ATTEMPTS})`,
      })

      if (shouldLock) {
        throw new AppError(
          'CUENTA_BLOQUEADA',
          'Superaste el máximo de intentos fallidos. Cuenta bloqueada por 5 minutos.'
        )
      }

      throw new AppError(
        'CREDENCIALES_INVALIDAS',
        'Usuario o contraseña incorrectos.'
      )
    }

    const token = generateSessionToken()
    const tokenHash = hashSessionToken(token)
    const expiresAt = computeSessionExpiry(now)

    await prisma.$transaction(async (tx) => {
      await tx.sesion.updateMany({
        where: {
          usuarioId: user.id,
          estado: 'ACTIVA',
          expiresAt: { lte: now },
        },
        data: {
          estado: 'EXPIRADA',
          closedAt: now,
        },
      })

      await tx.usuario.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: now,
        },
      })

      await tx.sesion.create({
        data: {
          usuarioId: user.id,
          tokenHash,
          estado: 'ACTIVA',
          ipAddress,
          lastActivityAt: now,
          expiresAt,
          userAgent,
        },
      })

      await tx.registroAcceso.create({
        data: {
          usuarioId: user.id,
          usernameIntentado: user.username,
          tipo: 'LOGIN_EXITOSO',
          ipAddress,
          userAgent,
          detalle: `Inicio de sesión (${user.rol})`,
        },
      })
    })

    return {
      token,
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        nombre: user.nombre,
        rol: user.rol,
      },
    }
  },

  /**
   * Valida un token de sesión contra PostgreSQL y aplica expiración estricta
   * tras 10 minutos de inactividad, preservando el historial de sesiones.
   */
  async validateSession(
    token: string,
    options: { touch?: boolean; forceTouch?: boolean } = {}
  ): Promise<SessionInfo | null> {
    if (!token) return null

    const tokenHash = hashSessionToken(token)
    const now = new Date()

    const session = await prisma.sesion.findUnique({
      where: { tokenHash },
      include: {
        usuario: {
          select: {
            id: true,
            username: true,
            nombre: true,
            rol: true,
            activo: true,
          },
        },
      },
    })

    if (!session || session.estado !== 'ACTIVA') return null

    if (!session.usuario.activo || isSessionExpired(session.expiresAt, now)) {
      await prisma.sesion
        .update({
          where: { id: session.id },
          data: {
            estado: !session.usuario.activo ? 'REVOCADA' : 'EXPIRADA',
            closedAt: now,
          },
        })
        .catch(() => undefined)
      return null
    }

    let expiresAt = session.expiresAt
    const shouldUpdate =
      options.forceTouch ||
      (options.touch !== false && shouldTouchSession(session.lastActivityAt, now))

    if (shouldUpdate) {
      expiresAt = computeSessionExpiry(now)
      await prisma.sesion.update({
        where: { id: session.id },
        data: {
          lastActivityAt: now,
          expiresAt,
        },
      })
    }

    return {
      sessionId: session.id,
      expiresAt,
      user: {
        id: session.usuario.id,
        username: session.usuario.username,
        nombre: session.usuario.nombre,
        rol: session.usuario.rol,
      },
    }
  },

  /**
   * Revoca una sesión activa en la base de datos preservando su historial.
   */
  async revokeSession(
    token: string,
    context?: { ipAddress?: string | null; userAgent?: string | null }
  ): Promise<void> {
    if (!token) return
    const tokenHash = hashSessionToken(token)
    const now = new Date()

    const session = await prisma.sesion.findUnique({
      where: { tokenHash },
      include: {
        usuario: { select: { id: true, username: true } },
      },
    })

    if (!session || session.estado !== 'ACTIVA') return

    await prisma.sesion.update({
      where: { id: session.id },
      data: {
        estado: 'CERRADA',
        closedAt: now,
      },
    })

    await logAccessEvent({
      usuarioId: session.usuario.id,
      usernameIntentado: session.usuario.username,
      tipo: 'LOGOUT',
      ipAddress: context?.ipAddress ?? session.ipAddress,
      userAgent: context?.userAgent ?? session.userAgent,
      detalle: 'Cierre de sesión voluntario',
    })
  },
}
