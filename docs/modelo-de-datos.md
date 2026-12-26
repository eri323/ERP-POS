---
tags: [proyecto, erp, pos, modelo-de-datos]
creado: 2026-11-21
estado: borrador v2 — para revisar
---

# ERP POS — Modelo de datos v2

> [!summary]
> Segunda versión del modelo de [[ERP POS]]. Recoge lo conversado el 2026-11-21: suscripción
> separada de membresía, empresa activa, impuestos por línea, una sola regla de precio, costeo,
> estados del serial y lecciones de un sistema en producción usado como referencia.
> Lo marcado **⚠️ por confirmar** todavía no está decidido.

---

## 0. Reglas que aplican a todas las tablas

1. **`empresa_id NOT NULL` en todas las tablas**, incluidas las hijas (`venta_items`, `venta_pagos`,
   `compra_items`, `traslado_items`…). Excepción: tablas de plataforma (`planes`).
2. **Claves foráneas compuestas** `(empresa_id, x_id)`: una fila de la empresa A no puede apuntar a
   una fila de la B, ni siquiera desde una función `SECURITY DEFINER` con un error.
3. **RLS activa en todas las tablas**, con un test que falla si alguna no la tiene.
4. **La empresa sale de `empresa_actual()`**, nunca del request.
5. **Los libros (`movimientos_inventario`, `movimientos_caja`, `auditoria`) solo aceptan `INSERT`**,
   y solo desde las funciones transaccionales. `UPDATE` y `DELETE` revocados.
6. **Nada se borra, se anula**, con motivo y usuario.
7. **Plata y cantidades en `numeric`.** IDs `uuid`.
8. **Columnas comunes:** `id`, `empresa_id`, `creado_en`, `creado_por`.
9. **Nada específico de un cliente en el esquema.** Nada de columnas `belleza_config`. Lo que es de
   un nicho entra como módulo general.

---

## 1. Vista general

```mermaid
erDiagram
    PLANES ||--o{ SUSCRIPCIONES : ""
    EMPRESAS ||--|| SUSCRIPCIONES : "tiene vigente"
    EMPRESAS ||--o{ EMPRESA_MODULOS : prende
    EMPRESAS ||--o{ SEDES : tiene
    EMPRESAS ||--o{ MEMBRESIAS : tiene
    PERFILES ||--o{ MEMBRESIAS : "pertenece a"
    MEMBRESIAS ||--o{ MEMBRESIA_SEDES : "opera en"

    IMPUESTOS ||--o{ PRODUCTOS : grava
    PRODUCTOS ||--|{ VARIANTES : "mín. 1"
    VARIANTES ||--o{ PRESENTACIONES : ""
    LISTAS_PRECIOS ||--o{ PRECIOS : ""
    VARIANTES ||--o{ PRECIOS : ""
    VARIANTES ||--o{ UNIDADES_SERIAL : ""

    VARIANTES ||--o{ MOVIMIENTOS_INVENTARIO : ""
    VARIANTES ||--o{ STOCK_ACTUAL : ""

    PROVEEDORES ||--o{ COMPRAS : ""
    COMPRAS ||--|{ COMPRA_ITEMS : ""

    CLIENTES ||--o{ VENTAS : ""
    VENTAS ||--|{ VENTA_ITEMS : ""
    VENTAS ||--|{ VENTA_PAGOS : ""
    VENTAS ||--o{ RETOMAS : "módulo"
    VENTA_ITEMS ||--o| GARANTIAS : ""
    VENTAS ||--o{ DEVOLUCIONES : ""
    DEVOLUCIONES ||--|{ DEVOLUCION_ITEMS : ""
    DEVOLUCIONES ||--o| VALES : "saldo a favor"
    VARIANTES ||--o{ LOTES : "puerta"
    VENTAS ||--o{ DOCUMENTOS_ELECTRONICOS : "fase final"

    CAJAS ||--o{ CAJA_SESIONES : ""
    CAJA_SESIONES ||--o{ MOVIMIENTOS_CAJA : ""

    TRASLADOS ||--|{ TRASLADO_ITEMS : ""
```

---

## 2. Plataforma: planes, suscripción y módulos

**Qué cambió:** en v1 la mensualidad estaba mezclada con `membresias`. Ahora va aparte. Se copia la
idea del sistema de referencia (aviso → restringido → bloqueado), pero con **un solo lugar** que
decide qué módulos tiene prendidos una empresa.

| Tabla | Columnas clave | Notas |
|---|---|---|
| `planes` | `id`, `codigo`, `nombre`, `precio_mensual`, `modulos_incluidos` (text[]), `max_sedes`, `max_usuarios`, `dias_prueba`, `dias_mora`, `dias_restringida`, `dias_retencion`, `activo` | De plataforma, sin `empresa_id` |
| `suscripciones` | `id`, `empresa_id`, `plan_id`, `es_prueba`, `periodo_inicio`, `periodo_fin`, `cancelada_en` | **Una fila por empresa** (`unique (empresa_id)`). No guarda el estado: lo calcula `estado_suscripcion()`. Renovar = mover `periodo_fin`. La ve solo el `dueno` (*decidido 2026-11-21*: reemplaza `estado` y `gracia_hasta`) |
| `empresa_modulos` | `empresa_id`, `modulo`, `activo`, `origen` (`plan`, `manual`) | **Única fuente** de qué está prendido. El plan solo la siembra |

