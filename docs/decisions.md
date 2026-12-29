# GestionaDTE — Registro de decisiones y riesgos

> **Estado:** Fase 0 — propuesta para aprobación.  
> **Uso:** cada decisión tiene contexto, resolución propuesta y consecuencias. Las marcadas como **bloqueantes** necesitan una respuesta antes de iniciar la Fase 1.

---

## 1. Decisiones bloqueantes

| ID | Decisión propuesta | Recomendación | Alternativa si no se aprueba |
|---|---|---|---|
| A1 | Mover el repositorio fuera de OneDrive antes de instalar dependencias. | **Sí.** Evita bloqueos de archivos, sincronización de `node_modules` y fallos del watcher. | Mantenerlo en OneDrive con exclusiones, asumiendo inestabilidad. |
| A2 | Usar Prisma 7.10.1, última 7.x, aunque ya exista Prisma 8.0.1. | **Sí**, por requisito explícito. | Autorizar Prisma 8, lo que cambia la condición del proyecto. |
| A3 | Tratar `RECHAZADA` como estado definitivo y reconciliar los resultados transitorios o desconocidos mediante `getStatus(operationId)`, sin reintentos ciegos. | **Sí.** Un rechazo definitivo no es un error de comunicación; la reconciliación evita duplicados. | Permitir reintentar manualmente la misma factura rechazada, con el riesgo tributario que implica. |
| A4 | No persistir ventas en estado `BORRADOR` durante el MVP. | **Sí.** El carrito vive en el navegador hasta confirmar. | Implementar borradores persistidos, ampliando alcance. |
| A5 | Derivar `FACTURA_AFECTA` o `FACTURA_EXENTA` según las líneas. | **Sí.** Un documento totalmente exento no debería presentarse como afecto. | Emitir siempre `FACTURA_AFECTA` con monto exento. |
| A6 | Dejar `folio_simulado`, `fecha_aceptacion` y `fecha_emision_efectiva` nulos hasta que la emisión sea aceptada; `fecha_solicitud` se registra al crear. | **Sí.** Un rechazo no consume folio ni fecha de emisión. | Reservar folio al crear la factura y consumirlo aunque falle. |
| A7 | Agregar `secuencias`, `factura_eventos`, idempotencia de venta, columnas de proveedor y triggers. | **Sí.** Es el mínimo para cumplir integridad y auditoría. | No agregarlas, aceptando folios duplicados o pérdida de historial. |
| A8 | No implementar ajustes manuales de stock en el MVP. | **Sí.** Solo ventas y entradas iniciales modifican stock. | Agregar una pantalla de ajustes, fuera de alcance. |
| A9 | Fijar TypeScript 5.9.3, no 7.1.2. | **Sí.** Es la línea recomendada por Prisma 7 y reduce riesgo de incompatibilidad. | Adoptar TypeScript 7 con validación adicional. |
| A10 | Ejecutar solo en localhost y sin autenticación. | **Sí.** Es el alcance declarado. | Añadir autenticación y autorización antes de exponer. |
| A11 | Usar PostgreSQL 18. | **Sí.** Está soportado por Prisma 7. | Usar PostgreSQL 17 si se prefiere una mayor anterior. |
| A12 | Mantener `ventas.factura_id` sin `UNIQUE`; el MVP exige relación 1:1 en `BillingService`, comprobando en la misma transacción que la venta no tenga factura y que la factura no tenga otra venta asociada. | **Sí.** Permite la extensibilidad futura sin perder la restricción del MVP. | Relación uno-a-uno permanente, perdiendo la extensibilidad pedida. |
| A13 | Fijar un máximo de negocio de 2.000.000.000 CLP por campo monetario. | **Sí.** Evita desbordes de `integer`. | Migrar a `bigint` y adaptar toda la cadena. |
| A14 | Fijar Node.js 24.24.0 LTS como versión objetivo. | **Reemplazada en Fase 1:** el entorno solo dispone de Node 26.15.0; `.node-version` y `engines` se actualizaron a `26.15.0` con aprobación del usuario. | Instalar Node 24 LTS y revertir el pin. |
| A15 | Hacer obligatorio `BillingProvider.getStatus(operationId)` y prohibir reintentos ciegos ante resultados desconocidos. | **Sí.** Permite reconciliar sin duplicar documentos. | Dejar la factura `PENDIENTE` indefinidamente sin consulta. |
| A16 | Almacenar `movimientos_stock.cantidad` siempre positiva, con el tipo de movimiento definiendo el efecto; reservar `AJUSTE_AUMENTA`/`AJUSTE_DISMINUYE` para el futuro. | **Sí.** Evita mezclar convenciones; el MVP solo emite `ENTRADA` y `SALIDA`. | Usar cantidades con signo, más propenso a errores. |

