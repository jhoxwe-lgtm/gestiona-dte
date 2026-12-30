# GestionaDTE — Arquitectura de la solución

> **Estado:** Fase 0 — propuesta para aprobación.  
> **Fecha de análisis:** 2026-12-28.  
> **Alcance:** MVP local, simulación tributaria, sin autenticación y sin integración real con el SII.  
> **Regla de esta fase:** no se ha creado código de aplicación, no se han instalado dependencias y no se ha inicializado la base de datos.

---

## 1. Resumen ejecutivo

El proyecto es viable con el alcance planteado. La combinación Next.js 16 + PostgreSQL + Prisma 7 es adecuada para un monolito modular de un solo despliegue. La decisión más importante no es tecnológica sino de dominio: **la venta y la factura deben tener ciclos de vida separados, con una frontera transaccional clara y una fotografía histórica inmutable**.

La propuesta mantiene los tres módulos pedidos y añade únicamente los elementos necesarios para cumplir integridad, idempotencia y auditoría:

- una tabla de secuencias para folios y números internos;
- una tabla de eventos de factura para historial de estados e intentos;
- claves de idempotencia también en ventas;
- una clave foránea nullable `ventas.factura_id` y un bloqueo de la venta durante la facturación;
- disparadores de base de datos para impedir borrados y modificaciones de documentos emitidos;
- un contrato explícito para el proveedor de facturación y otro para almacenamiento.

La interfaz seguirá limitada a **una venta por factura**. El modelo relacional permitirá varias ventas por factura en el futuro sin migración destructiva.

### Evaluación general

| Dimensión | Evaluación | Comentario |
|---|---|---|
| Claridad del alcance | Alta | Los tres módulos y el flujo principal están bien definidos. |
| Complejidad del MVP | Media | La parte difícil es la integridad transaccional, no la interfaz. |
| Arquitectura | Adecuada | Monolito modular con puertos para facturación y almacenamiento. |
| Riesgo tributario | Controlado | Todo documento se marca como simulación y no se implementa XML/firma/CAF. |
| Riesgo operativo | Medio | Sin autenticación, el sistema solo debe ejecutarse en localhost. |
| Riesgo de mantenimiento | Medio | Prisma 7 ya no es la mayor vigente; se debe aceptar conscientemente. |

---

## 2. Stack definitivo y justificación

### 2.1 Versiones propuestas

Las versiones se fijarán de forma exacta en `package.json` y en `package-lock.json`; no se usarán rangos `^` o `~` para las dependencias principales.

| Componente | Versión propuesta | Justificación |
|---|---:|---|
| Node.js | **24.24.0 LTS (propuesta)** | Versión objetivo, pendiente de verificar en el entorno real y de aprobar su instalación. No se asume instalada. |
| npm | **11.21.3** | Versión asociada a Node 24.24.0. Se usará `npm ci`. |
| Next.js | **16.5.3** | Última estable disponible; App Router, Server Actions y Route Handlers. |
| React / React DOM | **19.3.1** | Compatible con Next 16.5.3 y con `@react-pdf/renderer` 4.9.2. |
| TypeScript | **5.9.3** | Prisma 7 recomienda 5.9.x. TypeScript 7.1.2 existe, pero no se adopta sin validación conjunta de Next/Prisma. |
| Tailwind CSS | **4.3.5** | Última estable; configuración CSS-first, compatible con shadcn/ui actual. |
| shadcn/ui (CLI) | **4.24.1** | Genera componentes locales, sin dependencia de un runtime propietario. |
| Lucide React | **1.96.0** | Iconografía solicitada; compatible con React 19. |
| React Hook Form | **7.94.0** | Formularios controlados y validación integrada con Zod. |
| Zod | **4.6.7** | Validación compartida de entrada/salida; compatible con `@hookform/resolvers` 7.0.37. |
| PostgreSQL | **18.x** | Soportado por Prisma 7. La revisión exacta y el digest de la imagen se fijarán en Fase 1. |
| Prisma CLI / Client | **7.10.1** | Última 7.x verificada. Mantiene correcciones y seguridad hasta junio de 2028, pero ya no recibe nuevas funcionalidades. Se usa `prisma-client`, no `prisma-client-js`. |
| `@prisma/adapter-pg` | **7.10.1** | Prisma 7 exige un driver adapter; se usa el adaptador oficial de PostgreSQL. |
| `pg` | **8.23.1** | Driver subyacente del adaptador. |
| `@react-pdf/renderer` | **4.9.2** | Generación de PDF en servidor; declara soporte para React 19. |
| Vitest | **2.0.0** (instalada; propuesta inicial 5.1.2) | Pruebas unitarias/integración. Se conserva 2.0.0 instalada en Fase 1. |
| Playwright | **1.47.0** (instalada; propuesta inicial 1.66.1) | Pruebas E2E de los flujos principales. Se conserva 1.47.0 instalada en Fase 1. |
| ESLint | **9.32.0** (instalada; propuesta inicial 10.17.0) | Análisis estático; compatible con `eslint-config-next@16.5.3` y `@typescript-eslint/*@8.79.0`. |
| `@types/react` / `@types/react-dom` | **19.x** | Alineados en Fase 1.1 con React 19.3.1. |
| Prettier | **3.10.3** | Formato uniforme. |

