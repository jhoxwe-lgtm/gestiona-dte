import { prisma } from '@/lib/db'
import { AppError, isPrismaUniqueError } from '@/lib/errors'
import { isLowStock } from '../domain/product.rules'
import {
  createProductSchema,
  toggleProductStatusSchema,
  updateProductSchema,
  type CreateProductInput,
  type ToggleProductStatusInput,
  type UpdateProductInput,
} from '../schemas/product.schema'

export interface ListProductsFilter {
  search?: string
  onlyLowStock?: boolean
  includeInactive?: boolean
}

export class ProductService {
  static async listProducts(filter: ListProductsFilter = {}) {
    const search = filter.search?.trim()
    const products = await prisma.producto.findMany({
      where: {
        ...(filter.includeInactive ? {} : { activo: true }),
        ...(search
          ? {
              OR: [
                { nombre: { contains: search, mode: 'insensitive' } },
                { sku: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ activo: 'desc' }, { nombre: 'asc' }],
    })

    if (filter.onlyLowStock) {
      return products.filter((p) => isLowStock(p.stockActual, p.stockMinimo))
    }

    return products
  }

  static async getProductById(id: string) {
    return prisma.producto.findUnique({ where: { id } })
  }

  static async createProduct(input: CreateProductInput) {
    const data = createProductSchema.parse(input)

    try {
      return await prisma.$transaction(async (tx) => {
        const created = await tx.producto.create({
          data: {
            nombre: data.nombre,
            sku: data.sku,
            descripcion: data.descripcion,
            precioVenta: data.precioVenta,
            tipoIva: data.tipoIva,
            stockActual: data.stockInicial,
            stockMinimo: data.stockMinimo,
          },
        })

        if (data.stockInicial > 0) {
          await tx.movimientoStock.create({
            data: {
              productoId: created.id,
              tipoMovimiento: 'ENTRADA',
              cantidad: data.stockInicial,
              motivo: 'Stock inicial al crear producto',
              idempotencyKey: `producto:${created.id}:entrada_inicial`,
            },
          })
        }

        return created
      })
    } catch (err) {
      if (isPrismaUniqueError(err, 'sku')) {
        throw new AppError(
          'SKU_DUPLICADO',
          `Ya existe un producto registrado con el SKU "${data.sku}".`,
          { sku: ['Este SKU ya está en uso.'] }
        )
      }
      throw err
    }
  }

  static async updateProduct(input: UpdateProductInput) {
    const data = updateProductSchema.parse(input)

    const existing = await prisma.producto.findUnique({
      where: { id: data.id },
      select: { id: true },
    })
    if (!existing) {
      throw new AppError('PRODUCTO_NO_ENCONTRADO', 'El producto no existe.')
    }

    try {
      return await prisma.producto.update({
        where: { id: data.id },
        data: {
          nombre: data.nombre,
          sku: data.sku,
          descripcion: data.descripcion,
          precioVenta: data.precioVenta,
          tipoIva: data.tipoIva,
          stockMinimo: data.stockMinimo,
        },
      })
    } catch (err) {
      if (isPrismaUniqueError(err, 'sku')) {
        throw new AppError(
          'SKU_DUPLICADO',
          `Ya existe otro producto con el SKU "${data.sku}".`,
          { sku: ['Este SKU ya está en uso.'] }
        )
      }
      throw err
    }
  }

  static async setProductActive(input: ToggleProductStatusInput) {
    const data = toggleProductStatusSchema.parse(input)

    const existing = await prisma.producto.findUnique({
      where: { id: data.id },
      select: { id: true },
    })
    if (!existing) {
      throw new AppError('PRODUCTO_NO_ENCONTRADO', 'El producto no existe.')
    }

    return prisma.producto.update({
      where: { id: data.id },
      data: { activo: data.activo },
    })
  }
}