### Respuesta esperada

Se puede aprobar en bloque:

> “Apruebo Fase 0 y las decisiones A1–A16.”

O indicar excepciones:

> “Apruebo, excepto A3 y A7.”

Sin esa respuesta no se inicia la instalación ni la implementación.

---

## 2. Decisiones de arquitectura

### D-001 — Monolito modular, no microservicios

**Contexto:** una sola aplicación, un solo equipo y un MVP local.  
**Decisión:** Next.js como frontend y backend, con módulos internos separados por responsabilidad.  
**Consecuencia:** despliegue simple y transacciones locales. La separación se mantiene por reglas de dependencia, no por procesos.  
**Rechazado:** microservicios, backend Express/Nest separado, colas.

### D-002 — Next.js App Router con Server Actions para mutaciones

**Contexto:** se necesita una interfaz rápida y pocos endpoints.  
**Decisión:** Server Components para lectura, Server Actions para mutaciones y Route Handlers solo para PDF/salud.  
**Consecuencia:** menos superficie HTTP y menos duplicación. Las pruebas E2E se hacen desde la UI; las de servicios, directamente contra la capa de aplicación.  
**Rechazado:** API REST CRUD paralela.

### D-003 — PostgreSQL como única fuente de verdad

**Contexto:** integridad de stock, folios, ventas y facturas.  
**Decisión:** todas las operaciones críticas se resuelven en PostgreSQL, con transacciones y restricciones.  
**Consecuencia:** no se confía en el navegador ni en memoria del proceso.

### D-004 — Dinero entero y redondeo por línea

**Contexto:** CLP no usa decimales y el IVA es 19%.  
**Decisión:** montos `integer`; precios de catálogo con IVA incluido; neto por línea con half-up entero; IVA = bruto − neto.  
**Consecuencia:** no hay flotantes en operaciones monetarias y los totales cuadran.  
**Riesgo:** la regla exacta del SII para una futura integración real deberá contrastarse.

### D-005 — La factura copia, no recalcula

**Contexto:** el precio puede cambiar después de la venta.  
**Decisión:** la factura copia líneas y totales de la venta; valida la suma, pero no vuelve a aplicar IVA.  
**Consecuencia:** se evita el doble IVA y se preserva la fotografía histórica.

### D-006 — Relación venta-factura

**Contexto:** el MVP usa una venta por factura, pero el modelo debe soportar varias.  
**Decisión:** `ventas.factura_id` es una FK nullable, **sin `UNIQUE`**. Cada venta tiene un solo valor; varias ventas podrían apuntar a la misma factura en el futuro. `BillingService` impone la relación 1:1 verificando en la misma transacción que: la venta no tenga factura, y que la factura no tenga otra venta asociada.  
**Consecuencia:** el MVP mantiene una venta por factura; la base queda preparada para el futuro con ventas compartiendo factura.

### D-007 — Una factura por operación, no por reintento