### 2.2 Prisma 7.10.1 frente a Prisma 8.0.1

Prisma **8.0.1** es la versión estable más reciente. La última 7.x es **7.10.1**. La rama 7.x mantiene soporte de correcciones y seguridad hasta **junio de 2028**, pero ya no recibe nuevas funcionalidades. La propuesta **mantiene Prisma 7.10.1** por estos motivos:

- es un requisito explícito del proyecto;
- el MVP no necesita capacidades nuevas de Prisma 8;
- cambiar de mayor durante la Fase 0 introduciría una migración no solicitada y mayor riesgo;
- la rama 7.x tiene una ventana de soporte suficiente para construir y estabilizar el MVP.

La propuesta respeta la restricción y deja constancia de que:

- se usará exclusivamente documentación con prefijo `/docs/orm/v7/`;
- no se copiarán ejemplos de Prisma 8;
- `prisma.config.ts` reemplaza la URL del `datasource`;
- el cliente se genera en `src/generated/prisma` y no en `node_modules`;
- se requiere el adaptador `@prisma/adapter-pg`;
- el proyecto será ESM (`"type": "module"`).

**Consecuencia:** Prisma 7 no recibirá nuevas funcionalidades. Antes de junio de 2028 debe existir un plan de upgrade a Prisma 8, o antes si aparece una vulnerabilidad que afecte la versión fijada. No se cambiará de versión sin una recomendación técnica, pruebas y aprobación expresa. El MVP no se bloquea por esta decisión.

### 2.3 TypeScript 5.9.3 frente a TypeScript 7.1.2

TypeScript 7.1.2 es la última versión publicada, pero Prisma 7 documenta 5.9.x como versión recomendada y `eslint-config-next@16.5.3` declara el rango `>=4.8.4 <6.1.0`. TypeScript 7 queda fuera del rango soportado por la cadena actual. Se fija 5.9.3 y se revisará en una fase posterior.

### 2.4 Lo que no se incorpora

- No hay backend separado, NestJS, Express ni microservicios.
- No hay Redis, colas, workers ni cron.
- No hay MongoDB.
- No hay autenticación, usuarios, roles ni permisos.
- No hay integración real con SII, certificados, CAF, firma digital ni XML DTE.
- No hay correo, WhatsApp, pagos, sucursales, cierres de caja ni aplicación móvil.
- No se añaden librerías de estado global: el estado del carrito es local al formulario y el servidor es la autoridad.

---

## 3. Principios arquitectónicos

1. **Monolito modular.** Una sola aplicación Next.js y una sola base PostgreSQL. Los módulos se separan por código, no por procesos.
2. **El servidor es la autoridad.** Precios, stock, impuestos, folios e idempotencia se calculan y validan en el servidor. El navegador solo previsualiza.
3. **Dinero entero.** Todos los montos CLP se almacenan como enteros. No se usan `number` con decimales para cálculos monetarios.
4. **Documento como fotografía.** Venta y factura conservan nombre, SKU, precio, tipo de IVA y datos del receptor al momento de la operación.
5. **Una venta y una factura en el MVP.** `ventas.factura_id` es un único valor nullable y la columna **no** es única: varias ventas podrán apuntar a la misma factura en el futuro. En el MVP `BillingService` impone la relación 1:1 en la misma transacción: bloquea la venta, comprueba que no tenga factura y comprueba que la factura no tenga ya otra venta asociada.
6. **Stock una sola vez.** El descuento ocurre al confirmar la venta, dentro de la misma transacción que crea la venta y sus movimientos.
7. **Proveedor desacoplado.** La aplicación no conoce detalles del SII ni de un proveedor externo; conoce el contrato `BillingProvider`.
8. **Sin efectos externos dentro de una transacción.** La llamada al proveedor y la generación de PDF ocurren fuera de la transacción de base de datos.
9. **Fallar de forma explícita.** Los errores de negocio tienen código, mensaje comprensible y no se transforman en facturas nuevas.
10. **Sin sobreingeniería.** No se crea un repositorio genérico por tabla ni una capa de casos de uso vacía. Los servicios de aplicación usan Prisma directamente cuando no existe una frontera Externa.

---

## 4. Arquitectura general

```mermaid
flowchart LR
    V[Vendedor] --> B[Next.js en navegador]
    B -->|Server Actions| A[App Router / adaptadores HTTP]
    B -->|GET PDF| R[Route Handler de documentos]

    A --> S[Servicios de aplicación]
    R --> DS[DocumentService]
    DS --> ST[DocumentStorage]

    S --> DB[(PostgreSQL 18)]
    S --> BP[BillingProvider]
    BP --> MB[MockBillingProvider]

    S --> PDF[PdfService]
    PDF --> ST
    ST --> L[storage/mock/facturas]

    S --> SEQ[SequenceService]
    SEQ --> DB

    A -. sin integración .-> SII[SII / proveedor real]
    BP -. puerto futuro .-> SII
```

