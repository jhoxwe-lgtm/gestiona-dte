# GestionaDTE — Roadmap y plan de pruebas

> **Estado:** Fase 0 — propuesta para aprobación.  
> **Principio:** cada fase termina con una demostración funcional, pruebas ejecutadas y documentación actualizada. No se avanza por tener pantallas, sino por tener comportamiento verificable con PostgreSQL real.

---

## 1. Forma de trabajo

El proyecto se implementará en cortes verticales pequeños. Cada fase debe dejar:

1. una funcionalidad usable de punta a punta;
2. migraciones versionadas y reproducibles;
3. pruebas automatizadas del comportamiento nuevo;
4. `lint`, chequeo de tipos y build sin errores;
5. una revisión manual contra PostgreSQL;
6. documentación actualizada.

No se implementarán módulos futuros “por si acaso”. Las únicas preparaciones permitidas son las que sostienen una decisión estructural ya aprobada: el campo `xml_path`, el tipo `NOTA_CREDITO`, el enum `BORRADOR` y la tabla de eventos.

---

## 2. Fase 0 — Análisis y arquitectura

**Estado:** documentación entregada; pendiente de aprobación.

### Entregables

- [x] Evaluación técnica.
- [x] Stack definitivo y justificación.
- [x] Arquitectura general y diagrama de componentes.
- [x] Modelo relacional y diagrama ER.
- [x] Esquema PostgreSQL/Prisma propuesto.
- [x] Servicios y contratos de proveedores.
- [x] Plan de pruebas y roadmap.
- [x] Riesgos y decisiones pendientes.

### Compuerta de salida

- El usuario aprueba las decisiones bloqueantes de `docs/decisions.md`.
- Se confirma dónde vivirá el repositorio (fuera de OneDrive, idealmente).
- Se confirma Node 24.24.0.
- No se ejecuta ningún comando de instalación antes de esta aprobación.

---

## 3. Fase 1 — Fundación técnica

**Objetivo:** tener una aplicación que arranca, se conecta a PostgreSQL y ejecuta migraciones y seed de forma reproducible.

### Trabajo

1. Crear el repositorio Git y el proyecto Next.js 16.5.3.
2. Fijar Node 24.24.0 con `.node-version`, `engines` y `.npmrc` (`engine-strict=true`).
3. Configurar TypeScript 5.9.3 en modo estricto, alias `@/*`, ESLint y Prettier.
4. Configurar Tailwind CSS 4.3.5 y shadcn/ui.
5. Crear `docker-compose.yml` con PostgreSQL 18, volumen persistente y healthcheck.
6. Configurar Prisma 7.10.1:
   - `prisma.config.ts`;
   - `prisma-client` con salida en `src/generated/prisma`;
   - `@prisma/adapter-pg`;
   - `PrismaClient` singleton de servidor;
   - ESM.
7. Crear la migración inicial con todas las tablas, enums, claves, índices y restricciones.
8. Agregar la migración SQL de triggers y `CHECK` que Prisma no expresa.
9. Crear seed idempotente con clientes y productos demo, stock inicial y secuencias.
10. Crear validación de entorno con Zod y `.env.example`.
11. Configurar Vitest y una base de pruebas separada.
12. Crear layout base, navegación lateral y una pantalla de salud que consulte la base.
13. Configurar cabeceras básicas de seguridad y el aviso visible de simulación.

### Criterios de salida

- `npm ci` funciona desde un clon limpio con Node 24.24.0.
- `docker compose up -d` levanta PostgreSQL y el healthcheck pasa.
- `prisma migrate deploy` aplica todas las migraciones en una base vacía.
- `prisma db seed` puede ejecutarse dos veces sin duplicar datos.
- La aplicación arranca en `127.0.0.1`, consulta la base y muestra el estado.
- `lint`, `typecheck`, pruebas unitarias y `build` pasan.
- El contenedor se detiene y vuelve a levantar; los datos persisten.

### Pruebas de la fase

- Conexión real a PostgreSQL.
- Migración desde cero.
- Seed idempotente.
- Validación de variables de entorno faltantes.
- Arranque con un proveedor de facturación desconocido: debe fallar, no usar Mock por defecto.