**Contexto:** doble clic, red o concurrencia.  
**Decisión:** `facturas.idempotency_key` (UUID v7) único. La factura se crea con su UUID (usado como `operationId`) **antes** de llamar al proveedor; si el cliente ya existe por idempotencia, se devuelve directamente. Un reintento de la misma operación devuelve la factura existente; un rechazo se reintenta sobre la misma factura.  
**Consecuencia:** el UUID persiste antes de la llamada al proveedor y sirve también para `getStatus(operationId)`.

### D-008 — Stock se descuenta al confirmar la venta

**Contexto:** el requisito es explícito y la factura puede emitirse después.  
**Decisión:** la transacción de venta actualiza stock y crea movimientos. La factura no toca stock.  
**Consecuencia:** facturar una venta confirmada no produce un segundo descuento.

### D-009 — Folio al aceptar, no al crear

**Contexto:** una factura `PENDIENTE` o `RECHAZADA` no es un documento emitido.  
**Decisión:** `folio_simulado`, `fecha_aceptacion` y `fecha_emision_efectiva` se asignan cuando el proveedor acepta. `fecha_solicitud` se registra al crear la factura `PENDIENTE`. `BillingService` asigna el folio vía `SequenceService` tras confirmar la aceptación; el Mock no devuelve folio.  
**Consecuencia:** un rechazo no consume folio; los tres campos son nulos hasta `EMITIDA`.

### D-010 — Rechazo terminal; reconciliación vía getStatus

**Contexto:** el Mock no informa errores; el SII puede tardar o fallar. Un timeout no implica rechazo.  
**Decisión:** tratar `RECHAZADA` como estado terminal. Un rechazo definitivo no se reintenta con los mismos datos; la venta sigue `CONFIRMADA` y la factura `RECHAZADA`. Para resultados transitorios o desconocidos, se llama a `BillingProvider.getStatus(operationId)` antes de cualquier reintento; si el proveedor ya aceptó, se finaliza `EMITIDA`; si rechazó, se marca `RECHAZADA`; si sigue `PENDIENTE`, se mantiene y se registra evento.  
**Consecuencia:** evita duplicados y respeta la semántica tributaria del rechazo.

### D-011 — Inmutabilidad en aplicación y base

**Contexto:** una factura emitida no debe cambiar.  
**Decisión:** servicios sin métodos de edición/borrado y triggers que bloquean `DELETE` y modificaciones de datos históricos.  
**Consecuencia:** la protección no depende de que la UI oculte un botón.  
**Coste:** las migraciones incluyen SQL adicional y pruebas específicas.

### D-012 — Tipos documentales

**Contexto:** se pide preparar factura afecta, exenta y nota de crédito.  
**Decisión:** el enum incluye los tres. El MVP emite `FACTURA_AFECTA` si hay al menos una línea afecta y `FACTURA_EXENTA` si todas son exentas. `NOTA_CREDITO` no se emite.  
**Consecuencia:** el modelo queda preparado sin implementar un flujo legal incompleto.

### D-013 — Almacenamiento local tras un puerto

**Contexto:** no se debe exponer `storage/` ni acoplar la facturación al disco.  
**Decisión:** `DocumentStorage` con implementación local atómica; la base guarda una clave lógica.  
**Consecuencia:** se puede sustituir por otro almacenamiento sin cambiar la facturación.

### D-014 — PDF en servidor

**Contexto:** el PDF debe ser estable, descargable e imprimible.  
**Decisión:** `@react-pdf/renderer` en un Route Handler/Node runtime; no se renderiza en el cliente.  
**Consecuencia:** menos bundle de navegador y una sola plantilla.  
**Riesgo:** verificar bundling con Next/Turbopack y fuentes con acentos.

### D-015 — Sin autenticación, solo localhost

**Contexto:** el MVP no incluye usuarios ni roles.  
**Decisión:** no se simula autenticación. Se escucha en `127.0.0.1` y se muestra una advertencia.  
**Consecuencia:** cualquier proceso local puede acceder. No se debe desplegar en Internet ni en una red compartida.  
**No se implementa:** login, sesiones, permisos, recuperación de contraseña.

