-- Autenticación: tablas usuarios y sesiones

CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "username" VARCHAR(60) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sesiones" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "last_activity_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "user_agent" VARCHAR(255),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesiones_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "usuarios_username_key" ON "usuarios"("username");
CREATE INDEX "usuarios_activo_idx" ON "usuarios"("activo");

CREATE UNIQUE INDEX "sesiones_token_hash_key" ON "sesiones"("token_hash");
CREATE INDEX "sesiones_usuario_id_idx" ON "sesiones"("usuario_id");
CREATE INDEX "sesiones_expires_at_idx" ON "sesiones"("expires_at");

ALTER TABLE "sesiones"
    ADD CONSTRAINT "sesiones_usuario_id_fkey"
    FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "usuarios"
    ADD CONSTRAINT "usuarios_failed_attempts_non_negative_check"
    CHECK ("failed_login_attempts" >= 0);
