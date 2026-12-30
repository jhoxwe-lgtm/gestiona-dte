# Informe de Fase 1 — Fundación técnica

> **Repositorio:** `C:\dev\gestiona-dte`
> **Commits previos:** `af5c7ee` (Fase 0), `92b7045` (Fase 1: fundamentos técnicos)
> **Fecha del informe:** 2026-12-29

---

## 1. Objetivo

Tener la base técnica de la aplicación (Next.js 16 + Prisma 7 + PostgreSQL 18) corriendo localmente: estructura de directorios, dependencias, cliente Prisma generado, configuración de lint/typecheck/build en verde, README de instalación, y documentación de la fase.

## 2. Alcance

Solo estructura base y configuración. No se implementa código de aplicación funcional (sin CRUD, ventas ni facturación, según `docs/roadmap.md`).

## 3. Entregables

- `package.json` con versions fijadas (Next 16.5.3, Prisma 7.10.1, TypeScript 5.9.3, Tailwind 4.3.5) y scripts (`dev`, `build`, `lint`, `typecheck`, `db:migrate`, `db:seed`, `db:studio`, `test`, `test:watch`, `test:e2e`).
- `tsconfig.json` estricto con alias `@/*`.
- `eslint.config.mjs` (ESLint 9, flat config, basado en `eslint-config-next/core-web-vitals` + `typescript-eslint`). Se eliminó `.eslintrc.json` (formato eslintrc incompatible con ESLint 9).
- `next.config.mjs` simplificado (Next 16 ya no soporta `experimental.serverActionsEnvelope`, la clave `eslint` ni `typescript` en config).
- `prisma/schema.prisma`: esquema con modelos, enums, FKs, índices y `@@map`. El datasource ya no lleva `url` (Prisma 7 lo exige en `prisma.config.ts`).
- `prisma.config.ts`: reescrito con `defineConfig` de `prisma/config`; el datasource se agrega solo si `DATABASE_URL` está definida.
- `prisma/seed.ts`: seed idempotente (clientes demo, productos demo, secuencias `FACTURA_MOCK` y `VENTA_NUMERO`; en Fase 1.1 se unificó `VENTA_NUMERO` → `VENTA`).
- `src/app/` (layout, page), `src/lib/db.ts` (PrismaClient singleton con driver adapter `PrismaPg` de `@prisma/adapter-pg`), `src/lib/env.ts` (validación con Zod), `src/providers/billing/` (contrato `BillingProvider` y `MockBillingProvider`).
- `src/styles/globals.css` migrado a Tailwind CSS 4 (`@import 'tailwindcss'`).
- `docker-compose.yml` (PostgreSQL 18 con healthcheck y volumen persistente) y `docker/init.sql`.
- `.env.example` (sin crear `.env`).
- `README.md` con instalación, base de datos, migraciones, seed y scripts.
- `.gitignore` actualizado (`src/generated/`, `tsconfig.tsbuildinfo`).

## 4. Verificaciones ejecutadas (exitosas)

- `npm install`: 508 paquetes (con `--legacy-peer-deps`).
- `npx prisma generate`: `✔ Generated Prisma Client (7.10.1) to ./src/generated/prisma`.
- `npx tsc --noEmit`: sin errores.
- `npx eslint .`: sin errores ni warnings.
- `npm run build`: compilación exitosa (ruta `/` estática).
- PostgreSQL 18.7 en Docker (`gestiona-dte-postgres`): healthy; base `gestiona_dte` accesible desde el host en `localhost:5433`.
- Migración inicial `20261229171537_init` creada y aplicada (`npx prisma migrate dev --name init`); 10 tablas en `public` (incluida `_prisma_migrations`).
- Seed ejecutado dos veces seguidas (`npm run db:seed`) con resultado idéntico: 1 cliente, 2 productos, 2 secuencias (upserts por RUT/SKU; secuencias `FACTURA_MOCK` y `VENTA_NUMERO` en 0).

## 5. Problemas encontrados y decisiones

