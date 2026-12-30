-- 1. Hacer clientes.correo nullable (coherente con docs/database-design.md §4.1)
ALTER TABLE "clientes" ALTER COLUMN "correo" DROP NOT NULL;

-- 2. Restricciones CHECK de productos (rango aprobado A13: 0..2.000.000.000 CLP)
ALTER TABLE "productos"
  ADD CONSTRAINT "productos_precio_venta_check"
    CHECK ("precio_venta" BETWEEN 0 AND 2000000000),
  ADD CONSTRAINT "productos_stock_actual_check"
    CHECK ("stock_actual" >= 0),
  ADD CONSTRAINT "productos_stock_minimo_check"
    CHECK ("stock_minimo" >= 0);

-- 3. Restricción CHECK de movimientos_stock (cantidad siempre positiva, A16)
ALTER TABLE "movimientos_stock"
  ADD CONSTRAINT "movimientos_stock_cantidad_check"
    CHECK ("cantidad" > 0);

-- 4. Restringir enum TipoMovimientoStock a los valores del MVP ('ENTRADA', 'SALIDA')
-- Guardia de seguridad 1: abortar si existieran filas con valores distintos
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "movimientos_stock"
    WHERE "tipo_movimiento"::text NOT IN ('ENTRADA', 'SALIDA')
  ) THEN
    RAISE EXCEPTION 'Existen registros en movimientos_stock con tipo distinto de ENTRADA/SALIDA; migración abortada.';
  END IF;
END $$;

-- Guardia de seguridad 2: verificar que el enum antiguo no tenga dependencias inesperadas ni defaults
DO $$
DECLARE
  dep_count integer;
  has_default boolean;
BEGIN
  SELECT count(*) INTO dep_count
  FROM pg_depend d
  JOIN pg_type t ON d.refobjid = t.oid
  WHERE t.typname = 'TipoMovimientoStock'
    AND d.deptype = 'n'
    AND d.classid = 'pg_class'::regclass;

  IF dep_count > 1 THEN
    RAISE EXCEPTION 'El tipo TipoMovimientoStock tiene % dependencias inesperadas; migración abortada.', dep_count;
  END IF;

  SELECT column_default IS NOT NULL INTO has_default
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'movimientos_stock'
    AND column_name = 'tipo_movimiento';

  IF has_default THEN
    RAISE EXCEPTION 'movimientos_stock.tipo_movimiento tiene un valor DEFAULT; migración abortada para evitar inconsistencias.';
  END IF;
END $$;

CREATE TYPE "TipoMovimientoStock_new" AS ENUM ('ENTRADA', 'SALIDA');
ALTER TABLE "movimientos_stock"
  ALTER COLUMN "tipo_movimiento" TYPE "TipoMovimientoStock_new"
  USING ("tipo_movimiento"::text::"TipoMovimientoStock_new");
DROP TYPE "TipoMovimientoStock";
ALTER TYPE "TipoMovimientoStock_new" RENAME TO "TipoMovimientoStock";

-- 5. Garantizar que SALIDA siempre tenga venta_id
ALTER TABLE "movimientos_stock"
  ADD CONSTRAINT "movimientos_stock_salida_venta_id_check"
    CHECK ("tipo_movimiento" <> 'SALIDA' OR "venta_id" IS NOT NULL);