### D-016 — TypeScript 5.9.3

**Contexto:** TypeScript 7.1.2 es la última versión, pero Prisma 7 recomienda 5.9.x.  
**Decisión:** fijar 5.9.3 y modo estricto.  
**Consecuencia:** menor riesgo de incompatibilidad. Se revisará al actualizar Prisma.

### D-017 — Prisma 7.10.1

**Contexto:** Prisma 8.0.1 ya está publicado; el requisito exige 7.x.  
**Decisión:** fijar 7.10.1, documentación `/docs/orm/v7/`, generador `prisma-client`, adapter `pg`.  
**Consecuencia:** se evita mezclar APIs. Se acepta el riesgo de no recibir nuevos parches 7.x.

### D-018 — Node 24.24.0 (reemplazada en Fase 1)

**Contexto:** el requisito original pedía Node 24 LTS, pero el entorno solo tiene Node 26.15.0 instalado (sin nvm).  
**Decisión:** inicialmente fijar 24.24.0; en Fase 1, con aprobación del usuario, se actualizó `.node-version` y `engines` a `26.15.0`.  
**Consecuencia:** el proyecto usa el runtime disponible; si se requiere 24 LTS, se reinstala el pin y el runtime.  
**Nota:** Node 26 también es LTS.

### D-019 — Seed idempotente

**Contexto:** se necesita demostración reproducible.  
**Decisión:** upserts por RUT/SKU y secuencias iniciales; sin facturas ni folios consumidos.  
**Consecuencia:** se puede reiniciar el entorno sin duplicar datos.

### D-020 — Sin borrados físicos

**Contexto:** trazabilidad histórica.  
**Decisión:** productos y clientes se desactivan; ventas/facturas no se borran. FKs `RESTRICT`.  
**Consecuencia:** no hay “eliminar” en la UI para entidades con historial.

### D-021 — Fechas en UTC, presentación en Santiago

**Contexto:** el usuario está en Chile y el nombre del PDF usa fecha local.  
**Decisión:** almacenar `timestamptz`; mostrar y nombrar con `America/Santiago`.  
**Consecuencia:** no hay fechas de archivo del día anterior por usar UTC.

### D-022 — Límite monetario

**Contexto:** `integer` de PostgreSQL tiene un máximo de 2.147.483.647.  
**Decisión:** validar un máximo de 2.000.000.000 CLP por campo.  
**Consecuencia:** suficiente para el MVP; se rechaza con mensaje claro si se supera.

### D-023 — Sin ajustes manuales de stock

**Contexto:** el módulo pide consultar stock y movimientos, no corregirlos.  
**Decisión:** solo ventas y entradas iniciales modifican stock en el MVP.  
**Consecuencia:** una corrección manual requerirá una fase futura con movimiento `AJUSTE`.

### D-024 — Pruebas contra PostgreSQL real

**Contexto:** los errores más costosos están en transacciones y restricciones.  
**Decisión:** integración con base real, no mocks de Prisma.  
**Consecuencia:** pruebas más lentas pero confiables.

### D-025 — Historial de estados de la venta

**Contexto:** el requisito pide historial de estados y la factura ya tiene `factura_eventos`.  
**Decisión:** el MVP audita las transiciones de la factura en `factura_eventos`. La venta conserva su estado actual, su fecha de creación, sus movimientos de stock y el vínculo a la factura; no se crea una tabla `venta_eventos` para dos transiciones triviales.  
**Consecuencia:** el historial exigido se concentra en el documento tributario simulado. Si se requiere auditoría detallada por venta, se añadirá en una fase posterior con migración no destructiva.

---

## 3. Contradicciones y errores detectados

### C-001 — `UNIQUE` en `ventas.factura_id`

