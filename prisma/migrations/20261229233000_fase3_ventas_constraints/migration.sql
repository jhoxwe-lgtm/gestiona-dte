-- Restricciones CHECK para ventas y venta_detalles (Fase 3)
ALTER TABLE "ventas"
  ADD CONSTRAINT "ventas_montos_no_negativos_check"
    CHECK ("neto" >= 0 AND "iva" >= 0 AND "exento" >= 0 AND "total" >= 0),
  ADD CONSTRAINT "ventas_total_cuadra_check"
    CHECK ("total" = "neto" + "iva" + "exento");

ALTER TABLE "venta_detalles"
  ADD CONSTRAINT "venta_detalles_cantidad_check"
    CHECK ("cantidad" > 0),
  ADD CONSTRAINT "venta_detalles_montos_no_negativos_check"
    CHECK ("precio_unitario" >= 0 AND "neto" >= 0 AND "iva" >= 0 AND "exento" >= 0 AND "total" >= 0),
  ADD CONSTRAINT "venta_detalles_total_cuadra_check"
    CHECK ("total" = "neto" + "iva" + "exento");

-- Trigger de inmutabilidad: impide borrar ventas CONFIRMADA/FACTURADA
CREATE OR REPLACE FUNCTION fn_venta_confirmada_no_delete()
RETURNS trigger AS $$
BEGIN
  IF OLD."estado" IN ('CONFIRMADA', 'FACTURADA') THEN
    RAISE EXCEPTION 'No se puede eliminar una venta confirmada o facturada (id=%).', OLD."id";
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "venta_confirmada_protegida"
  BEFORE DELETE ON "ventas"
  FOR EACH ROW
  EXECUTE FUNCTION fn_venta_confirmada_no_delete();

-- Trigger de inmutabilidad: impide modificar o borrar detalles de ventas CONFIRMADA/FACTURADA
CREATE OR REPLACE FUNCTION fn_venta_detalle_protegido()
RETURNS trigger AS $$
DECLARE
  v_estado "EstadoVenta";
BEGIN
  SELECT "estado" INTO v_estado FROM "ventas" WHERE "id" = COALESCE(OLD."venta_id", NEW."venta_id");
  IF v_estado IN ('CONFIRMADA', 'FACTURADA') THEN
    RAISE EXCEPTION 'No se pueden modificar ni eliminar detalles de una venta confirmada o facturada.';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "venta_detalles_confirmada_protegida"
  BEFORE UPDATE OR DELETE ON "venta_detalles"
  FOR EACH ROW
  EXECUTE FUNCTION fn_venta_detalle_protegido();
