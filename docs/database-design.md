# GestionaDTE — Diseño de base de datos

> **Estado:** Fase 0 — propuesta para aprobación.  
> **Motor:** PostgreSQL 18.  
> **ORM:** Prisma ORM 7.10.1 con `@prisma/adapter-pg`.  
> **Convención:** nombres de tablas y columnas en `snake_case`; modelos Prisma en `PascalCase`.

---

## 1. Principios del modelo

1. **PostgreSQL es la fuente de verdad.** El navegador nunca decide stock, precios, folios ni totales.
2. **UUID como clave primaria.** Se propone UUIDv7 generado por Prisma para tener identificadores ordenables por tiempo sin depender de una función del motor.
3. **Montos enteros.** Todos los valores monetarios son `integer` en CLP. No se usan `numeric` con decimales ni `float`.
4. **Fotografías históricas.** `venta_detalles` y `factura_detalles` copian nombre, SKU, precio y tipo de IVA. No se leen del catálogo al mostrar un documento histórico.
5. **Sin borrados destructivos.** Productos y clientes se desactivan. Ventas y facturas no tienen endpoint de borrado. Las claves foráneas usan `RESTRICT`.
6. **Una venta, como máximo una factura.** `ventas.factura_id` es una FK nullable con un único valor por fila. Varias ventas pueden apuntar a la misma factura en el futuro; la interfaz del MVP limita la operación a una venta por factura.
7. **Operaciones idempotentes.** Ventas y facturas tienen clave de idempotencia única. Los movimientos de stock también.
8. **Auditoría explícita.** `factura_eventos` conserva transiciones e intentos del proveedor.

---

## 2. Diagrama entidad-relación

```mermaid
erDiagram
    CLIENTES |o--o{ VENTAS : "cliente_id"
    CLIENTES |o--o{ FACTURAS : "cliente_id"

    VENTAS ||--o{ VENTA_DETALLES : contiene
    PRODUCTOS |o--o{ VENTA_DETALLES : referencia

    VENTAS }o--o| FACTURAS : "factura_id"
    FACTURAS ||--o{ FACTURA_DETALLES : contiene
    VENTA_DETALLES |o--o| FACTURA_DETALLES : "venta_detalle_id UNIQUE"
    PRODUCTOS |o--o{ FACTURA_DETALLES : referencia

    PRODUCTOS ||--o{ MOVIMIENTOS_STOCK : genera
    VENTAS |o--o{ MOVIMIENTOS_STOCK : origina

    FACTURAS ||--o{ FACTURA_EVENTOS : audita
    FACTURAS |o--o| FACTURAS : "documento_referencia_id"

    CLIENTES {
        uuid id PK
        varchar rut UK
        varchar razon_social
        varchar giro
        varchar direccion
        varchar comuna
        varchar correo
        varchar telefono
        boolean activo
        timestamptz created_at
        timestamptz updated_at
    }

    PRODUCTOS {
        uuid id PK
        varchar sku UK
        varchar nombre
        text descripcion
        integer precio_venta
        enum tipo_iva
        integer stock_actual
        integer stock_minimo
        boolean activo
        timestamptz created_at
        timestamptz updated_at
    }

    VENTAS {
        uuid id PK
        varchar numero_interno UK
        enum estado
        enum origen
        uuid cliente_id FK
        uuid factura_id FK
        uuid idempotency_key UK
        integer neto
        integer iva
        integer exento
        integer total
        timestamptz fecha
        timestamptz created_at
        timestamptz updated_at
    }

    VENTA_DETALLES {
        uuid id PK
        uuid venta_id FK
        uuid producto_id FK
        varchar nombre_producto
        varchar sku
        integer cantidad
        integer precio_unitario
        enum tipo_iva
        integer neto
        integer iva
        integer exento
        integer total
    }

    FACTURAS {
        uuid id PK
        integer folio_simulado UK
        enum tipo_documento
        enum estado
        uuid cliente_id FK
        varchar rut_receptor
        varchar razon_social
        varchar giro
        varchar direccion
        varchar comuna
        varchar correo
        varchar telefono
        integer neto
        integer iva
        integer exento
        integer total
        timestamptz fecha_emision
        uuid idempotency_key UK
        uuid documento_referencia_id FK
        varchar creado_por
        varchar proveedor
        varchar proveedor_documento_id
        varchar pdf_path
        varchar xml_path
        timestamptz created_at
        timestamptz updated_at
    }

    FACTURA_DETALLES {
        uuid id PK
        uuid factura_id FK
        uuid producto_id FK
        uuid venta_detalle_id FK, UK
        varchar nombre_producto
        varchar sku
        integer cantidad
        integer precio_unitario
        enum tipo_iva
        integer neto
        integer iva
        integer exento
        integer total
    }

    MOVIMIENTOS_STOCK {
        uuid id PK
        uuid producto_id FK
        uuid venta_id FK
        enum tipo_movimiento
        integer cantidad
        varchar motivo
        varchar idempotency_key UK
        timestamptz created_at
    }

    FACTURA_EVENTOS {
        uuid id PK
        uuid factura_id FK
        enum tipo
        enum estado_anterior
        enum estado_nuevo
        varchar proveedor
        varchar codigo
        text mensaje
        jsonb metadata
        timestamptz created_at
    }

    SECUENCIAS {
        varchar clave PK
        bigint valor
        timestamptz updated_at
    }
```

> La relación `VENTAS }o--o| FACTURAS` significa: cada venta tiene cero o una factura; cada factura puede tener cero o muchas ventas. La interfaz restringe el MVP a una venta por factura, pero el esquema no.

---

## 3. Enumeraciones

| Enum | Valores | Uso |
|---|---|---|
| `TipoIva` | `AFECTO`, `EXENTO` | Producto y líneas históricas. |
| `EstadoVenta` | `BORRADOR`, `CONFIRMADA`, `FACTURADA` | Ciclo de la venta. |
| `OrigenVenta` | `POS`, `FACTURACION_DIRECTA` | Origen funcional. |
| `EstadoFactura` | `PENDIENTE`, `EMITIDA`, `RECHAZADA`, `ANULADA` | Ciclo de la factura. |
| `TipoDocumento` | `FACTURA_AFECTA`, `FACTURA_EXENTA`, `NOTA_CREDITO` | `NOTA_CREDITO` reservado. |
| `TipoMovimientoStock` | `ENTRADA`, `SALIDA`, `AJUSTE`, `REVERSA` | Movimientos auditables. |
| `TipoEventoFactura` | `CREADA`, `EMISION_INICIADA`, `EMISION_ACEPTADA`, `EMISION_RECHAZADA`, `REINTENTO_SOLICITADO`, `PDF_GENERADO`, `PDF_ERROR` | Historial de la factura. |