**No se implementan todavía CRUD, ventas ni facturación.**

---

## 4. Fase 2 — Productos e inventario

**Objetivo:** administrar el catálogo y el stock sin ventas todavía.

### Trabajo

- Listado, búsqueda y filtros básicos de productos.
- Crear y editar producto.
- Desactivar/activar producto; nunca borrar.
- SKU opcional normalizado y único.
- Precio entero con IVA incluido.
- Tipo `AFECTO`/`EXENTO`.
- Stock actual y stock mínimo.
- Movimiento `ENTRADA` al crear un producto con stock inicial.
- Alertas visuales de stock bajo.
- Consulta de movimientos por producto.
- Reposición de stock con movimiento `ENTRADA` y motivo (ej.: "venta interna", "devolución", "corrección").
- Sin ajustes `AJUSTE_AUMENTA`/`AJUSTE_DISMINUYE` en el MVP.

### Criterios de salida

- Un producto usado en una venta histórica no se puede borrar; solo desactivar.
- El stock no se puede editar directamente desde el formulario de producto.
- El stock inicial genera exactamente un movimiento de entrada.
- Los precios y el tipo de IVA se conservan correctamente.
- Los errores de SKU duplicado y precio inválido son comprensibles.

### Pruebas obligatorias

- Unitarias de validación de precio, SKU y tipo de IVA.
- Integración de unicidad de SKU y de movimiento de entrada.
- Componentes de formulario y alerta de stock bajo.
- E2E de alta, edición y desactivación.

---

## 5. Fase 3 — Zona de ventas

**Objetivo:** registrar una venta completa y descontar stock una sola vez, sin facturación.

### Trabajo

- Buscador de productos activos.
- Carrito con agregar, quitar y modificar cantidades.
- Cálculo de subtotales, neto, IVA, exento y total.
- Validación de stock en UI y, obligatoriamente, en servidor.
- Confirmación con clave de idempotencia.
- Transacción de venta + detalles + stock + movimientos.
- Migración SQL aditiva de restricciones y triggers de ventas: `CHECK (total = neto + iva + exento)` en `ventas` y `venta_detalles`, `CHECK (cantidad > 0)` en `venta_detalles`, y trigger `venta_confirmada_protegida`.
- Historial de ventas y detalle.
- Estado de facturación visible.
- Botón de confirmación protegido contra doble envío.

### Criterios de salida

- El stock se descuenta al confirmar, no al abrir el carrito.
- Una venta con stock insuficiente no deja datos parciales.
- Repetir la misma solicitud no duplica la venta ni el movimiento.
- Dos solicitudes concurrentes no dejan stock negativo.
- El precio histórico de la venta no cambia si luego se edita el producto.
- La venta confirmada no se puede eliminar ni editar.
- `BillingService` verifica 1:1: venta sin factura y factura sin otra venta en la misma transacción.

### Pruebas obligatorias

- Afecto de $1.190, exento, varios afectos, mixto, cantidades mayores a uno y redondeos.
- Verificación `neto + iva + exento = total` en venta y líneas.
- Stock insuficiente y rollback completo.
- Idempotencia y concurrencia.
- E2E de venta con dos productos (por ejemplo, jugo y bebida).
- Verificación 1:1: dos ventas simultáneas intentando la misma factura fallan; exactamente una operación tiene éxito, la otra es rechazada por conflicto, la factura queda asociada a una sola venta y no se crean vínculos duplicados.

---

## 6. Fase 4 — Clientes y facturación Mock

**Objetivo:** completar el flujo Venta → Selección → Cliente → Facturación simulada, sin PDF todavía.

### Trabajo