**Estados y qué puede hacer la empresa en cada uno** (*decidido 2026-11-21*):

| Estado | Cuándo | Qué puede hacer |
|---|---|---|
| `prueba` | Primeros 14 días desde que se crea la empresa | Todo |
| `activa` | Pagó y está dentro del periodo | Todo |
| `en_mora` | Días 1 a 5 después de `periodo_fin` | Todo, con aviso en pantalla |
| `restringida` | Días 6 a 30. También la prueba que vence sin pago, sin pasar por mora | Consultar y exportar. No vende ni abre caja, **pero sí cierra la caja que tenga abierta** |
| `suspendida` | Día 31 en adelante | Solo exportar sus datos (Ley 1581: los datos son suyos) |
| `cancelada` | La empresa pide irse. *Pendiente, no implementado en la fase 1:* pasar sola a `cancelada` tras 90 días suspendida (`dias_retencion` aún no se usa) | Exportar durante 90 días; después se borran sus datos |

Reglas:

- **El estado se deriva de las fechas, no lo cambia un proceso nocturno.** `estado_suscripcion()`
  lo calcula con `periodo_fin` y la fecha de hoy. Así no hay una tarea que falle y deje a una
  tienda bloqueada. Solo `cancelada` se marca a mano y se guarda.
- **Los días (14, 5, 30, 90) son un criterio, no salen de un dato.** Se guardan como valores del
  plan para poder ajustarlos sin migración.
- **En el MVP los pagos se registran a mano**, directo en la base, sin pasarela ni pantalla de
  administración de plataforma.
- **Antes de borrar** una empresa cancelada debe haber tenido la exportación disponible los 90
  días. ⚠️ Confirmar con el contador o un abogado cuánto tiempo debe guardar sus libros el
  comerciante: la obligación es suya, pero conviene avisarle.

Lo hace cumplir `empresa_puede_operar()`. La llaman las funciones que mueven plata o inventario,
no la pantalla. `cerrar_caja` la llama en modo "permitir en `restringida`".

---

## 3. Quién: empresas, sedes, usuarios

| Tabla | Columnas clave | Notas |
|---|---|---|
| `empresas` | `id`, `nombre`, `tipo_negocio`, `razon_social`, `tipo_documento`, `nit`, `dv`, `regimen`, `responsable_iva` (default `false`), `tope_descuento_vendedor` (default 0), `activa` | El tenant. `responsable_iva` decide si las ventas separan IVA y si el costo de compra va con o sin IVA (sección 17) |
| `sedes` | `id`, `empresa_id`, `nombre`, `tipo` (`tienda`, `bodega`), `razon_social?`, `nit?`, `direccion`, `activa` | Datos fiscales opcionales, heredan de la empresa |
| `perfiles` | `id` (= `auth.users.id`), `nombre`, `telefono` | Sin rol ni empresa |
| `membresias` | `id`, `empresa_id`, `usuario_id`, `rol` (`dueno`, `admin_sede`, `vendedor`, `consulta`), `activa` | **Qué usuario pertenece a qué empresa.** No es la mensualidad. `UNIQUE (usuario_id)` en v1 |
| `membresia_sedes` | `empresa_id`, `membresia_id`, `sede_id` | Sedes donde opera. El dueño las ve todas |

**Un usuario, una empresa (decidido 2026-11-21).** `empresa_actual()` devuelve la `empresa_id` de
la única membresía activa del usuario. Si no tiene, devuelve `NULL` y la RLS no muestra nada.

- **Por qué se mantiene la tabla `membresias`:** si mañana un usuario necesita varias empresas (el
  caso más probable es un dueño con dos negocios distintos), basta con quitar el `UNIQUE` y agregar
  una empresa activa. No hay datos que migrar. **No** poner `empresa_id` en `perfiles`.
- **El usuario no puede editar su `rol` ni sus membresías.** Solo el dueño, desde una función.
  Es la lección del sistema de referencia.

---

## 4. Catálogo

**Qué cambió:** el impuesto pasa a una tabla, los códigos de barras son únicos y nada de la tienda
web vive en el producto.