Los enums de PostgreSQL son adecuados para valores cerrados del dominio. Agregar un valor requiere migración versionada, lo cual es deseable para evitar estados accidentales.

---

## 4. Tablas

### 4.1 `clientes`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK, UUIDv7. |
| `rut` | `varchar(12)` | No | Único; normalizado `12345678-5`. |
| `razon_social` | `varchar(200)` | No | Texto no vacío. |
| `giro` | `varchar(200)` | No | Texto no vacío. |
| `direccion` | `varchar(300)` | No | Texto no vacío. |
| `comuna` | `varchar(100)` | No | Texto no vacío. |
| `correo` | `varchar(254)` | Sí | Opcional; no bloquea el registro del cliente ni la emisión. |
| `telefono` | `varchar(30)` | Sí | Opcional. |
| `activo` | `boolean` | No | Default `true`. |
| `created_at` | `timestamptz(3)` | No | Default `now()`. |
| `updated_at` | `timestamptz(3)` | No | Actualizado por Prisma. |

Restricciones e índices:

- `UNIQUE (rut)`.
- `CHECK (rut ~ '^[0-9]{1,8}-[0-9K]$')`.
- Índice por `razon_social` para búsqueda simple.
- Índice por `activo`.
- No se borra físicamente. `DELETE` queda restringido por las facturas/ventas relacionadas y por política de aplicación.

### 4.2 `productos`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK. |
| `sku` | `varchar(50)` | Sí | Único cuando no es nulo; normalizado a mayúsculas. |
| `nombre` | `varchar(200)` | No | Texto no vacío. |
| `descripcion` | `text` | Sí | Opcional. |
| `precio_venta` | `integer` | No | CLP con IVA incluido; `0 <= precio <= 2.000.000.000`. |
| `tipo_iva` | `TipoIva` | No | `AFECTO` o `EXENTO`. |
| `stock_actual` | `integer` | No | Default `0`; `>= 0`. |
| `stock_minimo` | `integer` | No | Default `0`; `>= 0`. |
| `activo` | `boolean` | No | Default `true`. |
| `created_at` | `timestamptz(3)` | No | Default `now()`. |
| `updated_at` | `timestamptz(3)` | No | Actualización automática. |

Restricciones e índices:

- `UNIQUE (sku)`. PostgreSQL permite múltiples `NULL`, que es el comportamiento buscado.
- `CHECK (precio_venta BETWEEN 0 AND 2000000000)`.
- `CHECK (stock_actual >= 0)` y `CHECK (stock_minimo >= 0)`.
- Índices: `nombre`, `activo`, y un índice compuesto para stock bajo: `(activo, stock_actual, stock_minimo)`.
- El stock no se modifica con un `UPDATE` directo desde la UI. Se modifica en la transacción de venta o por un movimiento de entrada inicial.
- Un producto nunca se elimina. Se desactiva.

### 4.3 `secuencias`

| Columna | Tipo | Nulo | Restricción |
|---|---|---:|---|
| `clave` | `varchar(40)` | No | PK. |
| `valor` | `bigint` | No | `>= 0`; default `0`. |
| `updated_at` | `timestamptz(3)` | No | Default `now()`. |

Filas iniciales:

- `VENTA`: numeración `V-000001`.
- `FACTURA_MOCK`: folio numérico interno; se muestra como `MOCK-00001`.

La asignación se hace con un `UPDATE ... SET valor = valor + 1 ... RETURNING valor` dentro de la transacción que necesita el número. Esto evita `COUNT(*) + 1` y condiciones de carrera.

### 4.4 `ventas`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK. |
| `numero_interno` | `varchar(20)` | No | Único; formato `V-000001`. |
| `estado` | `EstadoVenta` | No | Default `BORRADOR`; el MVP inserta `CONFIRMADA`. |
| `origen` | `OrigenVenta` | No | `POS` o `FACTURACION_DIRECTA`. |
| `cliente_id` | `uuid` | Sí | FK a `clientes`, `RESTRICT`. |
| `factura_id` | `uuid` | Sí | FK a `facturas`, `RESTRICT`. Un valor por fila; **no es UNIQUE**. |
| `idempotency_key` | `uuid` | No | Único. |
| `neto` | `integer` | No | `>= 0`. |
| `iva` | `integer` | No | `>= 0`. |
| `exento` | `integer` | No | `>= 0`. |
| `total` | `integer` | No | `>= 0`; `= neto + iva + exento`. |
| `fecha` | `timestamptz(3)` | No | Generada en servidor. |
| `created_at` | `timestamptz(3)` | No | Default `now()`. |
| `updated_at` | `timestamptz(3)` | No | Actualización automática. |

Restricciones e índices:

- `UNIQUE (numero_interno)`.
- `UNIQUE (idempotency_key)`.
- Índice no único por `factura_id`: permite varias ventas por factura sin impedir que cada venta tenga una sola.
- `CHECK (total = neto + iva + exento)`.
- Índices: `(estado, fecha)`, `(cliente_id)`, `(factura_id)`.
- `BORRADOR` está reservado para una futura edición de carrito persistente; no se produce en el MVP.
- Una venta `CONFIRMADA` no se elimina ni se edita. `FACTURADA` es terminal en el MVP.

### 4.5 `venta_detalles`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK. |
| `venta_id` | `uuid` | No | FK a `ventas`, `RESTRICT`. |
| `producto_id` | `uuid` | Sí | FK a `productos`, `RESTRICT`. |
| `nombre_producto` | `varchar(200)` | No | Snapshot. |
| `sku` | `varchar(50)` | Sí | Snapshot. |
| `cantidad` | `integer` | No | `> 0`. |
| `precio_unitario` | `integer` | No | CLP bruto; `>= 0`. |
| `tipo_iva` | `TipoIva` | No | Snapshot. |
| `neto` | `integer` | No | `>= 0`. |
| `iva` | `integer` | No | `>= 0`. |
| `exento` | `integer` | No | `>= 0`. |
| `total` | `integer` | No | `>= 0`; `= neto + iva + exento`. |

