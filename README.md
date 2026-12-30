<div align="center">

# ⚡ GestionaDTE

**Monolito modular local para gestión de ventas, inventario y Documentos Tributarios Electrónicos (simulados)**

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7.10.1-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Tests](https://img.shields.io/badge/Vitest_%2B_Playwright-37_Passing-10B981?style=for-the-badge)](docs/informe-fase-6.md)

> **Entorno de simulación tributaria:** pensado para ejecución **100% local (`127.0.0.1`)**, sin autenticación y **sin integración ni validez ante el SII**.

</div>

---

## Vista previa de la interfaz

GestionaDTE cuenta con diseño **Minimalist Dark Neon** predeterminado y selector de **tema Claro / Oscuro** persistente en la barra superior.

<p align="center">
  <img src="docs/images/dashboard-dark.png" alt="Panel general en tema oscuro" width="92%" />
  <br />
  <sub><b>Panel general (Tema Oscuro predeterminado):</b> estado en tiempo real de PostgreSQL 18, catálogo, alertas y facturación.</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/ventas-dark.png" alt="Zona de ventas en tema oscuro" width="100%" />
      <br />
      <sub><b>Zona de Ventas (POS):</b> carrito, desglose entero de IVA y confirmación atómica.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/facturacion-light.png" alt="Facturación simulada en tema claro" width="100%" />
      <br />
      <sub><b>Facturación Mock (Tema Claro):</b> emisión desde venta o directa con autocompletado de RUT.</sub>
    </td>
  </tr>
</table>

---

## Cómo funciona el flujo completo

```mermaid
flowchart LR
    P["1. Productos e Inventario<br/>Catálogo CLP + ENTRADA"] --> V["2. Zona de Ventas<br/>Carrito + Descuento atómico"]
    V --> C["3. Clientes<br/>RUT módulo 11"]
    C --> F["4. Facturación Mock<br/>Folio simulado + 1:1"]
    F --> PDF["5. Documento PDF A4<br/>Marca de simulación + Descarga"]
```

1. **Productos e Inventario:** administras tu catálogo con precios enteros CLP (IVA incluido) y registras entradas de stock (`ENTRADA`) en una sola transacción. Nunca hay borrados físicos.
2. **Ventas:** armas el carrito, el servidor calcula **Neto, IVA (19%) y Exento** con redondeo entero *half-up*, bloquea filas contra concurrencia y descuenta el stock una sola vez mediante `idempotency_key`.
3. **Clientes:** validas y normalizas RUT chileno (módulo 11) con autocompletado directo en facturación.
4. **Facturación Mock:** emites desde una venta existente (relación 1:1 protegida) o por facturación directa. Los folios se asignan vía `SequenceService` solo si el proveedor acepta, y las facturas emitidas quedan protegidas por **triggers de inmutabilidad en PostgreSQL**.
5. **PDF Simulado:** se renderiza en servidor con `@react-pdf/renderer`, se guarda de forma privada en `/storage/` y se descarga o previsualiza con leyendas visibles de simulación y timbre ficticio.

---

## Módulos disponibles

| Ruta | Módulo | Descripción |
|---|---|---|
| `/` | **Panel general** | Métricas en vivo de PostgreSQL 18, stock bajo, ventas y facturas. |
| `/productos` | **Productos** | Crear, editar, buscar por nombre/SKU, filtrar stock bajo y activar/desactivar. |
| `/inventario` | **Inventario** | Alertas de stock bajo, registro de entradas `ENTRADA` e historial auditable. |
| `/ventas` | **Ventas** | Carrito POS, cálculo tributario entero, confirmación atómica e historial (`/ventas/[id]`). |
| `/clientes` | **Clientes** | Directorio de receptores con validación módulo 11 y correo opcional. |
| `/facturacion` | **Facturación** | Emisión desde venta existente o facturación directa con autocompletado por RUT. |
| `/facturas` | **Facturas y PDF** | Historial, detalle de snapshots, reconciliación `getStatus()` y descarga/impresión PDF. |

---

## Puesta en marcha en 5 pasos

### Requisitos previos

- **Node.js** `26.15.0` (ver `.node-version`) y **npm** `11.x`
- **Docker Desktop** (para PostgreSQL 18)

### Instalación

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno locales (no se versiona .env)
cp .env.example .env

# 3. Levantar PostgreSQL 18 (publicado solo en 127.0.0.1:5433)
docker compose up -d postgres

# 4. Aplicar migraciones y cargar datos demo idempotentes
npm run db:migrate
npm run db:seed

# 5. Iniciar la aplicación en http://127.0.0.1:3000
npm run dev
```

---

## Scripts y pruebas

| Comando | Qué hace |
|---|---|
| `npm run dev` | Inicia Next.js en desarrollo (`127.0.0.1:3000`) |
| `npm run build` | Compila el proyecto para producción |
| `npm run start` | Inicia el build de producción (`127.0.0.1:3000`) |
| `npm run lint` | Ejecuta ESLint 9 (flat config) |
| `npm run typecheck` | Verificación estricta de TypeScript (`tsc --noEmit`) |
| `npm test` | Ejecuta pruebas unitarias e integración contra PostgreSQL real (Vitest) |
| `npm run test:e2e` | Ejecuta pruebas End-to-End en Chromium (Playwright) |
| `npm run db:migrate` | Aplica migraciones pendientes (`prisma migrate deploy`) |
| `npm run db:seed` | Ejecuta el seed idempotente de demo |
| `npm run db:studio` | Abre Prisma Studio |

---

## Respaldo y restauración manual

Para resguardar tus datos locales y PDFs generados en `/storage/`:

```powershell
# Exportar base de datos PostgreSQL
docker exec gestiona-dte-postgres pg_dump -U postgres gestiona_dte > backup_gestiona_dte.sql

# Restaurar en una base limpia
Get-Content backup_gestiona_dte.sql | docker exec -i gestiona-dte-postgres psql -U postgres -d gestiona_dte
```

> Recuerda respaldar también la carpeta local `storage/` junto al volcado SQL.

---

## Documentación técnica

- [Arquitectura de la solución](docs/architecture.md)
- [Diseño de base de datos](docs/database-design.md)
- [Registro de decisiones y riesgos](docs/decisions.md)
- [Roadmap y plan de pruebas](docs/roadmap.md)
- [Informe de Fase 1](docs/informe-fase-1.md) · [Informe de cierre (Fase 6)](docs/informe-fase-6.md)