| Tabla | Columnas clave | Notas |
|---|---|---|
| `impuestos` | `id`, `empresa_id`, `nombre`, `tipo` (`gravado`, `exento`, `excluido`, `no_aplica`), `tarifa`, `codigo_dian` | Se siembra con no aplica, IVA 19%, IVA 5%, exento y excluido. Factus pide el código DIAN por línea |
| `categorias` | `id`, `empresa_id`, `nombre`, `padre_id?` | |
| `marcas` | `id`, `empresa_id`, `nombre` | |
| `productos` | `id`, `empresa_id`, `categoria_id?`, `marca_id?`, `nombre`, `impuesto_id`, `control` (`cantidad`, `serial`, `lote`), `fraccionable`, `tiene_variantes`, `controla_inventario`, `costo_fijo?`, `unidad_base`, `meses_garantia`, `activo` | Interruptores = nivel 2 de configuración. Ver reglas abajo |
| `variantes` | `id`, `empresa_id`, `producto_id`, `sku`, `atributos` (jsonb), `es_por_defecto`, `activa` | Todo producto tiene al menos una. `sku` único por empresa |
| `presentaciones` | `id`, `empresa_id`, `variante_id`, `nombre`, `factor` | "Caja x12" → 12 |
| `codigos_barras` | `id`, `empresa_id`, `codigo`, `variante_id`, `presentacion_id?`, `activo` | **Único por empresa** entre los activos. Escanear da un solo resultado |

**Cómo se rastrea y se mide cada producto** (*decidido 2026-11-21*, reemplaza `maneja_serial` y
`se_vende_por_peso`):

- **`control`** dice cómo se rastrea cada unidad: `cantidad` (solo se cuenta), `serial` (cada
  unidad tiene su IMEI o serial, sección 7) o `lote` (cada entrada tiene lote y vencimiento,
  sección 6). Es uno solo: no existe "serial y por lote" a la vez.
- **`fraccionable`** dice si admite cantidades con decimales: 2,5 metros de cable, 0,350 kg de
  clavos. Solo con `control = 'cantidad'`. La unidad sale de `unidad_base` (`und`, `m`, `kg`,
  `l`…).
- **`controla_inventario = false`** es para servicios: fotocopias, reparaciones, instalación,
  domicilio. No tienen stock ni movimientos en el libro, y se venden aunque "no haya". Su costo
  para la utilidad sale de `costo_fijo` (o es 0). Solo con `control = 'cantidad'`.

Lo hacen cumplir `CHECK` en la tabla, no la pantalla.

> [!note] Variantes: por qué una tabla aparte y no "producto hijo"
> El sistema de referencia usa `parent_product_id`. Funciona, pero deja abierto si el padre se
> vende, si tiene stock y dónde va el precio. Aquí la regla es fija: **el producto describe y la
> variante se vende.** Stock, precio y venta apuntan siempre a `variante_id`.

---

## 5. Precios: una sola regla

**Qué cambió:** en v1 había un `lista_id?` suelto. Ahora toda empresa tiene una lista base, y el
precio sale **siempre** de una sola función.

| Tabla | Columnas clave | Notas |
|---|---|---|
| `listas_precios` | `id`, `empresa_id`, `nombre`, `es_base`, `activa` | Se crea una base al crear la empresa. Mañana: "Mayorista N1", "Mayorista N2" |
| `precios` | `id`, `empresa_id`, `lista_id`, `variante_id`, `sede_id?`, `cantidad_minima` (default 1), `precio`, `vigente_desde`, `vigente_hasta?` | `cantidad_minima` reemplaza las columnas `price_wholesale_1/2` |

**`precio_para(variante, cliente, cantidad, sede, fecha)`** se usa en el POS, en reportes y en
cualquier canal futuro. Busca en este orden y devuelve la primera coincidencia vigente con la
`cantidad_minima` más alta que no supere `cantidad`:

1. Lista del cliente + sede
2. Lista del cliente
3. Lista base + sede
4. Lista base

La cantidad va en unidades base, y menos de una unidad (0,350 kg) usa el precio desde 1. Sin precio
devuelve `NULL`; quien vende lo convierte en el error `sin_precio`. Implementado 2026-12-26 con los
pasos 3 y 4; los pasos 1 y 2 entran con la tabla `clientes`.

En v1 no hay precios especiales por cliente ni descuentos guardados. El descuento se da en la venta
y queda en `venta_items.descuento`, con el usuario que lo dio.

---

## 6. Inventario

| Tabla | Columnas clave | Notas |
|---|---|---|
| `movimientos_inventario` | `id`, `empresa_id`, `sede_id`, `variante_id`, `unidad_serial_id?`, `lote_id?`, `tipo`, `cantidad` (± numeric), `costo_unitario`, `documento_tipo`, `documento_id` | **El libro.** Solo `INSERT` desde funciones. `documento_tipo` dice de dónde viene: `compra`, `venta`, `devolucion`, `traslado`, `ajuste`, `retoma` |
| `lotes` | `id`, `empresa_id`, `variante_id`, `codigo`, `vence_en?` | `(empresa_id, variante_id, codigo)` único. Solo para `control = 'lote'` |
| `stock_actual` | `empresa_id`, `sede_id`, `variante_id`, `cantidad`, `costo_promedio` | Lo mantienen las funciones. Se puede reconstruir desde el libro |
| `ajustes_inventario` | `id`, `empresa_id`, `sede_id`, `motivo`, `autorizado_por`, `estado` | Encabezado del ajuste. Sus líneas van al libro |