Restricciones e índices:

- `UNIQUE (venta_id, producto_id)`: evita dos líneas del mismo producto en una venta. La UI y el servidor rechazan duplicados.
- Índice por `venta_id` y por `producto_id`.
- `CHECK (cantidad > 0)`, `CHECK (total = neto + iva + exento)`.
- `producto_id` es nullable para conservar líneas históricas si en el futuro se permite un producto eliminado; en el MVP siempre se exige un producto existente y activo al confirmar.

### 4.6 `facturas`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK. |
| `folio_simulado` | `integer` | Sí | Único cuando existe; `> 0`. `NULL` mientras la factura no está `EMITIDA`. |
| `tipo_documento` | `TipoDocumento` | No | En MVP: afecta o exenta. |
| `estado` | `EstadoFactura` | No | Default `PENDIENTE`. |
| `cliente_id` | `uuid` | Sí | FK a `clientes`, `RESTRICT`. |
| `emisor_rut` | `varchar(12)` | No | Fotografía histórica del emisor al crear la factura. |
| `emisor_razon_social` | `varchar(200)` | No | Fotografía histórica del emisor. |
| `emisor_giro` | `varchar(200)` | No | Fotografía histórica del emisor. |
| `emisor_direccion` | `varchar(300)` | No | Fotografía histórica del emisor. |
| `emisor_comuna` | `varchar(100)` | No | Fotografía histórica del emisor. |
| `emisor_correo` | `varchar(254)` | No | Fotografía histórica del emisor. |
| `rut_receptor` | `varchar(12)` | No | Snapshot normalizado. |
| `razon_social` | `varchar(200)` | No | Snapshot. |
| `giro` | `varchar(200)` | No | Snapshot. |
| `direccion` | `varchar(300)` | No | Snapshot. |
| `comuna` | `varchar(100)` | No | Snapshot. |
| `correo` | `varchar(254)` | Sí | Snapshot opcional del receptor. |
| `telefono` | `varchar(30)` | Sí | Snapshot. |
| `neto` | `integer` | No | `>= 0`. |
| `iva` | `integer` | No | `>= 0`. |
| `exento` | `integer` | No | `>= 0`. |
| `total` | `integer` | No | `>= 0`; `= neto + iva + exento`. |
| `fecha_solicitud` | `timestamptz(3)` | No | Fecha de solicitud, no de emisión. |
| `fecha_aceptacion` | `timestamptz(3)` | Sí | Fecha en que el proveedor aceptó la emisión. |
| `fecha_emision_efectiva` | `timestamptz(3)` | Sí | Fecha de emisión efectiva; se exige con el folio cuando `EMITIDA`. |
| `idempotency_key` | `uuid` | No | Único. |
| `documento_referencia_id` | `uuid` | Sí | FK a `facturas`, `RESTRICT`; reservado. |
| `creado_por` | `varchar(100)` | Sí | Sin autenticación queda `NULL`. |
| `proveedor` | `varchar(50)` | No | `mock` en Fase 1. |
| `proveedor_documento_id` | `varchar(255)` | Sí | Identificador devuelto por el proveedor. |
| `pdf_path` | `varchar(500)` | Sí | Clave lógica privada, no ruta absoluta. |
| `xml_path` | `varchar(500)` | Sí | Reservado; siempre `NULL` en Fase 1. |
| `created_at` | `timestamptz(3)` | No | Default `now()`. |
| `updated_at` | `timestamptz(3)` | No | Actualización automática. |

Restricciones e índices:

- `UNIQUE (folio_simulado)`.
- `UNIQUE (idempotency_key)`.
- `CHECK (total = neto + iva + exento)`.
 - `CHECK (folio_simulado IS NULL OR folio_simulado > 0)`.
 - `CHECK (estado <> 'EMITIDA' OR (folio_simulado IS NOT NULL AND fecha_emision_efectiva IS NOT NULL AND fecha_aceptacion IS NOT NULL))`.
 - `CHECK (folio_simulado IS NULL OR estado IN ('EMITIDA', 'ANULADA'))`.
 - Índices: `(estado, fecha_emision_efectiva)`, `(rut_receptor)`, `(cliente_id)`, `(documento_referencia_id)`.
 - El folio no se asigna al crear la factura; `BillingService` lo asigna mediante `SequenceService` solo después de que el proveedor confirme la aceptación. Un rechazo no consume folio.
 - `folio_simulado` y `fecha_emision_efectiva` son obligatorios al pasar a `EMITIDA`.
- No existe `venta_id` en esta tabla. La relación se expresa desde `ventas.factura_id`, tal como se solicitó.
- La factura emitida no se edita ni se elimina. Las únicas columnas modificables después de `EMITIDA` son `pdf_path`, `xml_path` (reservado) y `updated_at`; el estado solo podría pasar a `ANULADA` mediante un flujo futuro.

### 4.7 `factura_detalles`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK. |
| `factura_id` | `uuid` | No | FK a `facturas`, `RESTRICT`. |
| `producto_id` | `uuid` | Sí | FK a `productos`, `RESTRICT`. |
| `venta_detalle_id` | `uuid` | Sí | FK a `venta_detalles`, **UNIQUE**, `RESTRICT`. |
| `nombre_producto` | `varchar(200)` | No | Snapshot. |
| `sku` | `varchar(50)` | Sí | Snapshot. |
| `cantidad` | `integer` | No | `> 0`. |
| `precio_unitario` | `integer` | No | `>= 0`. |
| `tipo_iva` | `TipoIva` | No | Snapshot. |
| `neto` | `integer` | No | `>= 0`. |
| `iva` | `integer` | No | `>= 0`. |
| `exento` | `integer` | No | `>= 0`. |
| `total` | `integer` | No | `>= 0`; `= neto + iva + exento`. |

Restricciones e índices:

