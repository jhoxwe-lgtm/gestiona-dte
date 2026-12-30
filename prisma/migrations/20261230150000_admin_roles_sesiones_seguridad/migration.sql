-- Administración: roles de usuario, estado/IP en sesiones y registro de accesos

CREATE TYPE "RolUsuario" AS ENUM ('ADMIN', 'VENDEDOR');

CREATE TYPE "EstadoSesion" AS ENUM ('ACTIVA', 'CERRADA', 'EXPIRADA', 'REVOCADA');

CREATE TYPE "TipoEventoAcceso" AS ENUM (
    'LOGIN_EXITOSO',
    'LOGIN_FALLIDO',
    'CUENTA_BLOQUEADA',
    'LOGOUT',
    'SESION_REVOCADA'
);

ALTER TABLE "usuarios"
    ADD COLUMN "rol" "RolUsuario" NOT NULL DEFAULT 'VENDEDOR';

-- Promover a ADMIN a la cuenta administradora inicial si ya existe
UPDATE "usuarios"
SET "rol" = 'ADMIN'
WHERE "username" = 'admin';

CREATE INDEX "usuarios_rol_idx" ON "usuarios"("rol");

ALTER TABLE "sesiones"
    ADD COLUMN "estado" "EstadoSesion" NOT NULL DEFAULT 'ACTIVA',
    ADD COLUMN "ip_address" VARCHAR(64),
    ADD COLUMN "closed_at" TIMESTAMPTZ(3),
    ADD COLUMN "revoked_by_id" UUID;

CREATE INDEX "sesiones_estado_expires_at_idx" ON "sesiones"("estado", "expires_at");

CREATE TABLE "registros_acceso" (
    "id" UUID NOT NULL,
    "usuario_id" UUID,
    "username_intentado" VARCHAR(60) NOT NULL,
    "tipo" "TipoEventoAcceso" NOT NULL,
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(255),
    "detalle" VARCHAR(255),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_acceso_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "registros_acceso_created_at_idx" ON "registros_acceso"("created_at");
CREATE INDEX "registros_acceso_ip_address_created_at_idx" ON "registros_acceso"("ip_address", "created_at");
CREATE INDEX "registros_acceso_tipo_created_at_idx" ON "registros_acceso"("tipo", "created_at");

ALTER TABLE "registros_acceso"
    ADD CONSTRAINT "registros_acceso_usuario_id_fkey"
    FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