**Costeo:**
- **Con serial:** costo específico. Cada unidad tiene el suyo en `unidades_serial.costo`.
- **Por cantidad:** **promedio ponderado** por sede (*decidido 2026-11-21*). Cada compra o traslado
  que entra recalcula `stock_actual.costo_promedio`:
  `nuevo = (cantidad_actual × promedio_actual + cantidad_entra × costo_entra) / (cantidad_actual + cantidad_entra)`.
  Las salidas no cambian el promedio. Un traslado sale al promedio de la sede origen y así entra al
  destino.
- **Stock negativo:** en v1 **no se permite vender sin stock**. Con stock negativo el promedio
  deja de tener sentido: no hay costo con qué calcular la utilidad de esa venta.
- La venta copia el costo del momento a `venta_items.costo_unitario` → utilidad y comisiones.

**Lotes: solo la puerta** (*decidido 2026-11-21*). En la v1 existen la tabla `lotes` y la columna
`lote_id?` en el libro, en `compra_items`, `venta_items`, `traslado_items` y `devolucion_items`, para
no tener que migrar el libro después. Las pantallas, la alerta de vencimientos y la regla de qué
lote sale primero son del módulo `lotes`, que viene después. `stock_actual` sigue siendo por
variante y sede; el saldo de cada lote se saca sumando el libro. El costo sigue siendo el promedio
por sede, no por lote.

**Concurrencia:** `registrar_venta` bloquea la fila de `stock_actual` (`SELECT … FOR UPDATE`) antes
de descontar. Si no alcanza, la venta falla completa. Con serial, el
`UPDATE … WHERE estado = 'en_stock'` solo puede ganarlo una venta.

---

## 7. Unidades con serial

| Tabla | Columnas clave | Notas |
|---|---|---|
| `unidades_serial` | `id`, `empresa_id`, `variante_id`, `sede_id`, `serial`, `estado`, `condicion` (`nuevo`, `usado`, `reacondicionado`), `costo`, `compra_item_id?`, `retoma_id?`, `traslado_id?` | `(empresa_id, serial)` único. `sede_id` = última sede donde estuvo físicamente |

**Estados y quién los cambia:**

```mermaid
stateDiagram-v2
    [*] --> en_stock: registrar_compra / retoma
    en_stock --> en_transito: enviar_traslado
    en_transito --> en_stock: recibir_traslado (cambia sede_id)
    en_stock --> vendido: registrar_venta
    vendido --> en_stock: anular_venta / registrar_devolucion
    vendido --> en_garantia: abrir_garantia
    en_garantia --> vendido: garantía resuelta (se devuelve al cliente)
    en_garantia --> devuelto_proveedor: se manda al proveedor
    en_stock --> devuelto_proveedor: devolución de compra
    en_stock --> dado_de_baja: ajuste (robo, daño)
```

- **Solo `en_stock` se puede vender**, y solo en su `sede_id`.
- Se quitaron `comprado` (es lo mismo que `en_stock`) y `reservado`. Este último vuelve cuando
  existan apartados.

---

## 8. Traslados

| Tabla | Columnas clave | Notas |
|---|---|---|
| `traslados` | `id`, `empresa_id`, `sede_origen_id`, `sede_destino_id`, `estado` (`enviado`, `recibido`, `anulado`), `enviado_por`, `recibido_por?` | |
| `traslado_items` | `id`, `empresa_id`, `traslado_id`, `variante_id`, `unidad_serial_id?`, `lote_id?`, `cantidad`, `costo_unitario` | El costo viaja con la mercancía para el promedio de la sede destino |

---

## 9. Compras

| Tabla | Columnas clave | Notas |
|---|---|---|
| `proveedores` | `id`, `empresa_id`, `tipo_documento`, `documento`, `nombre`, `tipo` (`formal`, `informal`), `telefono` | `(empresa_id, tipo_documento, documento)` único |
| `compras` | `id`, `empresa_id`, `sede_id`, `proveedor_id`, `numero_factura_proveedor`, `fecha`, `subtotal`, `impuestos`, `total`, `estado`, `origen` (`manual`, `xml_dian`, `importacion`), `forma_pago` (`caja`, `fuera_caja`, `credito_proveedor`), `adjunto_path` | `credito_proveedor` solo marca la compra; no hay cuentas por pagar en el MVP |
| `compra_items` | `id`, `empresa_id`, `compra_id`, `variante_id`, `presentacion_id?`, `lote_id?`, `cantidad`, `costo_unitario`, `impuesto_id` | Con serial: cada IMEI escaneado crea su `unidades_serial` |

---

## 10. Clientes