- `UNIQUE (venta_detalle_id)`: una línea de venta no puede copiarse dos veces a una factura.
- Índices por `factura_id` y `producto_id`.
- `CHECK (cantidad > 0)` y `CHECK (total = neto + iva + exento)`.
- Los valores se copian de la venta y no se recalculan con precios actuales.

### 4.8 `movimientos_stock`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK. |
| `producto_id` | `uuid` | No | FK a `productos`, `RESTRICT`. |
| `venta_id` | `uuid` | Sí | FK a `ventas`, `RESTRICT`. |
| `tipo_movimiento` | `TipoMovimientoStock` | No | Enum. Define el efecto sobre el stock. |
| `cantidad` | `integer` | No | Siempre positiva (`> 0`); el tipo determina si se suma o se resta. |
| `motivo` | `varchar(300)` | No | Descripción legible. |
| `idempotency_key` | `varchar(120)` | No | Único. |
| `created_at` | `timestamptz(3)` | No | Default `now()`. |

Convención de cantidades:

- `cantidad` se almacena **siempre como valor positivo**. Nunca se usa el signo para codificar el efecto.
- `tipo_movimiento` determina el efecto sobre el stock: `ENTRADA`, `REVERSA` y `AJUSTE_AUMENTA` **suman**; `SALIDA` y `AJUSTE_DISMINUYE` **restan**.
- En el MVP solo se emiten `ENTRADA` y `SALIDA`. Las variantes de ajuste se reservan para una fase futura con migración no destructiva del enum.

Restricciones:

- `CHECK (cantidad > 0)`.
- `CHECK (tipo_movimiento NOT IN ('SALIDA', 'REVERSA') OR venta_id IS NOT NULL)`.
- `UNIQUE (idempotency_key)`.
- Índices: `(producto_id, created_at)`, `(venta_id)`.

Para una venta se crea **un movimiento agregado por producto**, con cantidad positiva y tipo `SALIDA`. La clave de idempotencia tiene la forma `venta:{ventaId}:salida:{productoId}`. Si la venta tiene dos líneas del mismo producto, se rechaza antes de llegar aquí.

### 4.9 `factura_eventos`

| Columna | Tipo | Nulo | Restricción / valor |
|---|---|---:|---|
| `id` | `uuid` | No | PK. |
| `factura_id` | `uuid` | No | FK a `facturas`, `RESTRICT`. |
| `tipo` | `TipoEventoFactura` | No | Enum. |
| `estado_anterior` | `EstadoFactura` | Sí | Snapshot. |
| `estado_nuevo` | `EstadoFactura` | Sí | Snapshot. |
| `proveedor` | `varchar(50)` | Sí | `mock` cuando corresponde. |
| `codigo` | `varchar(80)` | Sí | Código de error o resultado. |
| `mensaje` | `text` | Sí | Mensaje comprensible, sin datos sensibles innecesarios. |
| `metadata` | `jsonb` | Sí | Metadatos acotados del intento; no se guarda el PDF. |
| `created_at` | `timestamptz(3)` | No | Default `now()`. |

Restricciones e índices:

- Índice `(factura_id, created_at)`.
- Tabla append-only: no se actualiza ni se elimina.
- No se guarda una copia completa de los datos personales del receptor; ya están en la factura.

---

## 5. Cambios respecto del modelo solicitado

| Cambio | Motivo | Impacto |
|---|---|---|
| Tabla `secuencias` | Evitar folios duplicados y `COUNT(*) + 1`. | Ninguno sobre el dominio; es infraestructura. |
| Tabla `factura_eventos` | Historial de estados e intentos, incluido el rechazo. | Auditoría y UI de error. |
| `ventas.idempotency_key` | Evitar ventas duplicadas por doble clic o reintento de red. | Obligatorio en la creación. |
| `ventas.factura_id` nullable y **sin UNIQUE** | La columna de una sola factura por venta ya limita la relación; el `UNIQUE` habría impedido varias ventas por factura. | `BillingService` comprueba en transacción que la venta no tenga factura y que la factura no tenga otra venta; el MVP queda 1:1. |
| `facturas.folio_simulado` nullable (`String? @unique` en Prisma) | El folio se asigna solo cuando la emisión es aceptada. | Un rechazo no consume folio; `BillingService` lo asigna vía `SequenceService`. |
| `facturas.fecha_solicitud`, `fecha_aceptacion` y `fecha_emision_efectiva` | Separar solicitud, aceptación y emisión efectiva; no se registra una emisión antes de existir aceptación. | Las tres se registran en momentos distintos; `folio_simulado` y `fecha_emision_efectiva` son obligatorios en `EMITIDA`. |
| `facturas.emisor_*` (snapshot del emisor) | Conservar los datos del emisor al momento de emitir. | La regeneración de PDF histórico no depende de la configuración actual. |
| `facturas.correo` y `clientes.correo` opcionales | El correo es un dato de contacto, no de identificación tributaria. | No bloquea el registro ni la emisión. |
| `facturas.proveedor` y `proveedor_documento_id` | Trazabilidad del adaptador que emitió. | No cambia la interfaz. |
| `movimientos_stock.cantidad` siempre positiva | El tipo de movimiento define si suma o resta; se evita mezclar convenciones. | La UI muestra tipo y efecto; el MVP solo emite `ENTRADA` y `SALIDA`. |
| `TipoMovimientoStock` reserva `AJUSTE_AUMENTA` / `AJUSTE_DISMINUYE` | Distinguir ajustes futuros que aumentan o disminuyen stock. | Sin implementación en el MVP; migración no destructiva al agregarlos. |
| `factura_detalles.venta_detalle_id UNIQUE` | Evita copiar dos veces la misma línea. | Refuerza la trazabilidad. |
| Triggers de inmutabilidad | La aplicación no es la única defensa. | Requiere SQL en migración. |
| `BORRADOR` no usado en el MVP | No se pidió persistir carritos. | El enum queda preparado. |

No se creó una columna `venta_id` en `facturas`. Eso habría creado una relación uno-a-uno accidental y habría contradicho la decisión estructural solicitada.

---

## 6. Esquema Prisma propuesto

> Este bloque es documentación de diseño. No se ha creado `prisma/schema.prisma` ni se ha ejecutado una migración.

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum TipoIva {
  AFECTO
  EXENTO
}