**Problema:** una restricción única en la FK impediría que dos ventas apunten a la misma factura.  
**Resolución:** FK nullable sin `UNIQUE`; el servicio bloquea la venta y el MVP limita una venta por factura.  
**Estado:** corregido en esta propuesta.

### C-002 — Folio obligatorio en facturas pendientes o rechazadas

**Problema:** si el folio se asigna antes del proveedor, un rechazo consume un folio; si se asigna después, no puede ser `NOT NULL`.  
**Resolución:** `folio_simulado`, `fecha_aceptacion` y `fecha_emision_efectiva` nulos hasta `EMITIDA`; check de consistencia.  
**Estado:** cerrado.

### C-003 — `BORRADOR` sin flujo de borrador

**Problema:** el estado existe, pero no se pidió persistir carritos.  
**Resolución:** el enum se conserva; el MVP solo persiste `CONFIRMADA`.  
**Estado:** decisión A4.

### C-004 — “No flotantes” con tasa 19%

**Problema:** usar `1.19` introduce un flotante en una operación monetaria.  
**Resolución:** fórmula entera con numerador/denominador y half-up.  
**Estado:** cerrado.

### C-005 — Sin autenticación y `creado_por`

**Problema:** no existe un usuario real que poblar.  
**Resolución:** `creado_por` queda `NULL`; no se inventa un usuario.  
**Estado:** cerrado.

### C-006 — PDF dentro de la transacción de emisión

**Problema:** un fallo de disco revertiría una factura ya aceptada.  
**Resolución:** la emisión se confirma antes; el PDF es un efecto posterior reintentable.  
**Estado:** cerrado.

### C-007 — `xml_path` y nota de crédito

**Problema:** preparar campos puede interpretarse como implementar la función.  
**Resolución:** columnas y enum reservados; no hay UI, endpoint ni generación.  
**Estado:** cerrado.

### C-008 — Prisma 7 frente a Prisma 8

**Problema:** usar la mayor anterior puede implicar falta de soporte.  
**Resolución:** se respeta el requisito, se fija la última 7.x y se documenta el riesgo.  
**Estado:** decisión A2.

### C-009 — Entorno en OneDrive

**Problema:** OneDrive puede bloquear `node_modules`, `.next` y archivos generados.  
**Resolución:** mover el proyecto fuera de OneDrive.  
**Estado:** decisión A1, pendiente.

### C-010 — Node 26 instalado

**Problema:** el runtime local no coincide con el solicitado.  
**Resolución:** fijar el runtime disponible (Node 26.15.0) en `.node-version` y `engines`, con aprobación del usuario.  
**Estado:** decisión A14, resuelta en Fase 1 (D-018 actualizada).

### C-011 — Factura exenta y factura afecta con exentos

**Problema:** una factura afecta puede incluir líneas exentas; una factura exenta no debería incluir afectas.  
**Resolución:** si hay al menos una línea afecta, el documento es `FACTURA_AFECTA`; si todas son exentas, `FACTURA_EXENTA`.  
**Estado:** decisión A5.

### C-012 — “No eliminar facturas” solo en la UI

**Problema:** ocultar el botón no impide un `DELETE` SQL o un error de código.  
**Resolución:** triggers de base de datos y pruebas directas.  
**Estado:** cerrado.

### C-013 — Doble clic y concurrencia

**Problema:** deshabilitar el botón no protege ante dos pestañas o reintentos de red.  
**Resolución:** claves de idempotencia únicas, transacciones y bloqueo de la venta.  
**Estado:** cerrado.

### C-014 — Fecha del nombre de archivo

**Problema:** usar UTC puede producir un día distinto al de la fecha mostrada en Chile.  
**Resolución:** calcular el nombre en `America/Santiago`.  
**Estado:** cerrado.

---

## 4. Riesgos

