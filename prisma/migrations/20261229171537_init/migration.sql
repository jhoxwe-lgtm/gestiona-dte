-- CreateEnum
CREATE TYPE "TipoIva" AS ENUM ('AFECTO', 'EXENTO');

-- CreateEnum
CREATE TYPE "EstadoVenta" AS ENUM ('BORRADOR', 'CONFIRMADA', 'FACTURADA');

-- CreateEnum
CREATE TYPE "OrigenVenta" AS ENUM ('POS', 'FACTURACION_DIRECTA');

-- CreateEnum
CREATE TYPE "EstadoFactura" AS ENUM ('PENDIENTE', 'EMITIDA', 'RECHAZADA', 'ANULADA');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('FACTURA_AFECTA', 'FACTURA_EXENTA', 'NOTA_CREDITO');

-- CreateEnum
CREATE TYPE "TipoMovimientoStock" AS ENUM ('ENTRADA', 'SALIDA', 'AJUSTE', 'REVERSA');

-- CreateEnum
CREATE TYPE "TipoEventoFactura" AS ENUM ('CREADA', 'EMISION_INICIADA', 'EMISION_ACEPTADA', 'EMISION_RECHAZADA', 'REINTENTO_SOLICITADO', 'PDF_GENERADO', 'PDF_ERROR');

-- CreateTable
CREATE TABLE "clientes" (
    "id" UUID NOT NULL,
    "rut" VARCHAR(12) NOT NULL,
    "razon_social" VARCHAR(200) NOT NULL,
    "giro" VARCHAR(200) NOT NULL,
    "direccion" VARCHAR(300) NOT NULL,
    "comuna" VARCHAR(100) NOT NULL,
    "correo" VARCHAR(254) NOT NULL,
    "telefono" VARCHAR(30),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productos" (
    "id" UUID NOT NULL,
    "sku" VARCHAR(50),
    "nombre" VARCHAR(200) NOT NULL,
    "descripcion" TEXT,
    "precio_venta" INTEGER NOT NULL,
    "tipo_iva" "TipoIva" NOT NULL,
    "stock_actual" INTEGER NOT NULL DEFAULT 0,
    "stock_minimo" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "productos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "secuencias" (
    "clave" VARCHAR(40) NOT NULL,
    "valor" BIGINT NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "secuencias_pkey" PRIMARY KEY ("clave")
);

