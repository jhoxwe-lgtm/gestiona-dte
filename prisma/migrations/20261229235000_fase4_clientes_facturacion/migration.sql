-- Fase 4: Restricciones CHECK y triggers de inmutabilidad para clientes y facturación

-- 1. Restricción de formato de RUT normalizado en clientes
ALTER TABLE "clientes"
  ADD CONSTRAINT "clientes_rut_formato_check"
    CHECK ("rut" ~ '^[0-9]{1,8}-[0-9K]$');

-- 2. Restricciones CHECK en facturas
ALTER TABLE "facturas"
  ADD CONSTRAINT "facturas_montos_no_negativos_check"
    CHECK ("neto" >= 0 AND "iva" >= 0 AND "exento" >= 0 AND "total" >= 0),
  ADD CONSTRAINT "facturas_total_cuadra_check"
    CHECK ("total" = "neto" + "iva" + "exento"),
  ADD CONSTRAINT "facturas_folio_positivo_check"
    CHECK ("folio_simulado" IS NULL OR "folio_simulado" > 0),
  ADD CONSTRAINT "facturas_emitida_campos_check"
    CHECK (
      "estado" <> 'EMITIDA' OR (
        "folio_simulado" IS NOT NULL
        AND "fecha_emision_efectiva" IS NOT NULL
        AND "fecha_aceptacion" IS NOT NULL
      )
    ),
  ADD CONSTRAINT "facturas_folio_solo_emitida_check"
    CHECK ("folio_simulado" IS NULL OR "estado" IN ('EMITIDA', 'ANULADA'));

-- 3. Restricciones CHECK en factura_detalles
ALTER TABLE "factura_detalles"
  ADD CONSTRAINT "factura_detalles_cantidad_check"
    CHECK ("cantidad" > 0),
  ADD CONSTRAINT "factura_detalles_montos_no_negativos_check"
    CHECK ("precio_unitario" >= 0 AND "neto" >= 0 AND "iva" >= 0 AND "exento" >= 0 AND "total" >= 0),
  ADD CONSTRAINT "factura_detalles_total_cuadra_check"
    CHECK ("total" = "neto" + "iva" + "exento");

-- 4. Trigger: prohibir DELETE en facturas
CREATE OR REPLACE FUNCTION fn_facturas_no_delete()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'No se permite eliminar facturas (id=%).', OLD."id";
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "facturas_no_delete"
  BEFORE DELETE ON "facturas"
  FOR EACH ROW
  EXECUTE FUNCTION fn_facturas_no_delete();

-- 5. Trigger: prohibir DELETE en factura_detalles
CREATE OR REPLACE FUNCTION fn_factura_detalles_no_delete()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'No se permite eliminar líneas de factura (id=%).', OLD."id";
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "factura_detalles_no_delete"
  BEFORE DELETE ON "factura_detalles"
  FOR EACH ROW
  EXECUTE FUNCTION fn_factura_detalles_no_delete();

-- 6. Trigger: proteger facturas EMITIDA contra modificaciones históricas
CREATE OR REPLACE FUNCTION fn_factura_emitida_protegida()
RETURNS trigger AS $$
BEGIN
  IF OLD."estado" = 'EMITIDA' THEN
    IF NEW."estado" NOT IN ('EMITIDA', 'ANULADA') THEN
      RAISE EXCEPTION 'Una factura EMITIDA no puede cambiar a estado %.', NEW."estado";
    END IF;
    IF NEW."folio_simulado" IS DISTINCT FROM OLD."folio_simulado"
      OR NEW."tipo_documento" IS DISTINCT FROM OLD."tipo_documento"
      OR NEW."cliente_id" IS DISTINCT FROM OLD."cliente_id"
      OR NEW."rut_receptor" IS DISTINCT FROM OLD."rut_receptor"
      OR NEW."razon_social" IS DISTINCT FROM OLD."razon_social"
      OR NEW."giro" IS DISTINCT FROM OLD."giro"
      OR NEW."direccion" IS DISTINCT FROM OLD."direccion"
      OR NEW."comuna" IS DISTINCT FROM OLD."comuna"
      OR NEW."correo" IS DISTINCT FROM OLD."correo"
      OR NEW."telefono" IS DISTINCT FROM OLD."telefono"
      OR NEW."emisor_rut" IS DISTINCT FROM OLD."emisor_rut"
      OR NEW."emisor_razon_social" IS DISTINCT FROM OLD."emisor_razon_social"
      OR NEW."emisor_giro" IS DISTINCT FROM OLD."emisor_giro"
      OR NEW."emisor_direccion" IS DISTINCT FROM OLD."emisor_direccion"
      OR NEW."emisor_comuna" IS DISTINCT FROM OLD."emisor_comuna"
      OR NEW."emisor_correo" IS DISTINCT FROM OLD."emisor_correo"
      OR NEW."neto" IS DISTINCT FROM OLD."neto"
      OR NEW."iva" IS DISTINCT FROM OLD."iva"
      OR NEW."exento" IS DISTINCT FROM OLD."exento"
      OR NEW."total" IS DISTINCT FROM OLD."total"
      OR NEW."fecha_solicitud" IS DISTINCT FROM OLD."fecha_solicitud"
      OR NEW."fecha_aceptacion" IS DISTINCT FROM OLD."fecha_aceptacion"
      OR NEW."fecha_emision_efectiva" IS DISTINCT FROM OLD."fecha_emision_efectiva"
      OR NEW."idempotency_key" IS DISTINCT FROM OLD."idempotency_key"
      OR NEW."proveedor" IS DISTINCT FROM OLD."proveedor"
      OR NEW."proveedor_documento_id" IS DISTINCT FROM OLD."proveedor_documento_id"
    THEN
      RAISE EXCEPTION 'Una factura EMITIDA es inmutable en sus datos históricos (id=%).', OLD."id";
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "factura_emitida_protegida"
  BEFORE UPDATE ON "facturas"
  FOR EACH ROW
  EXECUTE FUNCTION fn_factura_emitida_protegida();

-- 7. Trigger: proteger factura_detalles cuando la factura padre está EMITIDA
CREATE OR REPLACE FUNCTION fn_factura_detalles_emitida_protegida()
RETURNS trigger AS $$
DECLARE
  f_estado "EstadoFactura";
BEGIN
  SELECT "estado" INTO f_estado
  FROM "facturas"
  WHERE "id" = COALESCE(NEW."factura_id", OLD."factura_id");

  IF f_estado = 'EMITIDA' THEN
    RAISE EXCEPTION 'No se pueden modificar ni agregar detalles a una factura EMITIDA.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "factura_detalles_emitida_protegida"
  BEFORE INSERT OR UPDATE OR DELETE ON "factura_detalles"
  FOR EACH ROW
  EXECUTE FUNCTION fn_factura_detalles_emitida_protegida();

-- 8. Trigger: factura_eventos append-only
CREATE OR REPLACE FUNCTION fn_factura_eventos_append_only()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La tabla factura_eventos es de solo anexado (append-only).';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "factura_eventos_append_only"
  BEFORE UPDATE OR DELETE ON "factura_eventos"
  FOR EACH ROW
  EXECUTE FUNCTION fn_factura_eventos_append_only();
