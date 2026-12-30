# GestionaDTE

Monolito modular local para el MVP de gestión de Documentos Tributarios Electrónicos **simulados** (sin integración real con el SII).

**Stack:** Next.js 16.5.3 (App Router + Server Actions), Prisma ORM 7.10.1 (`@prisma/adapter-pg`), PostgreSQL 18, Tailwind CSS 4.3.5, `@react-pdf/renderer` 4.9.2, TypeScript 5.9.3 estricto, Vitest 2.0.0 y Playwright 1.66.1.

> **Advertencia:** esta aplicación es un entorno de simulación tributaria de ejecución exclusivamente local (`127.0.0.1`), sin autenticación y sin validez legal ante el SII.

---

## Módulos implementados (MVP completo)

- **Panel general (`/`):** estado de PostgreSQL 18 y métricas operativas.
- **Productos (`/productos`):** CRUD lógico (nunca borrado físico), precios enteros CLP con IVA incluido (`AFECTO` / `EXENTO`), normalización de SKU, búsqueda y filtro de stock bajo.
- **Inventario (`/inventario`):** entradas de stock (`ENTRADA`) transaccionales e idempotentes, alertas de stock bajo e historial auditable.
- **Ventas (`/ventas` y `/ventas/[id]`):** carrito, cálculo entero de neto/IVA/exento con redondeo half-up, confirmación atómica con descuento de stock, protección contra doble envío y snapshots históricos inmutables.
- **Clientes (`/clientes`):** CRUD lógico con validación y normalización de RUT (módulo 11) y correo opcional.
- **Facturación Mock (`/facturacion`, `/facturas` y `/facturas/[id]`):** emisión desde venta existente (relación 1:1 en `BillingService`) y facturación directa, `MockBillingProvider` desacoplado, folios simulados vía `SequenceService`, reconciliación con `getStatus()`, eventos append-only y triggers de inmutabilidad en PostgreSQL.
- **Documentos PDF (`/api/facturas/[id]/pdf`):** generación A4 en servidor con `@react-pdf/renderer`, marcas visibles de simulación, timbre ficticio, almacenamiento local atómico en `/storage/` (fuera de `public/`), previsualización/impresión y descarga.

---

## Requisitos

- Node.js `26.15.0` (ver `.node-version` y `docs/decisions.md` A14).
- npm `11.x`.
- Docker Desktop (para PostgreSQL 18 en `127.0.0.1:5433`).

---

## Instalación y arranque

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Crear `.env` a partir de `.env.example`:
   ```bash
   cp .env.example .env
   ```
   `.env` está excluido de Git y nunca debe versionarse.
3. Levantar PostgreSQL 18 (publicado exclusivamente en `127.0.0.1:5433`):
   ```bash
   docker compose up -d postgres
   ```
4. Aplicar migraciones y ejecutar seed idempotente:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
5. Iniciar en desarrollo (enlazado a `127.0.0.1`):
   ```bash
   npm run dev
   ```

---

## Scripts disponibles

| Script | Descripción |
|---|---|
| `npm run dev` | Next.js en desarrollo (`127.0.0.1`) |
| `npm run build` | Compilación de producción |
| `npm run start` | Servidor de producción (`127.0.0.1`) |
| `npm run lint` | ESLint 9 (flat config) |
| `npm run typecheck` | TypeScript estricto (`tsc --noEmit`) |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:seed` | Seed idempotente (`tsx prisma/seed.ts`) |
| `npm run db:studio` | Prisma Studio |
| `npm test` | Pruebas unitarias e integración (Vitest) |
| `npm run test:e2e` | Pruebas E2E de flujo completo (Playwright) |

---

## Respaldo y restauración manual (PostgreSQL + `/storage`)

Para respaldar datos locales y PDFs generados:

```powershell
# Respaldo de base de datos
docker exec gestiona-dte-postgres pg_dump -U postgres gestiona_dte > backup_gestiona_dte.sql

# Restauración (sobre base limpia)
Get-Content backup_gestiona_dte.sql | docker exec -i gestiona-dte-postgres psql -U postgres -d gestiona_dte
```

Respalda conjuntamente la carpeta local `storage/` para conservar los PDFs generados.

---

## Documentación técnica

- [docs/architecture.md](docs/architecture.md)
- [docs/database-design.md](docs/database-design.md)
- [docs/decisions.md](docs/decisions.md)
- [docs/roadmap.md](docs/roadmap.md)
- [docs/informe-fase-1.md](docs/informe-fase-1.md)
- [docs/informe-fase-6.md](docs/informe-fase-6.md)
