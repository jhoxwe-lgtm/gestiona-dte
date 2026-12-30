# Informe de Fase 6 — Integración, pruebas E2E y cierre del MVP

> **Fecha:** 2026-12-29  
> **Estado:** MVP completado y verificado localmente (simulación tributaria sin integración SII).

---

## 1. Resumen de entregables de cierre

- **Cabeceras de seguridad HTTP:** agregadas en `next.config.mjs` (`X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`). Se eliminó `output: 'standalone'` para compatibilidad limpia con `next start -H 127.0.0.1`.
- **Panel general completo (`/`):** consulta en tiempo real PostgreSQL 18, productos activos, alertas de stock bajo, ventas confirmadas, facturas emitidas, clientes activos y movimientos de stock.
- **Suite E2E Playwright (`playwright.config.ts`, `tests/e2e/mvp-flow.spec.ts`):** instalada con `@playwright/test@1.66.1` y Chromium, verificando de punta a punta:
  1. Dashboard conectado, banner de simulación y cabeceras de seguridad.
  2. Flujo completo: crear producto con stock bajo → registrar entrada en inventario → vender 2 unidades y descontar stock → emitir factura Mock con autocompletado de cliente por RUT → descargar PDF (`Content-Type: application/pdf`, cabecera `%PDF-`) → recargar y comprobar persistencia (`PDF_GENERADO`) → desactivar producto.
  3. Validación de RUT inválido (módulo 11) en `/clientes`.
- **Revisión de seguridad y coherencia:**
  - PostgreSQL publicado exclusivamente en `127.0.0.1:5433`.
  - Next.js enlazado exclusivamente a `127.0.0.1`.
  - `.env` y `/storage/` excluidos de Git; cero credenciales versionadas.
  - `BILLING_PROVIDER` restringido a `mock` y `STORAGE_PROVIDER` a `local`.
  - Sin integración real con SII, sin XML/CAF/firma ni autenticación simulada.
  - Triggers de inmutabilidad activos en `ventas`, `venta_detalles`, `facturas`, `factura_detalles` y `factura_eventos`.

---

## 2. Resultados reales de las pruebas ejecutadas

| Verificación | Resultado |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | OK (0 errores) |
| `npm run lint` (`eslint .`) | OK (0 errores) |
| `npm run build` (`next build`) | OK (todas las rutas y `/api/facturas/[id]/pdf`) |
| `npm test` (Vitest: 9 archivos unitarios + integración PG18) | **33/33 pasaron** |
| `npm run test:e2e` (Playwright Chromium contra Next.js + PG18) | **3/3 pasaron** |

---

## 3. Pendientes manuales fuera del alcance automatizado

1. **Impresión física desde visor del navegador:** abrir `GET /api/facturas/[id]/pdf?download=0` y enviar a impresora o PDF del SO.
2. **Prueba manual de reinicio completo de máquina/contenedor** y ejecución de respaldo/restauración manual (`pg_dump` + copia de `storage/`) documentados en `README.md`.
3. **Evolución futura (fuera del MVP):** autenticación/roles, notas de crédito, ajustes de stock (`AJUSTE_AUMENTA`/`AJUSTE_DISMINUYE`), múltiples ventas por factura en UI e integración real con proveedor DTE/SII.