enum EstadoVenta {
  BORRADOR
  CONFIRMADA
  FACTURADA
}

enum OrigenVenta {
  POS
  FACTURACION_DIRECTA
}

enum EstadoFactura {
  PENDIENTE
  EMITIDA
  RECHAZADA
  ANULADA
}

enum TipoDocumento {
  FACTURA_AFECTA
  FACTURA_EXENTA
  NOTA_CREDITO
}

enum TipoMovimientoStock {
  ENTRADA
  SALIDA
  AJUSTE
  REVERSA
}

enum TipoEventoFactura {
  CREADA
  EMISION_INICIADA
  EMISION_ACEPTADA
  EMISION_RECHAZADA
  REINTENTO_SOLICITADO
  PDF_GENERADO
  PDF_ERROR
}

model Cliente {
  id              String    @id @default(uuid(7)) @db.Uuid
  rut             String    @unique @db.VarChar(12)
  razonSocial     String    @map("razon_social") @db.VarChar(200)
  giro            String    @db.VarChar(200)
  direccion       String    @db.VarChar(300)
  comuna          String    @db.VarChar(100)
  correo          String    @db.VarChar(254)
  telefono        String?   @db.VarChar(30)
  activo          Boolean   @default(true)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime  @updatedAt @map("updated_at") @db.Timestamptz(3)
  ventas          Venta[]
  facturas        Factura[]

  @@index([razonSocial])
  @@index([activo])
  @@map("clientes")
}

model Producto {
  id              String             @id @default(uuid(7)) @db.Uuid
  sku             String?            @unique @db.VarChar(50)
  nombre          String             @db.VarChar(200)
  descripcion     String?            @db.Text
  precioVenta     Int                @map("precio_venta")
  tipoIva         TipoIva            @map("tipo_iva")
  stockActual     Int                @default(0) @map("stock_actual")
  stockMinimo     Int                @default(0) @map("stock_minimo")
  activo          Boolean            @default(true)
  createdAt       DateTime           @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime           @updatedAt @map("updated_at") @db.Timestamptz(3)
  ventaDetalles   VentaDetalle[]
  facturaDetalles FacturaDetalle[]
  movimientos     MovimientoStock[]

  @@index([nombre])
  @@index([activo])
  @@index([activo, stockActual, stockMinimo])
  @@map("productos")
}

model Secuencia {
  clave       String   @id @db.VarChar(40)
  valor       BigInt   @default(0)
  updatedAt   DateTime @default(now()) @map("updated_at") @db.Timestamptz(3)

  @@map("secuencias")
}

model Venta {
  id             String          @id @default(uuid(7)) @db.Uuid
  numeroInterno  String          @unique @map("numero_interno") @db.VarChar(20)
  estado         EstadoVenta     @default(BORRADOR)
  origen         OrigenVenta
  clienteId      String?         @map("cliente_id") @db.Uuid
  facturaId      String?         @map("factura_id") @db.Uuid
  idempotencyKey String          @unique @map("idempotency_key") @db.Uuid
  neto           Int
  iva            Int
  exento         Int
  total          Int
  fecha          DateTime        @db.Timestamptz(3)
  createdAt      DateTime        @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt      DateTime        @updatedAt @map("updated_at") @db.Timestamptz(3)
  cliente        Cliente?        @relation(fields: [clienteId], references: [id], onDelete: Restrict)
  factura        Factura?        @relation(fields: [facturaId], references: [id], onDelete: Restrict)
  detalles       VentaDetalle[]
  movimientos    MovimientoStock[]

  @@index([estado, fecha])
  @@index([clienteId])
  @@index([facturaId])
  @@map("ventas")
}

model VentaDetalle {
  id              String           @id @default(uuid(7)) @db.Uuid
  ventaId         String           @map("venta_id") @db.Uuid
  productoId      String?          @map("producto_id") @db.Uuid
  nombreProducto  String           @map("nombre_producto") @db.VarChar(200)
  sku             String?          @db.VarChar(50)
  cantidad        Int
  precioUnitario  Int              @map("precio_unitario")
  tipoIva         TipoIva          @map("tipo_iva")
  neto            Int
  iva             Int
  exento          Int
  total           Int
  venta           Venta            @relation(fields: [ventaId], references: [id], onDelete: Restrict)
  producto        Producto?        @relation(fields: [productoId], references: [id], onDelete: Restrict)
  facturaDetalle  FacturaDetalle?

  @@unique([ventaId, productoId])
  @@index([ventaId])
  @@index([productoId])
  @@map("venta_detalles")
}

model Factura {
  id                     String          @id @default(uuid(7)) @db.Uuid
  folioSimulado          Int?            @unique @map("folio_simulado")
  tipoDocumento          TipoDocumento   @map("tipo_documento")
  estado                 EstadoFactura   @default(PENDIENTE)
  clienteId              String?         @map("cliente_id") @db.Uuid
  rutReceptor            String          @map("rut_receptor") @db.VarChar(12)
  razonSocial            String          @map("razon_social") @db.VarChar(200)
  giro                   String          @db.VarChar(200)
  direccion              String          @db.VarChar(300)
  comuna                 String          @db.VarChar(100)
  correo                 String          @db.VarChar(254)
  telefono               String?         @db.VarChar(30)
  neto                   Int
  iva                    Int
  exento                 Int
  total                  Int
  fechaEmision           DateTime?       @map("fecha_emision") @db.Timestamptz(3)
  idempotencyKey         String          @unique @map("idempotency_key") @db.Uuid
  documentoReferenciaId  String?         @map("documento_referencia_id") @db.Uuid
  creadoPor              String?         @map("creado_por") @db.VarChar(100)
  proveedor              String          @db.VarChar(50)
  proveedorDocumentoId   String?         @map("proveedor_documento_id") @db.VarChar(255)
  pdfPath                String?         @map("pdf_path") @db.VarChar(500)
  xmlPath                String?         @map("xml_path") @db.VarChar(500)
  createdAt              DateTime        @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt              DateTime        @updatedAt @map("updated_at") @db.Timestamptz(3)
  cliente                Cliente?        @relation(fields: [clienteId], references: [id], onDelete: Restrict)
  documentoReferencia    Factura?        @relation("ReferenciaDocumento", fields: [documentoReferenciaId], references: [id], onDelete: Restrict)
  documentosReferenciados Factura[]      @relation("ReferenciaDocumento")
  ventas                 Venta[]
  detalles               FacturaDetalle[]
  eventos                FacturaEvento[]

  @@index([estado, fechaEmision])
  @@index([rutReceptor])
  @@index([clienteId])
  @@index([documentoReferenciaId])
  @@map("facturas")
}