**Qué cambió:** **una sola tabla.** El sistema de referencia tiene cuatro y copia el nombre del
cliente en cada pedido.

| Tabla | Columnas clave | Notas |
|---|---|---|
| `clientes` | `id`, `empresa_id`, `tipo_documento`, `documento`, `nombre`, `telefono`, `email`, `direccion`, `lista_precio_id?`, `es_consumidor_final` | `(empresa_id, tipo_documento, documento)` único. Cada empresa tiene una fila "Consumidor final" que usa la venta sin cliente |

`ventas.cliente_id` es obligatorio. Si no se identifica al cliente, va "Consumidor final". La DIAN
lo exige en la fase de facturación.

---

## 11. Ventas (POS)

| Tabla | Columnas clave | Notas |
|---|---|---|
| `consecutivos` | `empresa_id`, `sede_id`, `tipo_documento`, `prefijo`, `siguiente` | Se toma con `FOR UPDATE` dentro de `registrar_venta`. Nunca se repite |
| `ventas` | `id`, `empresa_id`, `sede_id`, `caja_sesion_id`, `cliente_id`, `vendedor_id`, `numero`, `origen` (`mostrador`), `estado` (`pagada`, `anulada`), `subtotal`, `descuento`, `impuestos`, `total`, `anulada_por?`, `anulada_en?`, `motivo_anulacion?` | `(empresa_id, sede_id, numero)` único |
| `venta_items` | `id`, `empresa_id`, `venta_id`, `variante_id`, `unidad_serial_id?`, `lote_id?`, `presentacion_id?`, `cantidad`, `precio_unitario`, `descuento`, `descuento_autorizado_por?`, `impuesto_id`, `tarifa_impuesto`, `valor_impuesto`, `costo_unitario` | **Impuesto por línea**, copiado al vender. Un cambio de tarifa no reescribe ventas viejas |
| `venta_pagos` | `id`, `empresa_id`, `venta_id`, `caja_sesion_id`, `medio`, `valor`, `referencia?`, `retoma_id?`, `vale_id?` | Varios pagos por venta |

### Devoluciones parciales y cambios (*decidido 2026-11-21*)

`anular_venta` revierte la venta completa y sirve para corregir un error del mismo día. Lo diario
es otra cosa: "me llevé tres, devuelvo una" o "cámbiame la talla". Para eso:

| Tabla | Columnas clave | Notas |
|---|---|---|
| `devoluciones` | `id`, `empresa_id`, `sede_id`, `venta_id`, `caja_sesion_id`, `numero`, `motivo`, `forma_reintegro` (`efectivo`, `vale`, `cambio`), `valor_total`, `venta_cambio_id?` | `numero` sale de `consecutivos`. En un cambio, `venta_cambio_id` apunta a la venta nueva |
| `devolucion_items` | `id`, `empresa_id`, `devolucion_id`, `venta_item_id`, `unidad_serial_id?`, `lote_id?`, `cantidad`, `valor` | La suma devuelta de una línea nunca supera lo vendido |
| `vales` | `id`, `empresa_id`, `cliente_id`, `devolucion_id`, `codigo`, `valor`, `saldo`, `estado` (`vigente`, `agotado`, `anulado`) | "Saldo a favor" del cliente. Se usa como pago con `medio = 'vale'` |

Reglas:

- **El inventario vuelve al costo con el que salió** (`venta_items.costo_unitario`), no al promedio
  de hoy. Así la utilidad de la venta original queda bien.
- **Seriales:** la unidad vuelve a `en_stock` en la sede de la devolución.
- **Valor devuelto:** proporcional a lo que se pagó en la línea, con su descuento.
- **Caja:** solo `forma_reintegro = 'efectivo'` genera un movimiento de caja (`tipo = 'devolucion'`,
  negativo). Un vale no es plata. Un cambio se cruza con la venta nueva y solo la diferencia
  pasa por caja.
- **El vale es un pago, no plata**, igual que la retoma: un pago con `medio = 'vale'` no genera
  movimiento de caja, y el uso descuenta `vales.saldo` dentro de `registrar_venta`.
- En la fase de Factus, cada devolución de una venta facturada genera una `nota_credito` parcial.

---

## 12. Retoma (módulo `retomas`)

Solo existe si la empresa tiene prendido el módulo.

| Tabla | Columnas clave | Notas |
|---|---|---|
| `retomas` | `id`, `empresa_id`, `venta_id`, `unidad_serial_id`, `valor_reconocido`, `condicion`, `notas` | El equipo recibido entra como `unidades_serial` en `en_stock`, con `costo = valor_reconocido` |

**Regla para no contar dos veces:** la retoma es un pago con `medio = 'retoma'` y `retoma_id`.
**No genera movimiento de caja**: no es plata. El arqueo de efectivo solo suma `medio = 'efectivo'`.

⚠️ **Por confirmar con el contador:** si recibir el equipo exige documento soporte (le estás
comprando a una persona natural).

---

## 13. Caja

