# GestionaDTE

Monolito modular para el MVP de gestión de Documentos Tributarios Electrónicos (simulados). Stack: Next.js (App Router) 16.5.3, Prisma 7.10.1 (driver adapter), PostgreSQL 18, Tailwind CSS 4.3.5, TypeScript 5.9.3 estricto, ESLint 9 (flat config).

> La aplicación no es un sistema tributario real: incluye leyendas de simulación en las pantallas y en los documentos PDF (fase 5).

## Requisitos

- Node.js (en este entorno `26.15.0`; ver [Notas de versión](#notas-de-version))
- npm
- Docker (para levantar PostgreSQL 18)

## Instalación

1. Clonar el repositorio.
2. Instalar dependencias:

   ```bash
   npm install
   ```

   (o `npm ci` si se usa el `package-lock.json` generado).
3. Crear el entorno a partir del ejemplo:

   ```bash
   cp .env.example .env
   ```

   El archivo `.env` no se versiona. Contiene `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NODE_ENV` y `BILLING_PROVIDER`.

## Base de datos (PostgreSQL 18)

El archivo `docker-compose.yml` define el servicio `postgres` (imagen `postgres:18`) con:

- healthcheck (`pg_isready`);
- volumen persistente `postgres_data`;
- puerto `5433` (el host tenía PostgreSQL 17 en 5432; el contenedor usa 5433);
- usuario `postgres`, contraseña `password`, base `gestiona_dte`.

Levantarlo:

```bash
docker compose up -d postgres
```

(verificación pendiente de conexión con `prisma migrate` / seed; ver [Estado de la Fase 1](#estado-de-la-fase-1)).

## Migraciones y cliente Prisma

El esquema vive en `prisma/schema.prisma` y la configuración de Prisma en `prisma.config.ts` (usa `DATABASE_URL` del entorno). El cliente se genera en `src/generated/prisma` (directorio ignorado por Git).

Comandos:

```bash
npx prisma generate        # regenerar el cliente desde el schema
npx prisma migrate dev     # crear/ aplicar migraciones (requiere PostgreSQL activo)
npx prisma db seed         # ejecutar el seed idempotente
```

El proyecto también expone scripts:

| Script | Descripción |
|---|---|
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:seed` | `tsx prisma/seed.ts` |
| `npm run db:studio` | `prisma studio` |
| `npm run dev` | arrancar Next.js en desarrollo |
| `npm run build` | build de producción |
| `npm run lint` | `eslint .` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | ejecutar Vitest |
| `npm run test:watch` | Vitest en modo watch |
| `npm run test:e2e` | ejecutar Playwright |

## Desarrollo

```bash
npm run dev        # desarrollo
npm run lint      # ESLint (config flat: eslint-config-next + typescript-eslint)
npm run typecheck # TypeScript estricto
npm run build     # build de producción
```

## Estructura del proyecto

```
├── docker/               # init.sql para PostgreSQL (extensiones, schema)
├── docs/                 # documentación de arquitectura, decisiones, roadmap
├── prisma/
│   ├── schema.prisma     # esquema Prisma 7 (generador prisma-client)
│   └── seed.ts           # seed idempotente (clientes, productos, secuencias)
├── src/
│   ├── app/              # App Router (layout, page)
│   ├── lib/              # db.ts (PrismaClient singleton con adapter), env.ts (validación Zod)
│   ├── providers/billing/ # contrato BillingProvider + MockBillingProvider
│   └── styles/globals.css # estilos globales (Tailwind CSS 4)
├── docker-compose.yml
├── eslint.config.mjs
├── next.config.mjs
├── package.json
└── tsconfig.json
```

Notas de la arquitectura base:

- Prisma 7 requiere un driver adapter para conectar el cliente (`@prisma/adapter-pg`); ver `src/lib/db.ts`.
- El esquema no define `url` en el datasource (Prisma 7 lo exige en `prisma.config.ts`).
- Relaciones 1:1 venta↔factura se imponen en el servicio, no con `UNIQUE` (decisión D-006).
- El Mock de facturación acepta/rechaza según RUT configurado; ver `src/providers/billing/mock-billing-provider.ts`.

## Notas de versión

- **Node:** el runtime disponible es `26.15.0`. `.node-version` y `engines` en `package.json` fueron actualizados a `26.15.0` (decisión tomada con el usuario, ya que Node `24.24.0` no estaba instalado). El requisito original de 24.24.0 queda registrado en `docs/decisions.md` (A14).
- **Prisma:** `7.10.1` (fijado por decisión A2; Prisma 8.0.1 existe pero no se adopta).
- **TypeScript:** `5.9.3` (decisión A9).
- **Next.js:** `16.5.3`; `next/font/google` ya no existe en Next 16.
- Dependencias añadidas como directas (además de las transitivas): `pg`, `zod`, `prisma` (CLI 7.10.1, dev), `typescript-eslint` (dev). Se usó `--legacy-peer-deps` por el conflicto conocido entre `@typescript-eslint/parser@8.32` y `typescript@5.9.3`.

## Estado de la Fase 1

Ver `docs/informe-fase-1.md` para el resumen de la fase, verificaciones ejecutadas y pendientes.