model FacturaDetalle {
  id              String       @id @default(uuid(7)) @db.Uuid
  facturaId       String       @map("factura_id") @db.Uuid
  productoId      String?      @map("producto_id") @db.Uuid
  ventaDetalleId  String?      @unique @map("venta_detalle_id") @db.Uuid
  nombreProducto  String       @map("nombre_producto") @db.VarChar(200)
  sku             String?      @db.VarChar(50)
  cantidad        Int
  precioUnitario  Int          @map("precio_unitario")
  tipoIva         TipoIva      @map("tipo_iva")
  neto            Int
  iva             Int
  exento          Int
  total           Int
  factura         Factura      @relation(fields: [facturaId], references: [id], onDelete: Restrict)
  producto        Producto?    @relation(fields: [productoId], references: [id], onDelete: Restrict)
  ventaDetalle    VentaDetalle? @relation(fields: [ventaDetalleId], references: [id], onDelete: Restrict)

  @@index([facturaId])
  @@index([productoId])
  @@map("factura_detalles")
}

model MovimientoStock {
  id             String               @id @default(uuid(7)) @db.Uuid
  productoId     String               @map("producto_id") @db.Uuid
  ventaId        String?              @map("venta_id") @db.Uuid
  tipoMovimiento TipoMovimientoStock  @map("tipo_movimiento")
  cantidad       Int
  motivo         String               @db.VarChar(300)
  idempotencyKey String               @unique @map("idempotency_key") @db.VarChar(120)
  createdAt      DateTime             @default(now()) @map("created_at") @db.Timestamptz(3)
  producto       Producto             @relation(fields: [productoId], references: [id], onDelete: Restrict)
  venta          Venta?               @relation(fields: [ventaId], references: [id], onDelete: Restrict)

  @@index([productoId, createdAt])
  @@index([ventaId])
  @@map("movimientos_stock")
}