| # | Problema | Resolución |
|---|---|---|
| 1 | `typescript-eslint/parser@8.32.0` exige TypeScript `<5.9.0`, pero el proyecto fija TS 5.9.3 | Se instaló con `--legacy-peer-deps` (TS 5.9.3 se mantiene, decisión A9). |
| 2 | `@types/node@22.15.36` y `tsx@4.3.2` no existen en el registro | Se actualizaron a `@types/node@26.6.12` y `tsx@4.23.18`. |
| 3 | `npx prisma` resolvió Prisma 8 (sin `generate`; requiere `contract emit`) | Se instaló `prisma@7.10.1` (CLI de Prisma 7) como devDependency. |
| 4 | `prisma.config.ts` tenía sintaxis inválida | Reescrito con `defineConfig` de `prisma/config`. |
| 5 | `env('DATABASE_URL')` exigía la variable y rompía `prisma generate` | El datasource se agrega condicionalmente al cargar la config. |
| 6 | El schema prohibía `url` en el datasource (Prisma 7) | Se eliminó de `schema.prisma`; vive en `prisma.config.ts`. |
| 7 | Relación ambigua en `Factura` (`ventas` y `eventos` ambos hacia `FacturaEvento`) | `ventas` → `Venta[]` (inversa de `Venta.factura`); `eventos` → `FacturaEvento[]`. |
| 8 | `import { PrismaClient } from '@prisma/client'` no existía (cliente generado en `src/generated/prisma`) | Imports actualizados en `src/lib/db.ts` y `prisma/seed.ts`. |
| 9 | `PrismaClient` de Prisma 7 requiere driver adapter (`@prisma/adapter-pg`) | `src/lib/db.ts` crea el adapter con el `Pool` de `pg`. |
| 10 | `next/font/google` no existe en Next 16 | Se quitó del layout. |
| 11 | `.eslintrc.json` (eslintrc) incompatible con ESLint 9 | Migrado a `eslint.config.mjs` (flat config). |
| 12 | `tsconfig.json`: `isolatedModules` duplicada, `moduleResolution: bundler` con `module: NodeNext` | Corregido (`isolatedModules` único; `module: preserve`, `moduleResolution: bundler`). |
| 13 | `mock-billing-provider.ts`: typo `options?.RechazarRut` | Corregido a `rechazarRut`. |
| 14 | Import relativo sin extensión en `mock-billing-provider.ts` | Resuelto con `moduleResolution: bundler` + `jsx: react-jsx`. |
| 15 | `globals.css` usaba sintaxis `@tailwind` (Tailwind 3) | Migrado a Tailwind 4 (`@import 'tailwindcss'`). |
| 16 | `next.config.mjs`: `defineNextConfig` no existe en Next 16; claves inválidas `serverActionsEnvelope`, `eslint`, `typescript` | Config exporta el objeto directamente, sin claves no reconocidas. |
| 17 | Imagen `postgres:18` (PG 18+) exige el volumen en `/var/lib/postgresql` (no `/…/data`); el contenedor entraba en bucle de reinicio | Montaje corregido en `docker-compose.yml`. |
| 18 | El host ya tenía un PostgreSQL 17 nativo escuchando en `5432` (con base de otro proyecto); el mapeo del contenedor no recibía las conexiones del host | El contenedor se publica en `5433:5432` y `DATABASE_URL` usa `localhost:5433` (`.env.example`, README). |
| 19 | Prisma CLI no cargaba `DATABASE_URL` con `datasource` condicional en `prisma.config.ts` | `prisma.config.ts` ahora importa `dotenv/config` y define `datasource.url` explícito. |
| 20 | `prisma/seed.ts` fallaba con `P1010 DatabaseAccessDenied` (sin `DATABASE_URL` en el proceso) | Seed agrega `import 'dotenv/config'` al inicio; upserts idempotentes (sin `deleteMany` previo). |

## 6. Discrepancia de versión de Node (decisión A14)

El entorno tenía Node `26.15.0`; el requisito acordado era `24.24.0` (`.node-version`, `engines`). Se consultó al usuario y se acordó actualizar `.node-version` y `engines` a `26.15.0`. Se documenta la decisión en `docs/decisions.md` (A14) y en el README ("Notas de versión").

## 7. Estado pendiente

- Revisión manual de la aplicación contra PostgreSQL (la pantalla de estado aún no consulta la base).
- `npm ci` desde un clon limpio (requiere commitear `package-lock.json`).

## 8. Próximos pasos

1. Ejecutar `npm ci` desde un clon limpio para validar reproducibilidad.
2. Avanzar a la Fase 2 (productos e inventario) según `docs/roadmap.md`.