-- CreateTable
CREATE TABLE "ventas" (
    "id" UUID NOT NULL,
    "numero_interno" VARCHAR(20) NOT NULL,
    "estado" "EstadoVenta" NOT NULL DEFAULT 'CONFIRMADA',
    "origen" "OrigenVenta" NOT NULL,
    "cliente_id" UUID,
    "factura_id" UUID,
    "idempotency_key" UUID NOT NULL,
    "neto" INTEGER NOT NULL,
    "iva" INTEGER NOT NULL,
    "exento" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "fecha" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ventas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venta_detalles" (
    "id" UUID NOT NULL,
    "venta_id" UUID NOT NULL,
    "producto_id" UUID,
    "nombre_producto" VARCHAR(200) NOT NULL,
    "sku" VARCHAR(50),
    "cantidad" INTEGER NOT NULL,
    "precio_unitario" INTEGER NOT NULL,
    "tipo_iva" "TipoIva" NOT NULL,
    "neto" INTEGER NOT NULL,
    "iva" INTEGER NOT NULL,
    "exento" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,

    CONSTRAINT "venta_detalles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facturas" (
    "id" UUID NOT NULL,
    "folio_simulado" INTEGER,
    "tipo_documento" "TipoDocumento" NOT NULL,
    "estado" "EstadoFactura" NOT NULL DEFAULT 'PENDIENTE',
    "cliente_id" UUID,
    "rut_receptor" VARCHAR(12) NOT NULL,
    "razon_social" VARCHAR(200) NOT NULL,
    "giro" VARCHAR(200) NOT NULL,
    "direccion" VARCHAR(300) NOT NULL,
    "comuna" VARCHAR(100) NOT NULL,
    "emisor_rut" VARCHAR(12) NOT NULL,
    "emisor_razon_social" VARCHAR(200) NOT NULL,
    "emisor_giro" VARCHAR(200) NOT NULL,
    "emisor_direccion" VARCHAR(300) NOT NULL,
    "emisor_comuna" VARCHAR(100) NOT NULL,
    "emisor_correo" VARCHAR(254) NOT NULL,
    "correo" VARCHAR(254),
    "telefono" VARCHAR(30),
    "neto" INTEGER NOT NULL,
    "iva" INTEGER NOT NULL,
    "exento" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "fecha_solicitud" TIMESTAMPTZ(3) NOT NULL,
    "fecha_aceptacion" TIMESTAMPTZ(3),
    "fecha_emision_efectiva" TIMESTAMPTZ(3),
    "idempotency_key" UUID NOT NULL,
    "documento_referencia_id" UUID,
    "creado_por" VARCHAR(100),
    "proveedor" VARCHAR(50) NOT NULL,
    "proveedor_documento_id" VARCHAR(255),
    "pdf_path" VARCHAR(500),
    "xml_path" VARCHAR(500),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "facturas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "factura_detalles" (
    "id" UUID NOT NULL,
    "factura_id" UUID NOT NULL,
    "producto_id" UUID,
    "venta_detalle_id" UUID,
    "nombre_producto" VARCHAR(200) NOT NULL,
    "sku" VARCHAR(50),
    "cantidad" INTEGER NOT NULL,
    "precio_unitario" INTEGER NOT NULL,
    "tipo_iva" "TipoIva" NOT NULL,
    "neto" INTEGER NOT NULL,
    "iva" INTEGER NOT NULL,
    "exento" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,

    CONSTRAINT "factura_detalles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_stock" (
    "id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "venta_id" UUID,
    "tipo_movimiento" "TipoMovimientoStock" NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "motivo" VARCHAR(300) NOT NULL,
    "idempotency_key" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "factura_eventos" (
    "id" UUID NOT NULL,
    "factura_id" UUID NOT NULL,
    "tipo" "TipoEventoFactura" NOT NULL,
    "estado_anterior" "EstadoFactura",
    "estado_nuevo" "EstadoFactura",
    "proveedor" VARCHAR(50),
    "codigo" VARCHAR(80),
    "mensaje" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "factura_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clientes_rut_key" ON "clientes"("rut");

-- CreateIndex
CREATE INDEX "clientes_razon_social_idx" ON "clientes"("razon_social");

-- CreateIndex
CREATE INDEX "clientes_activo_idx" ON "clientes"("activo");

-- CreateIndex
CREATE UNIQUE INDEX "productos_sku_key" ON "productos"("sku");

-- CreateIndex
CREATE INDEX "productos_nombre_idx" ON "productos"("nombre");

-- CreateIndex
CREATE INDEX "productos_activo_idx" ON "productos"("activo");

-- CreateIndex
CREATE INDEX "productos_activo_stock_actual_stock_minimo_idx" ON "productos"("activo", "stock_actual", "stock_minimo");

-- CreateIndex
CREATE UNIQUE INDEX "ventas_numero_interno_key" ON "ventas"("numero_interno");

-- CreateIndex
CREATE UNIQUE INDEX "ventas_idempotency_key_key" ON "ventas"("idempotency_key");

-- CreateIndex
CREATE INDEX "ventas_estado_fecha_idx" ON "ventas"("estado", "fecha");

-- CreateIndex
CREATE INDEX "ventas_cliente_id_idx" ON "ventas"("cliente_id");

-- CreateIndex
CREATE INDEX "ventas_factura_id_idx" ON "ventas"("factura_id");

-- CreateIndex
CREATE INDEX "venta_detalles_venta_id_idx" ON "venta_detalles"("venta_id");

-- CreateIndex
CREATE INDEX "venta_detalles_producto_id_idx" ON "venta_detalles"("producto_id");

-- CreateIndex
CREATE UNIQUE INDEX "venta_detalles_venta_id_producto_id_key" ON "venta_detalles"("venta_id", "producto_id");

-- CreateIndex
CREATE UNIQUE INDEX "facturas_folio_simulado_key" ON "facturas"("folio_simulado");

-- CreateIndex
CREATE UNIQUE INDEX "facturas_idempotency_key_key" ON "facturas"("idempotency_key");

-- CreateIndex
CREATE INDEX "facturas_estado_fecha_emision_efectiva_idx" ON "facturas"("estado", "fecha_emision_efectiva");

-- CreateIndex
CREATE INDEX "facturas_rut_receptor_idx" ON "facturas"("rut_receptor");

-- CreateIndex
CREATE INDEX "facturas_cliente_id_idx" ON "facturas"("cliente_id");

-- CreateIndex
CREATE INDEX "facturas_documento_referencia_id_idx" ON "facturas"("documento_referencia_id");

-- CreateIndex
CREATE UNIQUE INDEX "factura_detalles_venta_detalle_id_key" ON "factura_detalles"("venta_detalle_id");

-- CreateIndex
CREATE INDEX "factura_detalles_factura_id_idx" ON "factura_detalles"("factura_id");

-- CreateIndex
CREATE INDEX "factura_detalles_producto_id_idx" ON "factura_detalles"("producto_id");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_stock_idempotency_key_key" ON "movimientos_stock"("idempotency_key");

-- CreateIndex
CREATE INDEX "movimientos_stock_producto_id_created_at_idx" ON "movimientos_stock"("producto_id", "created_at");

-- CreateIndex
CREATE INDEX "movimientos_stock_venta_id_idx" ON "movimientos_stock"("venta_id");

-- CreateIndex
CREATE INDEX "factura_eventos_factura_id_created_at_idx" ON "factura_eventos"("factura_id", "created_at");

-- AddForeignKey
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_factura_id_fkey" FOREIGN KEY ("factura_id") REFERENCES "facturas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venta_detalles" ADD CONSTRAINT "venta_detalles_venta_id_fkey" FOREIGN KEY ("venta_id") REFERENCES "ventas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venta_detalles" ADD CONSTRAINT "venta_detalles_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_documento_referencia_id_fkey" FOREIGN KEY ("documento_referencia_id") REFERENCES "facturas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factura_detalles" ADD CONSTRAINT "factura_detalles_factura_id_fkey" FOREIGN KEY ("factura_id") REFERENCES "facturas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factura_detalles" ADD CONSTRAINT "factura_detalles_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factura_detalles" ADD CONSTRAINT "factura_detalles_venta_detalle_id_fkey" FOREIGN KEY ("venta_detalle_id") REFERENCES "venta_detalles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_stock" ADD CONSTRAINT "movimientos_stock_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_stock" ADD CONSTRAINT "movimientos_stock_venta_id_fkey" FOREIGN KEY ("venta_id") REFERENCES "ventas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "factura_eventos" ADD CONSTRAINT "factura_eventos_factura_id_fkey" FOREIGN KEY ("factura_id") REFERENCES "facturas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