### Capas y reglas de dependencia

```text
app/ y components/          →  modules/*/application, modules/*/schemas
modules/*/application       →  modules/*/domain, lib, puertos
modules/*/infrastructure    →  Prisma, adaptadores concretos
modules/*/domain            →  sin Next.js, sin Prisma, sin React
providers/*                 →  contratos + implementaciones concretas
```

- Las páginas y Server Actions no contienen reglas de negocio; validan forma, llaman a un servicio y traducen errores.
- Los servicios de aplicación controlan transacciones y límites de caso de uso.
- El dominio contiene funciones puras: cálculo de IVA, validación de RUT, máquinas de estado y reglas de folio.
- La infraestructura contiene Prisma, el sistema de archivos y el reloj.
- No se permite que un componente cliente importe Prisma, variables de entorno del servidor ni el generador de PDF.

### Decisiones de Next.js

- **Server Components** para lecturas y composición de páginas.
- **Server Actions** para mutaciones iniciadas desde formularios.
- **Route Handlers** solo para servir/descargar PDF y, si hiciera falta, un endpoint de salud. No se crea una API REST CRUD paralela.
- Las rutas de PDF usan runtime Node.js y `export const runtime = "nodejs"`.
- No se usa `use cache` ni caché persistente para datos comerciales. Las lecturas son dinámicas para evitar mostrar stock o estados obsoletos.
- El PDF se genera en el servidor; no se envía `@react-pdf/renderer` al navegador.

---

## 5. Módulos y responsabilidades

### 5.1 Productos

- Crear, editar, desactivar y consultar productos.
- Precio de venta entero, con IVA incluido.
- Tipo de IVA `AFECTO` o `EXENTO`.
- SKU opcional, normalizado y único cuando existe.
- Stock mínimo y alerta de stock bajo.
- Nunca se borra físicamente un producto; se desactiva.
- El stock no se edita desde el formulario de producto. Se modifica por movimientos.

### 5.2 Inventario

- Stock actual y stock mínimo.
- Movimientos auditables.
- Descuento automático al confirmar una venta.
- Entrada inicial al crear un producto con stock inicial.
- Reposición manual de stock mediante una entrada con cantidad positiva y motivo.
- Consulta de movimientos por producto.
- No se implementan compras, proveedores, órdenes de compra ni ajustes avanzados. En el MVP solo se emiten movimientos `ENTRADA` y `SALIDA`; la tabla reserva variantes futuras de ajuste (`AJUSTE_AUMENTA` / `AJUSTE_DISMINUYE`) para no mezclar convenciones.

### 5.3 Ventas

- Carrito con productos activos.
- Validación de stock y precios en servidor.
- Confirmación transaccional.
- Movimiento de stock único por venta/producto.
- Historial y estado de facturación.
- Venta confirmada no editable ni eliminable.
- `BORRADOR` queda reservado; el MVP persiste solo ventas confirmadas.

### 5.4 Clientes

- Búsqueda y autocompletado por RUT local.
- Validación módulo 11.
- La validación comprueba el dígito verificador, no la existencia del RUT ni su habilitación ante el SII.
- Crear/editar/desactivar clientes.
- RUT normalizado y único.
- El correo y el teléfono son datos de contacto opcionales; no bloquean la emisión.
- La factura conserva una copia de los datos; editar el cliente no altera facturas anteriores.

### 5.5 Facturación

- Emisión desde una venta existente.
- Emisión directa creando primero una venta confirmada.
- Snapshot de emisor, receptor y líneas.
- Estados, folio, intentos e historial.
- Idempotencia.
- Sin edición ni borrado después de emitida.
- Sin transición a `ANULADA` en el MVP, bloqueada también en base de datos.

### 5.6 Documentos

- Plantilla PDF reutilizable.
- Marca de agua y timbre simulado.
- Generación, almacenamiento y descarga.
- Previsualización y impresión mediante el visor del navegador.
- Referencia `pdf_path` en la factura.
- `xml_path` reservado y siempre nulo en Fase 1.

---

## 6. Servicios de aplicación