- CRUD lógico de clientes y búsqueda.
- Validación y normalización de RUT módulo 11.
- Autocompletado por RUT.
- Alta de cliente desde el flujo de facturación.
- Selector de ventas sin facturar.
- Precarga de líneas y totales.
- Facturación directa con creación de venta interna.
- `BillingProvider` + `MockBillingProvider`.
- Folio simulado.
- Idempotencia de factura.
- Estados, eventos, rechazo y reintento manual de la misma factura.
- Historial de facturas.
- Migración SQL aditiva de restricciones y triggers de facturación e inmutabilidad (`docs/database-design.md` §4.1, §4.6, §4.7, §7.3): `CHECK` de `clientes.rut`, `facturas` (`total`, `folio_simulado > 0`, consistencia de `EMITIDA`), `factura_detalles`, y triggers `facturas_no_delete`, `factura_detalles_no_delete`, `factura_emitida_protegida`, `factura_detalles_emitida_protegida` y `factura_eventos_append_only`.
- Sin generación de PDF todavía.

### Criterios de salida

- Se puede facturar una venta existente y se copian sus datos sin recalcular IVA.
- Se puede facturar directamente y la venta interna descuenta stock una sola vez.
- No se puede facturar dos veces la misma venta.
- Un rechazo no crea otra factura, no duplica stock y queda visible.
- El reintento de una factura rechazada reutiliza el mismo documento y no crea otro.
- RUT inválido, RUT duplicado y cliente inactivo se manejan con mensajes claros.
- La factura emitida conserva la fotografía aunque luego cambie cliente o producto.

### Pruebas obligatorias

- RUT con puntos, sin puntos, sin guion, K minúscula, DV inválido y ceros iniciales.
- RUT duplicado concurrente.
- Autocompletado de cliente existente y alta de cliente nuevo.
- Factura desde venta y factura directa.
- Doble clic y dos solicitudes concurrentes.
- Rechazo del Mock y reintento.
- Folio único en concurrencia.
- Snapshot inmutable.

---

## 7. Fase 5 — Documentos PDF

**Objetivo:** generar, almacenar, previsualizar, descargar e imprimir la factura simulada.

### Trabajo

- Plantilla PDF A4 reutilizable.
- Datos del emisor ficticio configurables.
- Datos del receptor y tabla de productos.
- Neto, IVA, exento y total.
- Banner, marca de agua y timbre:
  - `DOCUMENTO DE SIMULACIÓN — SIN VALIDEZ TRIBUTARIA`
  - `TIMBRE ELECTRÓNICO SIMULADO — SIN VALIDEZ TRIBUTARIA`
- Nombre automático `F{folio}_{rut}_{fecha}.pdf`.
- `LocalDocumentStorage` atómico.
- `pdf_path` en la factura.
- Route Handler para previsualización y descarga.
- Acción de regeneración si el PDF falló.
- Enlace de impresión mediante el visor del navegador.

### Criterios de salida

- La factura emitida genera un PDF legible con todos los datos.
- El archivo queda dentro de `storage/` y no es accesible por ruta pública.
- La descarga usa el nombre correcto y `application/pdf`.
- La previsualización funciona en el navegador.
- El PDF incluye las dos leyendas de simulación.
- No hay código de barras, TED, CAF, firma ni sello que simule autenticidad.
- Un fallo de PDF no revierte la factura emitida.

### Pruebas obligatorias

- Render de PDF y verificación de que comienza con `%PDF`.
- Extracción de texto para comprobar folio, RUT, total y leyendas.
- Nombre de archivo con RUT y fecha de Santiago.
- Descarga y `Content-Disposition`.
- Intento de path traversal en la resolución de storage.
- Regeneración de PDF sin crear una nueva factura.

---

## 8. Fase 6 — Integración, pruebas y cierre

**Objetivo:** demostrar el MVP completo con datos persistentes y corregir los defectos encontrados.

### Trabajo

- Suite E2E completa.
- Pruebas de concurrencia e idempotencia.
- Revisión de accesibilidad básica y responsive.
- Revisión de consultas y transacciones.
- Prueba de reinicio de aplicación y PostgreSQL.
- Respaldo y restauración manual de base + `storage/`.
- Revisión de seguridad local y cabeceras.
- Actualización de documentación y README operativo.
- Corrección de defectos, sin ampliar alcance.

### Criterios de salida

- Los 20 criterios de aceptación del MVP están demostrados.
- `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e` y `npm run build` pasan.
- No hay errores de consola en los flujos principales.
- El flujo completo funciona después de reiniciar PostgreSQL y la aplicación.
- Un clon limpio puede reproducir el entorno con instrucciones documentadas.