**Qué cambió:** toda la plata que entra o sale de una caja pasa por `movimientos_caja`, y cada
movimiento apunta a su documento. Un solo camino para el arqueo.

| Tabla | Columnas clave | Notas |
|---|---|---|
| `cajas` | `id`, `empresa_id`, `sede_id`, `nombre`, `activa` | |
| `caja_sesiones` | `id`, `empresa_id`, `caja_id`, `estado` (`abierta`, `cerrada`), `abierta_por`, `abierta_en`, `base_inicial`, `cerrada_por?`, `cerrada_en?`, `efectivo_esperado?`, `efectivo_contado?`, `diferencia?` | Una sola sesión abierta por caja |
| `movimientos_caja` | `id`, `empresa_id`, `sede_id`, `caja_sesion_id`, `tipo` (`venta`, `anulacion`, `devolucion`, `ingreso`, `egreso`, `retiro`, `pago_compra`), `medio`, `valor` (±), `documento_tipo`, `documento_id`, `motivo?` | Libro: solo `INSERT` |

El cierre muestra el efectivo contado contra el esperado, y los otros medios (tarjeta, Nequi…)
como totales informativos.

---

## 14. Postventa y rastro

| Tabla | Columnas clave | Notas |
|---|---|---|
| `garantias` | `id`, `empresa_id`, `sede_id`, `venta_item_id`, `unidad_serial_id?`, `vence_en`, `estado`, `notas` | Se crea al vender si `meses_garantia > 0`. Ley 1480 |
| `auditoria` | `id`, `empresa_id`, `tabla`, `registro_id`, `accion`, `antes`, `despues`, `usuario_id`, `creado_en` | La llena un trigger |

---

## 15. Facturación electrónica (fase final, Factus)

**Qué cambió:** en v1 era una columna `factura_electronica_id` en `ventas`. Ahora es una tabla
aparte. Así se agrega al final **sin tocar `ventas`**, y aguanta notas crédito y reintentos.

| Tabla | Columnas clave | Notas |
|---|---|---|
| `resoluciones_dian` | `id`, `empresa_id`, `sede_id`, `tipo`, `prefijo`, `desde`, `hasta`, `vigente_hasta` | |
| `documentos_electronicos` | `id`, `empresa_id`, `venta_id`, `tipo` (`factura`, `pos_electronico`, `nota_credito`), `prefijo`, `numero`, `cufe?`, `estado` (`pendiente`, `enviado`, `aceptado`, `rechazado`), `intentos`, `ultimo_error?`, `respuesta` (jsonb) | Una venta anulada después de facturada genera una `nota_credito` |

> [!warning] Riesgo legal que se mantiene
> Desde 2024 cada venta de POS debe salir como documento electrónico. Mientras esta fase no exista,
> el sistema no puede reemplazar la facturación de un cliente real. Confirmar con el contador.

---

## 16. Funciones transaccionales (todo o nada)

Todas validan `empresa_actual()`, el rol, la sede del usuario y `empresa_puede_operar()`.

| Función | Qué hace en una sola transacción |
|---|---|
| `registrar_compra` | Compra + ítems + unidades serial + libro de inventario + costo promedio. Según `compras.forma_pago`: `caja` genera un `pago_compra` en la caja abierta (falla si no hay); `fuera_caja` y `credito_proveedor` no tocan la caja |
| `registrar_venta` | Toma el consecutivo → bloquea stock → valida seriales `en_stock` en la sede → venta, ítems, pagos y retomas → libros de inventario y caja → garantías |
| `anular_venta` | Marca `anulada` y revierte inventario, seriales y caja con movimientos de signo contrario. **Solo `dueno` o `admin_sede`, y solo mientras la caja de esa venta siga abierta.** Después se usa `registrar_devolucion` |
| `cotizar_carrito` | **Solo lectura.** Recibe las líneas (variante, cantidad, descuento, serial) y devuelve precio por línea con `precio_para`, totales y errores por línea. La pantalla nunca suma precios |
| `buscar_para_vender` | **Solo lectura.** Un texto → coincidencias por código de barras, IMEI `en_stock` en la sede, SKU o nombre, en una sola llamada |
| `registrar_movimiento_caja` | `ingreso`, `egreso` o `retiro` en la caja abierta, con motivo obligatorio. Para el domicilio pagado de la caja o el retiro del dueño |
| `importar_productos` | Recibe filas de un CSV ya leído (nombre, código, SKU, precio, costo, stock inicial, control). Valida todas y crea todas, o ninguna, con la lista de errores por fila. El stock inicial entra al libro como `ajuste` con motivo "inventario inicial" |
| `registrar_devolucion` | Valida que no se devuelva más de lo vendido → devolución e ítems → libro de inventario al costo original → seriales a `en_stock` → caja (si es en efectivo) o vale → en un cambio, llama a `registrar_venta` dentro de la misma transacción |
| `enviar_traslado` / `recibir_traslado` | Origen → `en_transito` → destino, con costo |
| `abrir_caja` / `cerrar_caja` | Sesión y arqueo |
| `ajustar_inventario` | Ajuste con motivo y rol autorizado |
| `precio_para` | La única regla de precio (sección 5) |