| Riesgo | Prob. | Impacto | Mitigación | Residual |
|---|---|---|---|---|
| OneDrive bloquea archivos o sincroniza artefactos | Alta | Alto | Mover el repo fuera de OneDrive; `.gitignore` para `node_modules`, `.next`, `storage`. | Bajo si se mueve. |
| Prisma 7 deja de recibir parches | Media | Medio | Fijar 7.10.1, vigilar avisos, plan de upgrade a 8. | Medio. |
| No hay autenticación y el servicio se expone | Baja si se respeta localhost | Crítico | Enlazar a `127.0.0.1`, advertencia, no desplegar. | Bajo local; alto si se ignora. |
| Redondeo distinto al SII real | Media | Alto al integrar | Documentar y probar; contrastar antes de producción. | Medio. |
| PDF falla por bundling/fuentes | Media | Medio | Runtime Node.js, fuente embebida, prueba de build temprana. | Bajo. |
| Pérdida de `storage/` | Media | Alto | Respaldo manual de base + documentos; ruta privada. | Medio. |
| Factura queda `PENDIENTE` tras una caída | Baja | Medio | Reintento con el mismo `operationId`; sin colas. | Bajo. |
| Dos reintentos concurrentes llaman al Mock | Baja | Bajo | No crean facturas ni stock duplicado; se registran eventos. | Bajo en MVP. |
| Totales superan `integer` | Baja | Medio | Límite 2.000 millones y validación. | Bajo. |
| Pruebas E2E inestables por base compartida | Media | Medio | Base de test dedicada, workers limitados, limpieza. | Bajo. |
| Node 26 usado por error | Media | Medio | `engine-strict`, `.node-version`, verificación al arrancar. | Bajo. |
| Migración destructiva accidental | Baja | Alto | Migraciones versionadas, revisión, respaldo, no `db push`. | Bajo. |
| Alcance crece con notas de crédito, SII o auth | Media | Alto | Lista explícita de fuera de alcance y compuertas por fase. | Medio. |
| El PDF parece un documento oficial | Baja | Alto | Leyendas, watermark, timbre simulado, sin logos del SII. | Bajo. |
| Datos personales en logs | Baja | Medio | No registrar bodies completos; revisar logging. | Bajo. |

---

## 5. Fuera de alcance confirmado

No se implementará en este MVP:

- autenticación, usuarios, roles o permisos;
- integración real con SII o proveedor DTE;
- XML DTE, firma digital, CAF, TED, folios autorizados o envío al SII;
- notas de crédito o débito;
- boletas electrónicas tributarias;
- libros de compras/ventas, contabilidad o cierres de caja;
- envío por correo/WhatsApp;
- consulta externa de RUT;
- colas, reintentos automáticos o workers;
- múltiples sucursales, pagos o aplicación móvil;
- analítica avanzada;
- ajustes manuales de inventario;
- eliminación física de documentos históricos.

---

## 6. Criterio de aprobación

La Fase 0 queda aprobada cuando el usuario confirma:

1. el lugar del repositorio;
2. Node.js 26.15.0 (A14 actualizada en Fase 1);
3. Prisma 7.10.1;
4. TypeScript 5.9.3;
5. la relación venta-factura sin `UNIQUE` en la FK;
6. el folio asignado al aceptar;
7. el reintento manual de la misma factura rechazada;
8. la ausencia de `BORRADOR` persistido;
9. los tipos documentales derivados;
10. las tablas/columnas/triggers adicionales;
11. la ausencia de ajustes manuales de stock;
12. el límite monetario;
13. la ejecución exclusivamente local sin autenticación;
14. Node.js 26.15.0 (runtime disponible; ver A14/D-018);
15. `getStatus(operationId)` obligatorio para reconciliación de resultados desconocidos;
16. cantidades positivas en `movimientos_stock` con `AJUSTE_AUMENTA`/`AJUSTE_DISMINUYE` reservados.

> "Apruebo Fase 0 y las decisiones A1–A16."

Si alguna de estas decisiones no se aprueba, se ajustará el diseño antes de escribir código.