| Servicio | Responsabilidad | Transacción |
|---|---|---|
| `ProductService` | CRUD lógico de productos, validación de precio/SKU, activación. | Una operación por caso de uso. |
| `InventoryService` | Consulta de stock/movimientos y registro de movimientos. | Participa en la transacción de venta. |
| `InventoryService.replenish` | Entrada manual de stock con motivo, cantidad positiva e idempotencia. | Transacción producto + movimiento `ENTRADA`. |
| `CustomerService` | Búsqueda por RUT, alta/edición, desactivación. | Una operación. |
| `SalesService` | Confirmar venta, calcular líneas, descontar stock, listar ventas. | Sí: venta + detalles + stock + movimientos. |
| `BillingService` | Crear factura, snapshot, invocar proveedor, reconciliar mediante `getStatus`, finalizar estado y asignar folio con `SequenceService`. | Varias transacciones cortas; proveedor fuera de ellas. |
| `PdfService` | Renderizar la factura y guardar el archivo. | No usa transacción de BD durante el render. |
| `DocumentService` | Resolver metadatos y servir un PDF existente. | Solo lectura. |
| `DashboardService` | Consultas agregadas básicas. | Solo lectura. |
| `SequenceService` | Asignar números internos y folios. | Dentro de la transacción que los necesita. |

### Reglas de transacción

- Se usa una transacción interactiva de Prisma para confirmar ventas y para crear la factura en estado `PENDIENTE`.
- La llamada `BillingProvider.emit()` **nunca** se hace dentro de una transacción abierta.
- Al vincular una venta a una factura, en la misma transacción se bloquean **ambas filas** (`SELECT ... FOR UPDATE` sobre `ventas` y sobre `facturas`):
  1. Bloquear la venta por `id`.
  2. Bloquear la factura por `id`.
  3. Verificar que `ventas.factura_id` sea `NULL`.
  4. Verificar que `facturas.factura_id` no tenga otra venta asociada (consultando ventas por esa factura).
  5. Crear el vínculo `ventas.factura_id = [factura.id]` y `facturas.factura_id` (si fuera necesario).
  6. Si la factura ya está vinculada, la operación falla con `FACTURA_YA_VINCULADA`.
- La generación de PDF ocurre después de confirmar la emisión. Un fallo de PDF no revierte la factura.
- Las operaciones que tocan stock bloquean los productos en orden estable por ID para reducir interbloqueos.
- El descuento usa una actualización condicional: `stock_actual >= cantidad`. Si no afecta filas, se revierte la transacción y se informa stock insuficiente.

---

## 7. Contratos de proveedores

### 7.1 `BillingProvider`

Contrato conceptual, no implementación:

```ts
export type BillingDocumentType = "FACTURA_AFECTA" | "FACTURA_EXENTA";

export interface BillingLine {
  description: string;
  sku: string | null;
  quantity: number;
  unitGrossAmount: number;
  taxType: "AFECTO" | "EXENTO";
  netAmount: number;
  taxAmount: number;
  exemptAmount: number;
  totalAmount: number;
}

export interface BillingRequest {
  operationId: string;        // UUID estable: factura.id
  documentType: BillingDocumentType;
  requestedAt: string;        // Fecha de solicitud, no de emisión
  issuer: {
    name: string;
    rut: string;
    businessActivity: string;
    address: string;
    commune: string;
    email: string | null;
  };
  receiver: {
    rut: string;
    businessName: string;
    businessActivity: string;
    address: string;
    commune: string;
    email: string | null;
    phone: string | null;
  };
  lines: BillingLine[];
  totals: {
    net: number;
    tax: number;
    exempt: number;
    total: number;
  };
}

export type BillingResult =
  | {
      status: "EMITIDA";
      providerDocumentId: string;
      acceptedAt: string;      // Fecha/hora en que el proveedor aceptó
      documentDate?: string;    // Fecha del documento; por defecto, acceptedAt
      xml?: string;            // Reservado; no se usa en Fase 1.
      metadata?: Record<string, unknown>;
    }
  | {
      status: "RECHAZADA";
      code: string;
      message: string;
      rejectedAt: string;
      metadata?: Record<string, unknown>;
    }
  | {
      status: "ERROR_TRANSITORIO";
      code: string;
      message: string;
      occurredAt: string;
      retryable: true;
      metadata?: Record<string, unknown>;
    }
  | {
      status: "RESULTADO_DESCONOCIDO";
      code: string;
      message: string;
      occurredAt: string;
      metadata?: Record<string, unknown>;
    };

export type BillingStatus =
  | {
      status: "EMITIDA";
      providerDocumentId: string;
      acceptedAt: string;
      documentDate?: string;
    }
  | {
      status: "RECHAZADA";
      code: string;
      message: string;
      rejectedAt: string;
    }
  | {
      status: "PENDIENTE";
      checkedAt: string;
      message?: string;
    }
  | {
      status: "NO_ENCONTRADO";
      checkedAt: string;
    };

export interface BillingProvider {
  readonly code: string;
  /**
   * Debe ser idempotente por operationId.
   * Una repetición no puede crear un segundo documento.
   */
  emit(request: BillingRequest): Promise<BillingResult>;
  /**
   * Consulta el estado de una operación cuyo resultado se desconoce.
   * Es obligatoria para poder reconciliar timeouts sin duplicar documentos.
   */
  getStatus(operationId: string): Promise<BillingStatus>;
}
```