**Reglas de todas estas funciones** (*decidido 2026-11-21*):

- **`registrar_venta` no duplica.** El navegador genera el `id` (uuid) de la venta antes de
  cobrar y lo manda. Si ya existe una venta con ese `id` en la empresa, la función devuelve esa
  venta sin hacer nada más. Así, si el 4G se cae al cobrar y el vendedor reintenta, no se cobra dos
  veces. Lo mismo para `registrar_compra`, `registrar_devolucion` y `registrar_movimiento_caja`.
- **`registrar_venta` recibe el total que vio el vendedor** y falla con `precio_cambio` si ya no
  coincide con lo que calcula.
- **Descuentos:** `empresas.tope_descuento_vendedor` (porcentaje, default 0). Si un descuento lo
  supera, la venta necesita `descuento_autorizado_por` (un `dueno` o `admin_sede` que se autentica
  en ese momento). Se guarda en `venta_items`.
- **Errores con código estable**, separado del mensaje: la función lanza
  `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = '<codigo>', DETAIL = '<json con datos>'`.
  La pantalla traduce el código; nunca muestra el texto de Postgres. Lista de códigos en
  `docs/diseno/plan-mvp.md`, sección 5.

---

## 17. Por confirmar

- [x] **POS sin internet** — *decidido 2026-11-21:* v1 solo con internet + módem 4G de respaldo
      en la tienda. Las reglas viven solo en Postgres y `consecutivos` da la numeración. Los UUID
      dejan la puerta abierta a un modo limitado más adelante.
- [x] **Empresa activa** — *decidido 2026-11-21:* un usuario, una empresa. `UNIQUE (usuario_id)`
      en `membresias`. Se puede relajar sin migrar datos.
- [x] **Costeo** — *decidido 2026-11-21:* promedio ponderado por sede para productos por cantidad;
      costo específico para seriales. Sin vender con stock negativo en v1.
- [x] **Régimen de IVA del cliente objetivo** — *decidido 2026-11-21:* la v1 va para tiendas **no
      responsables de IVA**. Compran con el IVA incluido (es parte del costo) y venden a un precio
      final sin separar IVA. Se agrega `empresas.responsable_iva boolean default false`. Si es
      `false`, `registrar_venta` copia a la línea un impuesto "no aplica" con tarifa 0, y el costo
      de compra se guarda con IVA. La estructura de impuesto por línea se mantiene para el día en
      que una empresa pase a ser responsable. Se descarta el cambio 2.1 de
      [[revision-por-tipo-de-tienda]] (varios impuestos por línea).
- [x] **Tipo de control y servicios** — *decidido 2026-11-21:* `productos.control` (`cantidad`,
      `serial`, `lote`) + `fraccionable` reemplazan `maneja_serial` y `se_vende_por_peso`.
      `controla_inventario = false` para servicios, con `costo_fijo?`. Sección 4.
- [x] **Lotes** — *decidido 2026-11-21:* solo la puerta en la v1 (tabla `lotes` y `lote_id?` en el
      libro y en los ítems). Las pantallas son del módulo `lotes`, después. Sección 6.
- [x] **Devoluciones parciales y cambios** — *decidido 2026-11-21:* `devoluciones`,
      `devolucion_items` y `vales`, con `registrar_devolucion`. El inventario vuelve al costo
      original. Sección 11.
- [x] **Facturación electrónica** — *decidido 2026-11-21: en espera, fuera del MVP.* Las tablas de
      la sección 15 no se crean todavía. Como ya están separadas de `ventas`, entran después sin
      tocarla.
- [x] **Requisitos que salen del diseño de pantallas** — *decidido 2026-11-21* (ver
      `docs/diseno/plan-mvp.md`): `registrar_venta` no duplica (uuid del navegador),
      `cotizar_carrito`, `buscar_para_vender`, códigos de error estables. Sección 16.
- [x] **Caja y compras** — *decidido 2026-11-21:* `registrar_movimiento_caja` entra en la fase 2;
      `compras.forma_pago` (`caja`, `fuera_caja`, `credito_proveedor`); anular solo `dueno` o
      `admin_sede` y solo con la caja de la venta abierta; tope de descuento por empresa con
      autorización de un admin.
- [x] **Importación de catálogo desde CSV** — *decidido 2026-11-21:* entra en la fase 2, con
      `importar_productos` (todo o nada).
- [x] **Aviso de mora** — *decidido 2026-11-21:* lo ve solo el `dueno`. El vendedor no.
- [x] **Funciones sin permiso por defecto** — *decidido 2026-11-21:* la migración
      `20261121000100` revoca `execute` de `PUBLIC` sobre las funciones nuevas (`for role
      postgres`). Toda función nueva necesita un `grant execute` explícito al rol que la usa;
      si no, nadie puede llamarla.