---

## 9. Plan de pruebas detallado

### 9.1 Unitarias (Vitest)

**RUT**

- `12.345.678-5` válido.
- `12345678-5` válido.
- `76123456-0` válido.
- K mayúscula y minúscula.
- Dígito verificador incorrecto.
- Formato con espacios o caracteres inválidos.
- Normalización estable para comparar duplicados.

**IVA y redondeo**

- Afecto $1.190.
- Exento.
- Dos afectos.
- Mixto afecto/exento.
- Cantidad mayor a uno.
- $100, $101 y otros bordes de redondeo.
- Verificación de totales por línea y por documento.
- Documento totalmente exento → `FACTURA_EXENTA`.
- Documento con al menos una línea afecta → `FACTURA_AFECTA`.

**Documentos y estados**

- Formato `MOCK-00001`.
- Nombre `F00123_76123456-7_2026-12-28.pdf`.
- Fecha de archivo en `America/Santiago` cerca de medianoche.
- Transiciones válidas e inválidas de factura y venta.
- Mock acepta y Mock rechaza de forma determinista.
- Claves de storage seguras.

### 9.2 Integración con PostgreSQL real

No se mockea la base en estas pruebas.

- Confirmar venta: stock baja exactamente una vez.
- Repetir `idempotency_key`: no hay segunda venta ni segundo movimiento.
- Stock insuficiente: rollback de venta, detalles y movimientos.
- Dos ventas concurrentes por la última unidad: solo una gana.
- Producto inactivo: no se vende.
- Venta con líneas afectas y exentas: totales correctos.
- Factura desde venta: copia exacta de totales y líneas.
- Facturar dos veces la misma venta: la segunda operación falla.
- Dos solicitudes concurrentes de factura: una sola factura.
- Folios concurrentes: únicos.
- Rechazo: evento persistido, venta sigue `CONFIRMADA`, stock sin cambios.
- Reintento: misma factura, sin nuevo movimiento de stock.
- `getStatus(operationId)`: reconciliación de timeout/resultado desconocido; si acepta → `EMITIDA`, si rechaza → `RECHAZADA`, si sigue `PENDIENTE` → mantiene.
- Cantidad positiva: `movimientos_stock.cantidad > 0`; el tipo define suma/resta.
- Relación 1:1 verificada: `BillingService` bloquea venta y factura con `SELECT ... FOR UPDATE`, verifica venta sin factura y factura sin otra venta asociada, y crea el vínculo en una sola transacción.
- Trigger: `DELETE` de factura emitida falla.
- Trigger: modificar un monto de factura emitida falla.
- Cliente y producto históricos no cambian al editar el catálogo.
- RUT y SKU duplicados fallan a nivel de base.

### 9.3 Componentes (React Testing Library)

- Carrito: agregar, quitar, cambiar cantidad y totales.
- Botón de confirmación deshabilitado durante el envío.
- Buscador de productos y estado vacío.
- Formulario de cliente con RUT inválido/válido.
- Autocompletado de cliente existente.
- Selector de venta y precarga de líneas.
- Mensaje de rechazo y acción de reintento.
- Alertas de stock bajo.
- Enlaces de descarga/previsualización.

### 9.4 E2E (Playwright)

1. **Flujo principal:** venta con jugo y bebida → confirmar → facturar → descargar PDF → recargar y ver historial.
2. **Facturación directa:** crear venta desde facturación → verificar stock una sola vez → factura emitida.
3. **Stock insuficiente:** intentar vender más que el stock → mensaje claro → stock intacto.
4. **Doble clic:** doble envío de venta y de factura → una sola operación.
5. **Rechazo y reintento:** RUT configurado para rechazo → factura `RECHAZADA` → reintentar → `EMITIDA`.
6. **Concurrencia de factura:** dos ventas concurrentes intentan la misma factura → exactamente una opera con éxito, la otra es rechazada por conflicto, la factura queda asociada a una sola venta, no se crean vínculos duplicados.
7. **Persistencia:** reiniciar la aplicación y PostgreSQL → los datos siguen.
8. **PDF:** abrir previsualización, verificar encabezado y leyendas, descargar.