Decisiones del contrato:

- `operationId` es el UUID inmutable de la factura. No cambia entre intentos ni se regenera por reintento.
- `emit()` debe ser idempotente por `operationId`. Una repetición con el mismo identificador devuelve el resultado lógico original o el estado actual; nunca genera un segundo documento. Si el mismo identificador llega con datos distintos, el proveedor debe rechazar la solicitud.
- `getStatus()` es obligatoria. Permite reconciliar un timeout o una respuesta perdida sin volver a emitir a ciegas.
- Un `RECHAZADA` es definitivo: la factura queda `RECHAZADA` y no se reintenta con los mismos datos. Corregir y reemitir es un flujo futuro, fuera del MVP.
- Un `ERROR_TRANSITORIO` o `RESULTADO_DESCONOCIDO` **no** cambia la factura a `RECHAZADA`: permanece `PENDIENTE`. No se reintenta automáticamente.
- Antes de un nuevo intento sobre `PENDIENTE`, el servicio consulta `getStatus()`. Si el proveedor ya aceptó, finaliza como `EMITIDA`; si rechazó, pasa a `RECHAZADA`; si sigue pendiente o no se encuentra, permanece `PENDIENTE` y se registra el evento.
- El proveedor no recibe una transacción de base de datos ni acceso a Prisma.
- El proveedor es responsable únicamente de la aceptación o rechazo lógico de la operación. El folio simulado lo asigna siempre `BillingService` mediante `SequenceService` después de confirmar la aceptación; `MockBillingProvider` no recibe ni genera folios.
- `getStatus(operationId)` se invoca con el UUID estable de la factura cuando el resultado es desconocido o se agotó el tiempo de espera. La respuesta se interpreta como `EMITIDA`, `RECHAZADA`, `PENDIENTE` o `NO_ENCONTRADO`; solo con una confirmación positiva se finaliza la factura. No se repite `emit()` mientras el estado sea desconocido.
- Un resultado `RECHAZADA` no crea otra factura. El intento se registra en `factura_eventos`.
- `requestedAt` no es `fecha_emision`. La fecha de emisión se registra solo al aceptar.
- El Mock no genera XML, TED, CAF ni firma.

### 7.2 `DocumentStorage`

```ts
export interface DocumentStorage {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  exists(key: string): Promise<boolean>;
}
```

- Implementación inicial: `LocalDocumentStorage`.
- `STORAGE_PROVIDER=local`; un valor desconocido impide el arranque.
- El nombre lógico se guarda en `facturas.pdf_path`, nunca una ruta absoluta.
- La escritura es atómica: archivo temporal + `rename`.
- El endpoint valida que la clave resuelta permanezca dentro de `STORAGE_ROOT`.
- El directorio `storage/` está fuera de `public/` y excluido de Git.

### 7.3 Selección por configuración

- `BILLING_PROVIDER=mock` es el único valor válido en Fase 1.
- `STORAGE_PROVIDER=local` es el único valor válido en Fase 1.
- La fábrica se ejecuta en el servidor y falla de forma cerrada si el valor no existe.

---

## 8. Flujos principales

### 8.1 Confirmación de venta

```mermaid
sequenceDiagram
    actor V as Vendedor
    participant UI as Ventas (UI)
    participant SA as Server Action
    participant SS as SalesService
    participant DB as PostgreSQL

    V->>UI: Agrega productos y confirma
    UI->>SA: items + idempotencyKey
    SA->>SS: confirmSale(input)
    SS->>DB: BEGIN
    SS->>DB: Bloquear productos activos
    SS->>DB: Validar stock y calcular líneas
    SS->>DB: INSERT venta CONFIRMADA
    SS->>DB: INSERT venta_detalles
    SS->>DB: UPDATE stock condicional
    SS->>DB: INSERT movimientos_stock
    SS->>DB: COMMIT
    SS-->>UI: venta confirmada
```

Si el stock es insuficiente, no se inserta nada. Si la misma `idempotencyKey` se repite, se devuelve la venta existente y no se vuelve a descontar stock.

### 8.2 Factura desde una venta existente

```mermaid
sequenceDiagram
    actor V as Vendedor
    participant UI as Facturación (UI)
    participant BS as BillingService
    participant DB as PostgreSQL
    participant BP as BillingProvider
    participant PDF as PdfService

    V->>UI: Selecciona venta y receptor
    UI->>BS: emitInvoice(ventaId, receptor, idempotencyKey)
    BS->>DB: BEGIN
    BS->>DB: Bloquear venta y validar estado
    BS->>DB: Crear factura PENDIENTE + snapshot emisor/receptor + fecha_solicitud
    BS->>DB: Verificar que la factura no tenga otra venta asociada
    BS->>DB: UPDATE venta.factura_id
    BS->>DB: COMMIT
    BS->>BP: emit(request con operationId)
    alt EMITIDA
        BP-->>BS: EMITIDA + acceptedAt
        BS->>DB: Finalizar EMITIDA + folio + fechas + evento
    else RECHAZADA definitiva
        BP-->>BS: RECHAZADA + rejectedAt
        BS->>DB: Marcar RECHAZADA + evento; sin reintento
    else ERROR_TRANSITORIO o RESULTADO_DESCONOCIDO
        BP-->>BS: Error sin aceptación
        BS->>DB: Mantener PENDIENTE + evento
    end
    BS->>PDF: Generar PDF solo si EMITIDA
    PDF->>DB: Guardar pdf_path
    BS-->>UI: factura + estado
```