- [x] **Quien sale de la empresa** — *decidido 2026-11-21:* desactivar una membresía deja al
      usuario atado a esa empresa (`UNIQUE (usuario_id)` y nada se borra). Quien se va necesita
      una cuenta nueva. Pendiente para más adelante: liberar la membresía, con una tabla de
      historial.
- [x] **El seed y el esquema `pruebas` son solo locales** — *decidido 2026-11-21:* nunca correr
      `supabase db push --include-seed` contra la nube ni activar Branching con el seed. El esquema
      `pruebas` no tiene grants para `anon` ni `authenticated`: los tests lo llaman como `postgres`.
- [x] **Perfil sin nombre** — *decidido 2026-11-21:* queda en `''`, no se copia el correo. El
      correo no se le muestra al resto de la empresa. Migración `20261121000400`.
- [x] **`service_role` y los libros** — *decidido 2026-11-21:* `service_role` conserva
      `update`, `delete` y `truncate` sobre las tablas de `public` (valor por defecto de Supabase).
      Antes de crear la primera tabla de libro en la fase 2 (`movimientos_inventario`,
      `movimientos_caja`, `auditoria`) hay que revocárselos también a `service_role` y ampliar el
      test 000.
- [x] **Dueño de tablas y funciones** — *decidido 2026-11-21:* las tablas y funciones son de
      `postgres`, que se salta RLS, y las funciones `SECURITY DEFINER` dependen de eso. Nunca
      activar `force row level security` sin revisarlas antes.
- [x] **`consulta` no opera en una sede** — *decidido 2026-11-21:* `puede_operar_en_sede` da
      `false` para el rol `consulta`, aunque tenga la sede asignada: solo lee, no vende ni abre
      caja. Migración `20261121000500`.
- [x] **Catálogo y precios** — *decidido 2026-12-26* (migraciones `20261226000100` a `000300`):
      solo el `dueno` escribe, con la suscripción al día y desde funciones. El precio guardado es el
      final que paga el cliente. `vigente_desde` y `vigente_hasta` son `timestamptz`, no fechas,
      para que un cambio a mitad del día rija desde ese momento. `categoria_id` es opcional, porque
      la importación por CSV no la trae. Un código de barras mal puesto se desactiva y queda libre.
      Una empresa responsable de IVA tiene que escoger el impuesto de cada producto.
- [x] **`costo_fijo` no se lee de la tabla** — *decidido 2026-12-26:* ningún rol de la API lo tiene
      en sus grants; el dueño lo lee con `costo_fijo_de()`. Consecuencia: un `select *` sobre
      `productos` falla, hay que nombrar las columnas.
- [ ] **Cambiar `control` con movimientos** — *pendiente 2026-12-26:* hoy `editar_producto` deja
      pasar un producto de `cantidad` a `serial`. La migración del inventario tiene que impedirlo
      cuando el producto ya tenga movimientos.
- [ ] **Login de vendedores sin correo** — *propuesta 2026-11-21:* usuario + PIN creados por el
      dueño, con un correo interno generado por la plataforma. ⚠️ Sin verificar que Supabase Auth
      lo permita bien (PIN corto vs. política de contraseñas). *Movido a la fase 2 (2026-11-21):* se
      resuelve con un spike antes de hacer la pantalla de login.
- [ ] **¿Una tienda no responsable de IVA está obligada a facturar electrónicamente?** Si no lo
      está, la fase de Factus deja de ser obligatoria para el mercado de la v1 y el aviso de la
      sección 15 cambia. Ojo: si está en el régimen simple, puede que sí tenga que facturar.
      Confirmar con el contador.
- [ ] **Retoma y compras a informales:** documento soporte.
- [ ] **Tarifa de celulares:** exclusión de IVA bajo cierto valor (22 UVT, según recuerdo).
      *Nota 2026-11-21:* no aplica a la v1, porque sus clientes no cobran IVA. Vuelve cuando haya
      empresas responsables de IVA.
- [ ] **Fiado** — *en espera desde 2026-11-21, fuera de la v1.* La venta quedaría `pendiente`, con
      abonos y saldo por cliente. Cuando se retome: `ventas.estado` admite `pendiente` y los abonos
      usan `venta_pagos` con la `caja_sesion_id` del día en que llegan, sin tocar el resto.
- [x] **Estados de suscripción** — *decidido 2026-11-21:* 14 días de prueba, 5 de mora, restringida
      hasta el día 30 y suspendida después. El estado se deriva de las fechas. Sección 2.
- [x] **Columnas de `suscripciones`** — *decidido 2026-11-21:* una fila por empresa con
      `es_prueba`, `periodo_inicio`, `periodo_fin` y `cancelada_en`; salen `estado` y
      `gracia_hasta`. Los plazos de gracia viven en el plan. Sección 2.