model FacturaEvento {
  id              String           @id @default(uuid(7)) @db.Uuid
  facturaId       String           @map("factura_id") @db.Uuid
  tipo            TipoEventoFactura
  estadoAnterior  EstadoFactura?   @map("estado_anterior")
  estadoNuevo     EstadoFactura?   @map("estado_nuevo")
  proveedor       String?          @db.VarChar(50)
  codigo          String?          @db.VarChar(80)
  mensaje         String?          @db.Text
  metadata        Json?
  createdAt       DateTime         @default(now()) @map("created_at") @db.Timestamptz(3)
  factura         Factura          @relation(fields: [facturaId], references: [id], onDelete: Restrict)

  @@index([facturaId, createdAt])
  @@map("factura_eventos")
}
```

### Notas de compatibilidad Prisma 7

- La `datasource` no lleva `url`; se configura en `prisma.config.ts` con `env("DATABASE_URL")`.
- El generador es `prisma-client`, no `prisma-client-js`.
- El cliente se importa desde `src/generated/prisma/client`, no desde `@prisma/client`.
- La conexión se crea con `@prisma/adapter-pg` y un pool `pg`.
- El proyecto debe ser ESM (`"type": "module"`).
- Los `CHECK`, triggers, índices parciales y funciones se agregan en migraciones SQL versionadas porque Prisma no los expresa todos en el schema.

---

## 7. Restricciones e invariantes

### 7.1 Invariantes de negocio

1. `ventas.total = ventas.neto + ventas.iva + ventas.exento`.
2. `facturas.total = facturas.neto + facturas.iva + facturas.exento`.
3. `venta_detalles.total = neto + iva + exento` y lo mismo para `factura_detalles`.
4. La suma de detalles de una venta es igual a los totales de la venta.
5. La suma de detalles de una factura es igual a los totales de la factura.
6. Los totales de la factura son iguales a los de la venta de origen. No se recalculan al facturar.
7. `ventas.factura_id` tiene un único valor por fila (la columna **no es única**); el servicio `BillingService` verifica en la misma transacción que la venta no tenga factura y que la factura no tenga otra venta asociada, manteniendo la relación 1:1 en el MVP.
8. `facturas` en estado `EMITIDA` requieren `folio_simulado` no nulo y `fecha_emision_efectiva` no nula; el folio se asigna mediante `SequenceService` después de confirmar la aceptación del proveedor.
9. `facturas.folio_simulado` es único cuando no es nulo.
10. Un movimiento `SALIDA` siempre tiene `venta_id`.
11. `productos.stock_actual >= 0`.
12. Una factura `EMITIDA` no puede modificarse en sus datos históricos ni eliminarse.

### 7.2 Reglas de concurrencia

- **Stock:** la solicitud usa una cantidad positiva. La actualización es `UPDATE productos SET stock_actual = stock_actual - $cantidad WHERE id = $id AND stock_actual >= $cantidad AND activo = true`. Si el número de filas afectados es cero, se lanza `STOCK_INSUFICIENTE` y se revierte la transacción. El movimiento se registra con cantidad positiva y tipo `SALIDA`; el tipo determina el efecto sobre el stock.
- **Folio:** `UPDATE secuencias SET valor = valor + 1 WHERE clave = 'FACTURA_MOCK' RETURNING valor` dentro de la transacción de finalización.
- **Factura única por venta:** la aplicación bloquea **ambas filas** (`SELECT ... FOR UPDATE` sobre `ventas` y sobre `facturas`), verifica que `ventas.factura_id` sea `NULL` y que `facturas.factura_id` no tenga otra venta asociada, y crea el vínculo en la misma transacción. La FK de un solo valor impide que una venta apunte a dos facturas. `UNIQUE (factura_detalles.venta_detalle_id)` impide copiar dos veces la misma línea. No se usa `UNIQUE (ventas.factura_id)` porque impediría varias ventas por factura en el futuro.
- **Idempotencia:** las restricciones únicas de `ventas.idempotency_key` y `facturas.idempotency_key` son la defensa final. Si se repite la clave, se devuelve el registro existente y no se ejecuta de nuevo el efecto.
- **Movimientos:** `UNIQUE (idempotency_key)` impide duplicar el descuento de una venta.
- **Aislamiento:** `READ COMMITTED` es suficiente con actualizaciones condicionales y restricciones únicas. No se usa `SERIALIZABLE` por defecto para evitar reintentos innecesarios.

### 7.3 Triggers de inmutabilidad

Se crearán en una migración SQL:

1. `facturas_no_delete`: `BEFORE DELETE ON facturas` → excepción.
2. `factura_detalles_no_delete`: `BEFORE DELETE ON factura_detalles` → excepción.
3. `factura_emitida_protegida`: `BEFORE UPDATE ON facturas`; si `OLD.estado = 'EMITIDA'`, solo permite cambios en `pdf_path`, `xml_path`, `updated_at` y el paso a `ANULADA` (reservado). Cualquier cambio de receptor, líneas o montos falla.
4. `factura_detalles_emitida_protegida`: impide insertar, modificar o borrar detalles cuyo padre esté `EMITIDA`.
5. `factura_eventos_append_only`: impide `UPDATE` y `DELETE`.
6. `venta_confirmada_protegida`: impide borrar ventas `CONFIRMADA`/`FACTURADA` y modificar sus detalles.

Los triggers se prueban explícitamente desde SQL, no solo desde la aplicación.

---

## 8. Cálculo de IVA y redondeo

### 8.1 Política

- Todos los precios unitarios del catálogo están **con IVA incluido**.
- La tasa es 19% para productos `AFECTO`.
- Los productos `EXENTO` no generan IVA.
- Se redondea **una vez por línea**, al calcular el neto desde el total bruto de la línea.
- El redondeo es **half-up** (0,5 hacia arriba) para importes positivos.
- No se usan flotantes. La fórmula se implementa con aritmética entera.

### 8.2 Fórmulas

Para una línea afecta:

```text
bruto_linea = precio_unitario * cantidad
neto_linea  = floor((bruto_linea * 200 + 119) / 238)
iva_linea   = bruto_linea - neto_linea
exento_linea = 0
total_linea = bruto_linea
```

La expresión `floor((bruto * 200 + 119) / 238)` es una implementación entera de `round_half_up(bruto / 1,19)`.

Para una línea exenta:

```text
bruto_linea  = precio_unitario * cantidad
neto_linea   = 0
iva_linea    = 0
exento_linea = bruto_linea
total_linea  = bruto_linea
```

Para el documento:

```text
neto   = suma(neto_linea)
iva    = suma(iva_linea)
exento = suma(exento_linea)
total  = suma(total_linea)
```

Se verifica siempre:

```text
neto + iva + exento = total
```

### 8.3 Ejemplos obligatorios

| Caso | Cálculo | Neto | IVA | Exento | Total |
|---|---|---:|---:|---:|---:|
| Afecto $1.190 | `1.190 / 1,19 = 1.000` | 1.000 | 190 | 0 | 1.190 |
| Exento $1.190 | sin IVA | 0 | 0 | 1.190 | 1.190 |
| Afecto $1.190 x 2 | `2.380 / 1,19 = 2.000` | 2.000 | 380 | 0 | 2.380 |
| Mixto: $1.190 afecto + $500 exento | líneas separadas | 1.000 | 190 | 500 | 1.690 |
| Redondeo: $100 afecto | `100 / 1,19 = 84,03` → 84 | 84 | 16 | 0 | 100 |
| Redondeo: $101 afecto | `101 / 1,19 = 84,87` → 85 | 85 | 16 | 0 | 101 |

Los casos exactos se cubren en pruebas unitarias, incluidas cantidades mayores a uno y combinaciones afectas/exentas.

### 8.4 Límites monetarios

- `precio_venta`, montos de línea y totales usan `integer` de PostgreSQL.
- Se fija un límite de negocio de **2.000.000.000 CLP** por campo, inferior a `2.147.483.647`.
- El servidor valida el producto (`precio * cantidad`) antes de escribir y rechaza desbordes.
- El límite es suficiente para el MVP y evita `bigint` en la API y en el cliente. Si se supera, se informa un error comprensible.
- El uso de `bigint` para las secuencias es independiente; los folios visibles siguen siendo enteros de 32 bits mientras no se supere el límite.

### 8.5 De venta a factura

La factura **no vuelve a calcular IVA**. Copia los importes ya almacenados en `venta_detalles` y en `ventas`, y verifica que la suma de las líneas coincida con los totales. Esto evita el doble cobro de IVA y preserva el precio histórico.

---

## 9. Numeración simulada

### 9.1 Folio

- Secuencia única `FACTURA_MOCK`.
- Valor interno: entero positivo (`1`, `2`, `3`...).
- Presentación: `MOCK-00001`, `MOCK-00002`.
- Se asigna al aceptar la emisión, no al crear la factura.
- `folio_simulado` queda `NULL` mientras la factura está `PENDIENTE` o `RECHAZADA`.
- No representa un folio autorizado por el SII.

### 9.2 Nombre de archivo

Formato:

```text
F{folio_padded}_{rut_sin_puntos}_{YYYY-MM-DD}.pdf
```

Ejemplo:

```text
F00123_76123456-7_2026-12-28.pdf
```

Reglas:

- `folio_padded` usa al menos 5 dígitos; si el folio supera 99999, se conservan todos los dígitos.
- El RUT conserva el guion y el dígito verificador, y elimina puntos.
- La fecha se calcula en `America/Santiago`, no en UTC, para que el nombre coincida con la fecha mostrada.
- El nombre se genera en el servidor; no se acepta un nombre de archivo del cliente.

### 9.3 Número interno de venta

- Secuencia `VENTA`.
- Formato `V-000001`.
- Se asigna al confirmar la venta, dentro de la transacción.

---

## 10. Idempotencia e integridad de operaciones

### 10.1 Claves

| Operación | Dónde se guarda | Formato |
|---|---|---|
| Confirmar venta | `ventas.idempotency_key` | UUID generado por la UI al abrir el formulario. |
| Emitir factura | `facturas.idempotency_key` | UUID estable de la operación de facturación. |
| Movimiento de stock | `movimientos_stock.idempotency_key` | `venta:{uuid}:salida:{productoId}`. |

### 10.2 Comportamiento

- Si se repite una venta con la misma clave, el servicio devuelve la venta existente y no descuenta stock.
- Si se repite una factura con la misma clave, el servicio devuelve la factura existente. Si está `PENDIENTE` o `RECHAZADA`, puede reanudar el intento; no crea otra factura.
- Una misma clave con contenido distinto es un error de cliente. En el MVP se detecta comparando la venta/factura existente con la solicitud; no se crea un registro nuevo.
- La UI deshabilita el botón mientras la acción está en curso, pero la protección definitiva está en la base.

### 10.3 Límite conocido

La llamada al proveedor Mock es síncrona y local. Si dos solicitudes concurrentes reanudan exactamente la misma factura `PENDIENTE`, ambas podrían invocar al Mock. No se crearían dos facturas ni se duplicaría stock, pero sí podrían registrarse dos eventos de intento. Para un proveedor real se deberá implementar idempotencia del lado del proveedor y un bloqueo de emisión antes de conectar producción. Está fuera del MVP.

---

## 11. Máquinas de estado

### Factura

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE: crear factura y snapshot
    PENDIENTE --> EMITIDA: proveedor acepta
    PENDIENTE --> RECHAZADA: proveedor rechaza
    RECHAZADA --> PENDIENTE: reintento manual del mismo documento
    EMITIDA --> ANULADA: reservado, sin UI en Fase 1
    EMITIDA --> [*]
    RECHAZADA --> [*]
    ANULADA --> [*]
```