### 9.5 Estrategia de base de pruebas

- Base separada `gestiona_dte_test`.
- Migraciones reales con `prisma migrate deploy`.
- Limpieza entre pruebas de integración.
- Un solo worker para integración/E2E que comparte base, para evitar colisiones.
- Nunca usar la base de desarrollo para tests destructivos.
- Los tests de componentes no acceden a la base.

### 9.6 Pruebas manuales obligatorias

- Impresión real desde el visor del PDF.
- Reinicio del contenedor PostgreSQL y de la aplicación.
- Respaldo y restauración de base + `storage/`.
- Revisión visual en escritorio y viewport móvil.
- Navegación por teclado en formularios principales.

---

## 10. Matriz de criterios de aceptación

| # | Criterio | Fase | Evidencia |
|---:|---|---|---|
| 1 | Crear y administrar productos | 2 | E2E + integración. |
| 2 | Precios e indicadores tributarios | 2 | Unitarias + integración. |
| 3 | Registrar ventas | 3 | E2E + integración. |
| 4 | Descontar stock al confirmar | 3 | Integración + E2E. |
| 5 | Impedir venta superior al stock | 3 | Integración concurrente + E2E. |
| 6 | Registrar clientes | 4 | E2E + integración. |
| 7 | Validar RUT | 4 | Unitarias + E2E. |
| 8 | Autocompletar cliente | 4 | Componentes + E2E. |
| 9 | Seleccionar venta existente | 4 | E2E. |
| 10 | Precargar productos | 4 | Componentes + E2E. |
| 11 | Calcular neto, IVA, exento y total | 3-4 | Unitarias + integración. |
| 12 | Emitir factura simulada | 4 | E2E + integración. |
| 13 | No facturar dos veces una venta | 4 | Integración concurrente. |
| 14 | Folio simulado único | 4 | Integración concurrente. |
| 15 | Conservar datos históricos | 4 | Integración de snapshot. |
| 16 | Descargar PDF | 5 | E2E + headers. |
| 17 | Imprimir PDF | 5 | Prueba manual en visor. |
| 18 | Identificar falta de validez tributaria | 5 | Texto extraído del PDF. |
| 19 | Conservar historial de facturas | 4-5 | E2E + persistencia. |
| 20 | Persistir tras reiniciar | 6 | Prueba manual + E2E. |

---

## 11. Definition of Done

Una tarea no está terminada hasta que:

- el comportamiento está implementado y validado en servidor;
- existen pruebas del caso feliz y de los errores relevantes;
- `lint`, `typecheck` y tests pasan;
- la migración aplica desde cero y no es destructiva;
- se verificó con PostgreSQL real;
- no se expusieron secretos ni rutas internas;
- se actualizó la documentación afectada;
- el diff fue revisado para detectar cambios fuera de alcance.

Para las fases con UI, además:

- estados de carga, vacío y error;
- confirmación de operaciones críticas;
- foco y etiquetas accesibles;
- diseño responsive sin perder funcionalidad.

---

## 12. Secuencia y estimación preliminar

| Fase | Tamaño | Estimación indicativa |
|---|---|---|
| 0. Arquitectura | S | Completada documentalmente; pendiente aprobación. |
| 1. Fundación | M | 2-3 días de trabajo efectivo. |
| 2. Productos e inventario | M | 4-5 días. |
| 3. Ventas | M/L | 5-7 días. |
| 4. Clientes y facturación | L | 7-9 días. |
| 5. PDF | M | 3-4 días. |
| 6. Integración y cierre | M/L | 4-6 días. |

La estimación es referencial y no un compromiso de calendario. No incluye cambios de alcance ni integración real con un proveedor.

---

## 13. Compuertas de aprobación

Después de cada fase se presentará:

- resumen de lo implementado;
- pruebas ejecutadas y resultado;
- problemas encontrados y decisiones tomadas;
- diff y archivos relevantes;
- riesgos pendientes;
- propuesta de siguiente fase.

No se avanzará a la siguiente fase sin aprobación expresa.