La venta pasa a `FACTURADA` solo después de una emisión aceptada. Si el proveedor rechaza definitivamente, la venta sigue `CONFIRMADA` pero queda vinculada a la factura `RECHAZADA`; no se libera ni se asigna a otra factura, no se descuenta stock otra vez y se conserva el historial. Si el resultado es transitorio o desconocido, la factura sigue `PENDIENTE` y requiere reconciliación manual mediante `getStatus(operationId)`.

### 8.3 Facturación directa

1. El vendedor arma el carrito dentro de Facturación.
2. El servidor valida productos, stock, receptor e idempotencia.
3. En una sola transacción crea la venta `CONFIRMADA`, sus detalles, los movimientos de stock, la factura `PENDIENTE` con `fecha_solicitud` y snapshots de emisor/receptor, y el vínculo `ventas.factura_id`.
4. Fuera de la transacción llama al proveedor.
5. Finaliza la factura y genera el PDF.

La venta interna es obligatoria incluso si el usuario nunca la ve en el módulo de Ventas.

### 8.4 Rechazo, error transitorio y resultado desconocido

El resultado de una emisión no se reduce a “aceptada” o “rechazada”:

| Resultado | Estado de la factura | Acción permitida |
|---|---|---|
| Aceptada | `EMITIDA` | Generar PDF; no reemitir. |
| Rechazo definitivo | `RECHAZADA` | Terminal en el MVP; no se reintenta igual ni se crea otra factura. |
| Error transitorio | `PENDIENTE` | Consultar `getStatus(operationId)` antes de cualquier nuevo intento; sin reintento automático. |
| Timeout / sin respuesta | `PENDIENTE` | Consultar `getStatus(operationId)` antes de cualquier reintento. |
| Resultado desconocido | `PENDIENTE` | Consultar `getStatus(operationId)`; reconciliar sin reintentar a ciegas. |

Reglas:

- Un rechazo definitivo se registra en `factura_eventos` con código y mensaje; **no** se convierte en un error de comunicación.
- Un rechazo definitivo no se reintenta con los mismos datos. La corrección/reemisión queda fuera del MVP.
- Un error transitorio o un resultado desconocido **no** marca la factura como rechazada.
- Nunca se genera otra factura ni se vuelve a descontar stock.
- `operationId` es el UUID de la factura y permanece igual en cualquier reconciliación.
- Antes de reintentar un `PENDIENTE`, el servicio consulta `getStatus(operationId)`. Si el proveedor ya aceptó, finaliza; si rechazó, marca `RECHAZADA`; si no hay resultado, permanece `PENDIENTE` y no se invoca `emit()` otra vez sin confirmación.
- La reconciliación registra un evento en `factura_eventos` y nunca crea una factura ni un movimiento de stock.
- No hay reintentos automáticos ni colas.

### 8.5 PDF

1. La factura debe estar `EMITIDA` y tener folio.
2. `PdfService` renderiza el documento con `@react-pdf/renderer`.
3. `LocalDocumentStorage` escribe de forma atómica.
4. Se actualiza `pdf_path` en la factura.
5. La UI enlaza a `GET /api/facturas/[id]/pdf?download=0|1`.
6. El endpoint valida la factura, resuelve el archivo y responde con `Content-Type: application/pdf`.
7. Si el archivo no existe, responde con un error controlado; la UI permite regenerarlo con una acción explícita.

La impresión se delega al visor PDF del navegador. No se implementa impresión directa a impresora.

---

## 9. Estructura de carpetas propuesta

