import { prisma } from '@/lib/db'
import { AppError, isPrismaUniqueError } from '@/lib/errors'
import { normalizeRut } from '@/lib/rut'
import {
  createCustomerSchema,
  toggleCustomerStatusSchema,
  updateCustomerSchema,
  type CreateCustomerInput,
  type ToggleCustomerStatusInput,
  type UpdateCustomerInput,
} from '../schemas/customer.schema'

export interface ListCustomersFilter {
  search?: string
  includeInactive?: boolean
}

export class CustomerService {
  static async listCustomers(filter: ListCustomersFilter = {}) {
    const search = filter.search?.trim()
    const normalizedSearch = search ? normalizeRut(search) : ''

    return prisma.cliente.findMany({
      where: {
        ...(filter.includeInactive ? {} : { activo: true }),
        ...(search
          ? {
              OR: [
                { razonSocial: { contains: search, mode: 'insensitive' } },
                { rut: { contains: search, mode: 'insensitive' } },
                ...(normalizedSearch
                  ? [{ rut: { contains: normalizedSearch, mode: 'insensitive' as const } }]
                  : []),
              ],
            }
          : {}),
      },
      orderBy: [{ activo: 'desc' }, { razonSocial: 'asc' }],
    })
  }

  static async findByRut(rawRut: string) {
    const normalized = normalizeRut(rawRut)
    if (!normalized) return null
    return prisma.cliente.findUnique({ where: { rut: normalized } })
  }

  static async getCustomerById(id: string) {
    return prisma.cliente.findUnique({ where: { id } })
  }

  static async createCustomer(input: CreateCustomerInput) {
    const data = createCustomerSchema.parse(input)

    try {
      return await prisma.cliente.create({
        data: {
          rut: data.rut,
          razonSocial: data.razonSocial,
          giro: data.giro,
          direccion: data.direccion,
          comuna: data.comuna,
          correo: data.correo,
          telefono: data.telefono,
        },
      })
    } catch (err) {
      if (isPrismaUniqueError(err, 'rut')) {
        throw new AppError(
          'RUT_DUPLICADO',
          `Ya existe un cliente registrado con el RUT ${data.rut}.`,
          { rut: ['Este RUT ya está registrado.'] }
        )
      }
      throw err
    }
  }

  static async updateCustomer(input: UpdateCustomerInput) {
    const data = updateCustomerSchema.parse(input)

    const existing = await prisma.cliente.findUnique({
      where: { id: data.id },
      select: { id: true },
    })
    if (!existing) {
      throw new AppError('CLIENTE_NO_ENCONTRADO', 'El cliente no existe.')
    }

    try {
      return await prisma.cliente.update({
        where: { id: data.id },
        data: {
          rut: data.rut,
          razonSocial: data.razonSocial,
          giro: data.giro,
          direccion: data.direccion,
          comuna: data.comuna,
          correo: data.correo,
          telefono: data.telefono,
        },
      })
    } catch (err) {
      if (isPrismaUniqueError(err, 'rut')) {
        throw new AppError(
          'RUT_DUPLICADO',
          `Ya existe otro cliente registrado con el RUT ${data.rut}.`,
          { rut: ['Este RUT ya está registrado.'] }
        )
      }
      throw err
    }
  }

  static async setCustomerActive(input: ToggleCustomerStatusInput) {
    const data = toggleCustomerStatusSchema.parse(input)

    const existing = await prisma.cliente.findUnique({
      where: { id: data.id },
      select: { id: true },
    })
    if (!existing) {
      throw new AppError('CLIENTE_NO_ENCONTRADO', 'El cliente no existe.')
    }

    return prisma.cliente.update({
      where: { id: data.id },
      data: { activo: data.activo },
    })
  }
}