Reglas:

- `EMITIDA` es inmutable en sus datos históricos.
- `ANULADA` no se implementa en la UI ni en la API.
- Un rechazo no crea una factura nueva.
- El reintento reutiliza la misma factura y el mismo `operationId`.

### Venta

```mermaid
stateDiagram-v2
    [*] --> CONFIRMADA: confirmar venta
    BORRADOR --> CONFIRMADA: futuro, no usado en MVP
    CONFIRMADA --> FACTURADA: factura EMITIDA
    CONFIRMADA --> [*]
    FACTURADA --> [*]
```

- `BORRADOR` no se persiste en el MVP.
- Una venta `CONFIRMADA` puede quedar vinculada a una factura `RECHAZADA`; sigue siendo la única factura de esa venta.
- No se permite una segunda factura para la venta, ni siquiera después de un rechazo.

---

## 12. Índices y consultas previstas

| Consulta | Índice / estrategia |
|---|---|
| Cliente por RUT | `UNIQUE (rut)`. |
| Búsqueda de productos por nombre/SKU | `sku` único; índice por `nombre`; `contains` para MVP con dataset pequeño. |
| Ventas pendientes de facturar | `(estado, fecha)` + filtro `factura_id IS NULL`. |
| Historial de facturas | `(estado, fecha_emision_efectiva)`. |
| Facturas por receptor | `rut_receptor`. |
| Movimientos por producto | `(producto_id, created_at)`. |
| Movimientos por venta | `venta_id`. |
| Eventos por factura | `(factura_id, created_at)`. |
| Stock bajo | `(activo, stock_actual, stock_minimo)` y comparación en consulta. |

Para búsquedas `%texto%` a gran escala se podría evaluar `pg_trgm` en el futuro. No se incorpora ahora porque el volumen del MVP no lo justifica y añade una extensión.

---

## 13. Migraciones y seed

### Estrategia

1. `prisma migrate dev --name init` crea la migración inicial en desarrollo.
2. Una migración SQL adicional, versionada, agrega `CHECK`, triggers e índices que Prisma no modela.
3. `prisma migrate deploy` se usa en pruebas y en arranque controlado; nunca `db push` para cambios permanentes.
4. No se edita una migración ya aplicada. Los cambios se hacen con una nueva migración.
5. Las migraciones destructivas requieren aprobación explícita y respaldo.

### Seed

El seed debe ser idempotente y no debe crear documentos tributarios reales:

- 2 clientes demo con RUT válidos y ficticios;
- 8 productos: afectos, exentos, con stock, con stock bajo y uno inactivo;
- movimientos de stock iniciales para los productos con stock;
- filas `VENTA` y `FACTURA_MOCK` en `secuencias`;
- ningún folio consumido ni factura emitida por defecto.

El seed usa `upsert` por claves naturales (RUT, SKU) y no depende de IDs aleatorios.

---

## 14. Seguridad y datos

- `DATABASE_URL` es secreta y no se registra.
- No se exponen IDs internos en rutas de archivo; el endpoint recibe el UUID de la factura.
- No se guardan certificados, CAF ni credenciales tributarias.
- Los datos del receptor se conservan por obligación de trazabilidad del MVP, incluso si el cliente se desactiva.
- El borrado físico de clientes/productos está prohibido por política y por `RESTRICT`.
- Los archivos PDF se guardan fuera de `public/` y se sirven solo mediante un Route Handler autenticado por el hecho de ser local; no hay autorización por usuario en el MVP.
- Un respaldo del MVP debe incluir PostgreSQL y la carpeta `storage/`; el respaldo no está automatizado.

---

## 15. Preguntas cerradas por esta propuesta

1. **¿Dónde vive la relación venta-factura?** En `ventas.factura_id`, nullable y sin `UNIQUE`.
2. **¿Se puede facturar dos veces una venta?** No; el servicio bloquea la venta, verifica que no tenga factura y la FK de un solo valor impide dos vínculos.
3. **¿Se descuenta stock al facturar?** No; solo al confirmar la venta.
4. **¿Qué pasa si el proveedor rechaza?** Se conserva el evento, la venta sigue confirmada y se puede reintentar la misma factura.
5. **¿Se puede editar una factura emitida?** No; triggers y servicios lo impiden.
6. **¿Se recalcula el IVA al facturar?** No; se copia y se verifica.
7. **¿El folio es un folio del SII?** No; es simulado y se muestra como `MOCK-xxxxx`.
8. **¿Se puede eliminar un producto usado?** No; se desactiva.

Las decisiones que aún requieren aprobación están en `docs/decisions.md`.