```text
gestiona-dte/
├─ src/
│  ├─ app/
│  │  ├─ (panel)/
│  │  │  ├─ page.tsx                 # Dashboard
│  │  │  ├─ ventas/
│  │  │  ├─ facturacion/
│  │  │  ├─ facturas/
│  │  │  ├─ productos/
│  │  │  ├─ inventario/
│  │  │  └─ clientes/
│  │  ├─ api/
│  │  │  └─ facturas/[id]/pdf/route.ts
│  │  ├─ layout.tsx
│  │  └─ globals.css
│  ├─ components/
│  │  ├─ ui/                         # shadcn/ui generado y versionado
│  │  ├─ layout/
│  │  └─ shared/
│  ├─ modules/
│  │  ├─ productos/
│  │  │  ├─ domain/
│  │  │  ├─ application/
│  │  │  ├─ infrastructure/
│  │  │  └─ schemas/
│  │  ├─ inventario/
│  │  ├─ ventas/
│  │  ├─ clientes/
│  │  ├─ facturacion/
│  │  └─ documentos/
│  ├─ providers/
│  │  ├─ billing/
│  │  │  ├─ billing-provider.ts
│  │  │  ├─ mock-billing-provider.ts
│  │  │  └─ billing-provider.factory.ts
│  │  └─ storage/
│  ├─ lib/
│  │  ├─ db.ts
│  │  ├─ env.ts
│  │  ├─ errors.ts
│  │  ├─ money.ts
│  │  ├─ rut.ts
│  │  ├─ dates.ts
│  │  └─ result.ts
│  └─ generated/
│     └─ prisma/                    # generado, no editar
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts
├─ tests/
│  ├─ unit/
│  ├─ integration/
│  └─ e2e/
├─ docs/
├─ storage/                          # gitignored
├─ public/
├─ .env.example
├─ .gitignore
├─ .node-version
├─ .npmrc
├─ docker-compose.yml
├─ eslint.config.mjs
├─ next.config.ts
├─ package.json
├─ package-lock.json
├─ playwright.config.ts
├─ prettier.config.mjs
├─ prisma.config.ts
├─ tsconfig.json
└─ vitest.config.ts
```

No se usarán carpetas `repositories/` genéricas para todas las tablas. Los servicios usan Prisma en infraestructura y los puertos solo existen donde hay una frontera real: facturación y almacenamiento.

---

## 10. Configuración y seguridad

### Variables de entorno

| Variable | Ejemplo | Obligatoria | Uso |
|---|---|---:|---|
| `DATABASE_URL` | `postgresql://gestiona:...@127.0.0.1:5432/gestiona_dte` | Sí | Conexión PostgreSQL. |
| `BILLING_PROVIDER` | `mock` | Sí | Único valor admitido en Fase 1. |
| `STORAGE_PROVIDER` | `local` | Sí | Único valor admitido en Fase 1. |
| `STORAGE_ROOT` | `./storage` | Sí | Raíz privada de documentos. |
| `NODE_ENV` | `development` | Sí | Entorno de ejecución. |
| `APP_TIMEZONE` | `America/Santiago` | Sí | Presentación y nombre de archivo. |
| `EMISOR_NOMBRE` | `Comercial Demo SpA` | Sí | Emisor ficticio del PDF. |
| `EMISOR_RUT` | `76000000-0` | Sí | RUT ficticio, marcado como demo. |
| `EMISOR_GIRO` | `Comercio al por menor` | Sí | Giro ficticio. |
| `EMISOR_DIRECCION` | `Av. Demo 123` | Sí | Dirección ficticia. |
| `EMISOR_COMUNA` | `Ancud` | Sí | Comuna ficticia. |
| `EMISOR_CORREO` | `demo@example.cl` | Sí | Correo ficticio. |
| `MOCK_REJECT_RUTS` | vacío | No | Lista separada por comas para probar rechazos. |
| `MOCK_DELAY_MS` | `0` | No | Latencia simulada para estados de carga. |

- `.env` y `.env.*` están excluidos de Git, salvo `.env.example`.
- `lib/env.ts` valida con Zod al arrancar y falla si falta un valor.
- Los módulos que leen secretos importan `server-only`.
- No se registran bodies completos con datos personales ni la `DATABASE_URL`.
- No se incorporan certificados, CAF ni credenciales del SII.

### Seguridad del MVP

- El servidor escucha en `127.0.0.1`; no se expone a LAN ni Internet.
- Los scripts de desarrollo y producción usan `next dev -H 127.0.0.1` y `next start -H 127.0.0.1`; el puerto de PostgreSQL en Docker se publica solo en `127.0.0.1:5432`.
- Sin autenticación, cualquier proceso local puede acceder a los datos. Es una limitación aceptada y visible.
- Toda mutación se valida otra vez en el servidor; los importes del navegador se ignoran.
- Prisma usa consultas parametrizadas.
- Los Route Handlers de PDF no aceptan rutas de archivo del cliente: reciben un ID y resuelven la ruta desde la base.
- Se configuran cabeceras básicas de seguridad y una CSP compatible con Next.
- Las confirmaciones de operaciones críticas se hacen en la UI, pero la protección real es la restricción de base de datos.
- El PDF incluye banner, marca de agua y timbre simulado; no imita sellos oficiales del SII.

---

## 11. Estrategia de pruebas

| Nivel | Herramienta | Qué cubre |
|---|---|---|
| Unitaria | Vitest | RUT, IVA/redondeo, folio, nombres de archivo, máquinas de estado, Mock. |
| Integración | Vitest + PostgreSQL real | Transacciones, stock, idempotencia, unicidad, triggers, snapshot, PDF storage. |
| Componentes | React Testing Library | Carrito, formularios, autocompletado, totales, errores y estados de carga. |
| E2E | Playwright | Venta → factura → PDF → persistencia; stock insuficiente; doble envío. |

No se mockea PostgreSQL en pruebas de integración. Se usa una base de pruebas separada, migraciones reales y limpieza controlada. Los detalles están en `docs/roadmap.md`.

---

## 12. Riesgos principales

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Proyecto dentro de OneDrive | Bloqueos de archivos, watcher lento, `node_modules` sincronizado. | Mover el repositorio fuera de OneDrive antes de Fase 1; decisión pendiente. |
| Prisma 7 ya no es la mayor vigente | Falta de parches futuros. | Fijar 7.10.1, revisar avisos y planificar upgrade aprobado. |
| Node 26 instalado, Node 24 requerido | Diferencias de runtime y lockfile. | `.node-version`, `engines` y `engine-strict=true`; usar Node 24.24.0. |
| Sin autenticación | Exposición total si se publica. | Solo `127.0.0.1`; advertencia visible; no desplegar. |
| Redondeo distinto al SII real | Diferencias futuras al integrar. | Documentar fórmula, tests y revisión antes de integración real. |
| PDF en servidor con Next/Turbopack | Problemas de bundling o fuentes. | Runtime Node.js, pruebas de build, fuente embebida y verificación temprana. |
| Almacenamiento local | Pérdida si se borra `storage/`. | Ruta privada, respaldo manual documentado, abstracción de storage. |
| Proveedor síncrono | Una caída deja factura `PENDIENTE`. | Reintento manual con el mismo `operationId`; sin colas en MVP. |
| Límite de `integer` | Totales mayores a ~2.000 millones CLP. | Validar y rechazar con mensaje claro; documentar el límite. |
| Fechas y zona horaria | Folio/fecha de archivo en día incorrecto. | Guardar UTC, mostrar y nombrar con `America/Santiago`. |

---

## 13. Decisiones que requieren aprobación

El detalle y las alternativas están en `docs/decisions.md`. Las decisiones bloqueantes son:

1. **A1:** mover el proyecto fuera de OneDrive antes de crear la aplicación.
2. **A2:** mantener Prisma 7.10.1 y asumir el riesgo de una mayor anterior.
3. **A3:** tratar el rechazo definitivo como terminal y reconciliar los resultados transitorios/desconocidos mediante `getStatus(operationId)`.
4. **A4:** aceptar que `BORRADOR` no se persiste en el MVP.
5. **A5:** aceptar los tipos documentales derivados de las líneas.
6. **A6:** aceptar `folio_simulado`, `fecha_aceptacion` y `fecha_emision_efectiva` nulos hasta la aceptación; `fecha_solicitud` se registra al crear.
7. **A7:** aceptar las tablas/columnas adicionales y los triggers.
8. **A8:** excluir ajustes manuales de stock en el MVP.
9. **A9:** fijar TypeScript 5.9.3.
10. **A10:** aceptar que el MVP es local y sin autenticación.
11. **A11:** usar PostgreSQL 18.
12. **A12:** mantener `ventas.factura_id` sin `UNIQUE` y exigir la relación 1:1 del MVP en `BillingService` comprobando ambos lados de la relación.
13. **A13:** fijar el máximo monetario de 2.000 millones CLP.
14. **A14:** fijar Node.js 24.24.0 LTS como objetivo, pendiente de verificar y aprobar el runtime real.
15. **A15:** definir `BillingProvider.getStatus(operationId)` obligatorio y prohibir reintentos ciegos ante resultados desconocidos.
16. **A16:** almacenar cantidades siempre positivas y reservar `AJUSTE_AUMENTA`/`AJUSTE_DISMINUYE` para el futuro; el MVP solo emite `ENTRADA` y `SALIDA`.

---

## 14. Criterio de salida de Fase 0

La Fase 0 se considera cerrada cuando:

- los cuatro documentos están revisados;
- las decisiones bloqueantes tienen respuesta;
- no hay contradicciones abiertas sobre folio, estados o relación venta-factura;
- se aprueba expresamente el paso a Fase 1.

**No se iniciará la instalación ni la implementación hasta recibir esa aprobación.**

---

## 15. Referencias verificadas

Consultadas el 2026-12-28:

- [Next.js 16.5.3 en el registro de npm](https://registry.npmjs.org/next/latest).
- [Índice oficial de versiones de Node.js](https://nodejs.org/dist/index.json), con Node 24.24.0 como última 24 LTS.
- [Guía de actualización a Prisma ORM 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7).
- [Referencia de configuración de Prisma 7](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference).
- [Bases de datos soportadas por Prisma 7](https://www.prisma.io/docs/orm/v7/reference/supported-databases).
- [Guía de Next.js con Prisma ORM](https://www.prisma.io/docs/guides/frameworks/nextjs).
- [@react-pdf/renderer en npm](https://www.npmjs.com/package/@react-pdf/renderer), versión 4.9.2 con peer React 19.
