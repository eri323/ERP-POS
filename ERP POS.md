---
tags: [proyecto, erp, pos, saas, hub]
creado: 2026-11-21
estado: idea
---

# ERP POS (producto propio)

> [!summary] En una línea
> Un **ERP con POS integrado para tiendas de mostrador**, como producto propio para venderle a
> varios negocios. Una sola nube para muchas tiendas (multitenant), separadas por `empresa_id` +
> RLS, con las reglas de plata e inventario en funciones de Postgres. **Tecnomora** sería el
> primer cliente real.

| | |
|---|---|
| Estado | 💡 Idea conversada el 2026-11-21 · sin repo, sin código |
| Stack propuesto | Next.js + Supabase (Postgres) + TypeScript |
| Primer cliente | [[TECNOMORA ERP]] (3 sedes de iPhone en San Gil) |
| Siguiente paso | Revisar el modelo de datos de esta nota → escribir el diseño formal |

---

## 1. De dónde sale la idea

- Un compañero de la universidad tiene un negocio familiar de celulares (**Tecnomora**). Intentó
  hacer su ERP con IA y no le funcionó. Me pidió ayuda y me va a pagar. Ver [[TECNOMORA ERP]].
- A partir de eso quiero **un producto propio**, para venderlo o para entender cómo funciona un
  ERP de verdad. Tecnomora sirve para validar qué necesita una tienda real.
- La propiedad del código con el compañero **todavía no está acordada**. Se habla cuando me reúna
  con él (pendiente en el hub de Tecnomora).

---

## 2. Cómo fue la conversación

Cada pregunta que hice, en orden, con el análisis que salió.

| # | Mi pregunta | Análisis / respuesta |
|---|---|---|
| 1 | ¿Cómo empiezo un ERP? ¿Qué tablas? | Primero el modelo de datos. Más que la lista de tablas importan **6 reglas que no se cambian después** (sección 4). |
| 2 | ¿Cómo se carga lo que entra a la tienda si la factura es a mano? | Depende del origen: Excel una sola vez para el arranque, **XML de la DIAN** si el proveedor factura electrónicamente (casi automático), digitación + **escáner de código de barras** si es a mano. En celulares el IMEI viene en código de barras en la caja. Comprarle a alguien que no factura suele exigir **documento soporte electrónico** (confirmar con el contador). |
| 3 | Tienda de barrio con facturas a mano: ¿cómo es lo tradicional? ¿Y si un LLM lee las fotos? | Lo tradicional es digitar renglón por renglón, y muchas tiendas ni lo hacen. Para un LLM lo difícil no es leer: es **emparejar con el catálogo** ("arroz x12" → "Arroz Diana 500 g"), **convertir unidades** (paca → unidades), la letra mala y los productos nuevos. Flujo sano: *la IA propone, el dueño confirma*, y aprende de cada proveedor. |
| 4 | ¿Eso ya existe? | Sí, para facturas impresas o PDF: **Odoo** lo trae (OCR + IA, pagado por crédito), **Alegra** registra compras desde foto o PDF por WhatsApp (según prensa), **Siigo** permite foto del soporte. No encontré nada confirmado para **letra a mano de tienda de barrio**. La idea sola no diferencia; la ejecución en un nicho sí. → **Descartado por ahora.** |
| 5 | Mejor un ERP + POS general para cualquier venta | "General" exige soportar 4 formas de producto: **cantidad, variantes, serial, peso**. Propuesta: las tablas soportan las 4 desde el día uno y las pantallas de la v1 van para **cantidad + serial**. |
| 6 | ¿Eso no se vuelve confuso según el nicho? | Se resuelve en **dos niveles**: (1) el tipo de negocio prende o apaga módulos; (2) cada producto tiene interruptores (`maneja_serial`, `tiene_variantes`, `se_vende_por_peso`). Mismas tablas por dentro, cada nicho ve lo suyo. |
| 7 | ¿Y una distribuidora que vende de todo por cajas? | Es otra forma de vender: pedido → despacho → factura → cobro, **listas de precios**, **crédito/cartera**, vendedores en ruta, bodegas. Prácticamente otro producto. → **Primero mostrador.** |
| 8 | ¿No debería ser una base de datos por cliente? | Tres formas: base compartida, esquema por cliente, base por cliente. Una base por cliente multiplica costo y trabajo: N migraciones, alta manual de cada cliente, métricas imposibles. → **Base compartida + RLS.** Si un cliente grande la exige, se le saca aparte como plan premium. |
| 9 | ¿Eso no se define cuando tenga más clientes? | No. `empresa_id` + RLS cuestan casi nada en la primera migración y muchísimo después. Es el error de Tecnomora con las sedes, que terminó en un solo JSON. |
| 10 | ¿Es seguro? ¿No se cruzan datos? | Es lo estándar (Alegra, Shopify). Los cruces pasan por **errores de configuración**, no por compartir la base. Lista de huecos y cómo se cierra cada uno en la sección 5. |
| 11 | ¿Y si la empresa tiene sedes? | Segundo nivel con el mismo mecanismo: la RLS mira **empresa** y luego **sede según el rol**. Cada sede puede tener **NIT propio** o heredar el de la empresa. |
| 12 | ¿Lo de distribuidora se puede agregar después según el cliente? | Sí, como **módulo general** que cualquier empresa prende, dejando desde ya unas "puertas" baratas en el modelo. **No** hacer versiones del código a la medida de cada cliente. |

---

## 3. Decisiones tomadas

| Tema | Decisión | Por qué |
|---|---|---|
| Producto | ERP + POS para **tiendas de mostrador** | Se valida rápido con Tecnomora y es más fácil de vender |
| Tipos de producto | Tablas para cantidad, variantes, serial y peso; **pantallas v1: cantidad + serial** | Meterlo al esquema después es caro; querer servirle a todos en la v1 no le sirve a nadie |
| Configuración | **Dos niveles**: módulos por tipo de negocio + interruptores por producto | Que cada nicho vea solo lo suyo |
| Clientes (tenancy) | **Una base compartida**, `empresa_id` en toda tabla, RLS siempre activa | Seguro si se hace con disciplina, y sostenible de operar |
| Dónde viven las reglas | Lo que mueve plata o inventario → **funciones de Postgres** (todo o nada). Cálculos puros → TypeScript con tests | Que ni un error de pantalla permita vender dos veces un IMEI o mezclar tiendas |
| Sedes | Segundo nivel dentro de la empresa, con roles por sede | Tecnomora opera así: 3 sedes, 3 NIT |
| Distribuidora | **Después**, como módulo. Ahora solo se dejan las "puertas" | Construir los dos a la vez es no terminar ninguno |
| Personalización | Módulos generales, nunca forks por cliente | Con 3 clientes serían 3 sistemas que mantener |
| IA para facturas | Fuera por ahora | Ya existe para impresas; se retoma como diferenciador después |
| Descartado | Montarlo sobre Odoo o ERPNext | Se quiere un producto propio |

### Alcance de la primera versión

- **Entra:** empresas, sedes, usuarios y roles · catálogo (cantidad + serial) · compras · inventario
  por movimientos · traslados entre sedes · POS con varios pagos y retomas · caja (apertura, cierre,
  arqueo) · clientes · garantías · auditoría · reportes básicos.
- **No entra:** pantallas de variantes y de peso · distribuidora (pedidos, despachos, cartera,
  rutas, listas de precios) · lectura de facturas con IA · facturación electrónica propia (se
  integra **Alegra o Siigo** por API).

---

## 4. Reglas de diseño desde el día uno

1. **Cada fila sabe de qué empresa y de qué sede es** (`empresa_id`, `sede_id`).
2. **Nada se borra, se anula**, con motivo y usuario.
3. **Inventario y caja son libros de movimientos.** El saldo sale de sumar entradas y salidas; los
   movimientos no se editan.
4. **El producto con serial es una unidad con estados:**
   `comprado → en_stock → reservado → vendido → en_garantia → devuelto`.
5. **La plata en `numeric`**, nunca `float`.
6. **Los permisos los decide la base de datos** (RLS), no el navegador.

---

## 5. Seguridad multitenant: huecos y cómo se cierran

| Hueco | Qué pasa | Cómo se cierra |
|---|---|---|
| Tabla sin RLS | Queda abierta a cualquier usuario con sesión (en 2025 hubo casos públicos en apps hechas con generadores de IA) | Test automático que falla si alguna tabla no tiene RLS + avisos de seguridad de Supabase |
| La empresa sale del navegador | La app manda `empresa_id=5`, alguien lo cambia a 6 | La empresa se saca de `auth.uid()` → `membresias`, **nunca** del request |
| Funciones `SECURITY DEFINER` | Se saltan la RLS | Cada una valida la empresa y la sede del usuario; test por función |
| Vistas | Pueden saltarse la RLS de las tablas que leen | `security_invoker = true` |
| Llave de servicio en el frontend | Lo puede todo | Solo en el servidor |
| Archivos (fotos, facturas) | Se ven los de otra tienda | Rutas `empresa_id/...` + políticas de Storage |

**Prueba obligatoria:** dos empresas (A y B). Un usuario de A intenta leer, editar y vender cosas de
B, y todo falla. Además, un vendedor de la sede A1 no puede vender ni abrir caja en la A2. Corre en
cada cambio.

> [!note] Base compartida vs. base por cliente
> Una base por cliente no evita los errores, solo achica el daño, y cuesta mucho más operar.
> Como todo lleva `empresa_id`, un cliente grande se puede mover a su propia base más adelante.

---

## 6. Modelo de datos

> [!warning] Borrador para revisar
> Es la primera versión, armada con lo conversado. Los detalles marcados como *propuesta* los
> completé yo y están abiertos a cambio. Todas las tablas (menos `empresas` y `perfiles`) llevan
> `empresa_id`, `creado_en` y `creado_por` aunque el diagrama no lo repita.

### 6.1 Vista general

```mermaid
erDiagram
    EMPRESAS ||--o{ SEDES : tiene
    EMPRESAS ||--o{ MEMBRESIAS : tiene
    PERFILES ||--o{ MEMBRESIAS : "pertenece a"
    MEMBRESIAS ||--o{ MEMBRESIA_SEDES : "asignado a"
    SEDES ||--o{ MEMBRESIA_SEDES : ""
    EMPRESAS ||--o{ EMPRESA_MODULOS : prende

    EMPRESAS ||--o{ PRODUCTOS : vende
    PRODUCTOS ||--|{ VARIANTES : "tiene (mín. 1)"
    VARIANTES ||--o{ PRESENTACIONES : "se empaca en"
    VARIANTES ||--o{ PRECIOS : cuesta
    VARIANTES ||--o{ UNIDADES_SERIAL : "si maneja serial"
    SEDES ||--o{ UNIDADES_SERIAL : "está en"

    VARIANTES ||--o{ MOVIMIENTOS_INVENTARIO : mueve
    SEDES ||--o{ MOVIMIENTOS_INVENTARIO : ""

    PROVEEDORES ||--o{ COMPRAS : factura
    COMPRAS ||--|{ COMPRA_ITEMS : contiene

    CLIENTES ||--o{ VENTAS : compra
    SEDES ||--o{ VENTAS : registra
    VENTAS ||--|{ VENTA_ITEMS : contiene
    VENTAS ||--|{ VENTA_PAGOS : "se paga con"
    VENTAS ||--o{ RETOMAS : recibe
    VENTA_ITEMS ||--o| GARANTIAS : genera

    SEDES ||--o{ CAJAS : tiene
    CAJAS ||--o{ CAJA_SESIONES : "se abre en"
    CAJA_SESIONES ||--o{ MOVIMIENTOS_CAJA : registra
    CAJA_SESIONES ||--o{ VENTAS : ""

    SEDES ||--o{ TRASLADOS : "origen/destino"
    TRASLADOS ||--|{ TRASLADO_ITEMS : contiene
```

### 6.2 Quién: empresas, sedes, usuarios

| Tabla | Columnas clave | Notas |
|---|---|---|
| `empresas` | `id`, `nombre`, `tipo_negocio`, `razon_social`, `nit`, `plan`, `activa` | El tenant. `tipo_negocio` decide qué módulos se prenden por defecto (nivel 1) |
| `empresa_modulos` | `empresa_id`, `modulo` (`pos`, `seriales`, `variantes`, `peso`, `traslados`, `distribucion`…), `activo` | Nivel 1 de la configuración |
| `sedes` | `id`, `empresa_id`, `nombre`, `tipo` (`tienda` \| `bodega`), `razon_social?`, `nit?`, `resolucion_facturacion?`, `prefijo_factura?`, `activa` | Datos fiscales opcionales: si están vacíos se usan los de la empresa (caso Tecnomora: 3 NIT). `tipo = bodega` es una puerta para distribución |
| `perfiles` | `id` (= `auth.users.id`), `nombre`, `telefono` | Datos de la persona, sin empresa |
| `membresias` | `id`, `empresa_id`, `usuario_id`, `rol` (`dueno`, `admin_sede`, `vendedor`, `consulta`), `activa` | De aquí sale la empresa en la RLS. Un usuario puede estar en varias empresas |
| `membresia_sedes` | `membresia_id`, `sede_id` | Sedes donde opera. El dueño las ve todas sin necesidad de fila |

### 6.3 Qué se vende: catálogo

| Tabla | Columnas clave | Notas |
|---|---|---|
| `categorias` | `id`, `empresa_id`, `nombre`, `padre_id?` | |
| `productos` | `id`, `empresa_id`, `categoria_id`, `nombre`, `marca`, `maneja_serial`, `tiene_variantes`, `se_vende_por_peso`, `unidad_base` (`und`, `kg`, `m`…), `impuesto_pct`, `meses_garantia`, `activo` | Los interruptores son el **nivel 2** |
| `variantes` | `id`, `empresa_id`, `producto_id`, `sku`, `codigo_barras`, `atributos` (jsonb: `{"capacidad":"128 GB","color":"Negro"}`), `activa` | *Propuesta:* **todo producto tiene al menos una variante.** Sin variantes reales se crea una "por defecto". Así stock, precio y venta siempre apuntan a `variante_id` y no hay dos caminos en el código |
| `presentaciones` | `id`, `empresa_id`, `variante_id`, `nombre` ("Caja x12"), `factor` (12), `codigo_barras` | Unidades de empaque. Se compra en caja y se vende suelto (o al revés) |
| `precios` | `id`, `empresa_id`, `variante_id`, `sede_id?`, `lista_id?`, `precio`, `vigente_desde` | En tabla aparte del producto: hoy precio base (y por sede si aplica), mañana **listas de precios** sin tocar el catálogo |
| `unidades_serial` | `id`, `empresa_id`, `variante_id`, `sede_id`, `serial` (IMEI), `estado`, `condicion` (`nuevo`, `usado`, `reacondicionado`), `costo`, `compra_item_id?`, `retoma_id?` | Una fila por equipo. `serial` único por empresa |

### 6.4 Movimientos: inventario y traslados

| Tabla | Columnas clave | Notas |
|---|---|---|
| `movimientos_inventario` | `id`, `empresa_id`, `sede_id`, `variante_id`, `unidad_serial_id?`, `tipo` (`compra`, `venta`, `anulacion_venta`, `traslado_salida`, `traslado_entrada`, `ajuste`, `retoma`), `cantidad` (numeric, + entra / − sale), `costo_unitario`, `documento_tipo`, `documento_id` | **El libro.** Solo se inserta, nunca se edita ni se borra. `cantidad` en `numeric` sirve para peso (1,35 kg) |
| `stock_actual` | `empresa_id`, `sede_id`, `variante_id`, `cantidad` | *Propuesta:* tabla que actualiza un trigger con cada movimiento, para que el POS consulte rápido. Siempre se puede reconstruir sumando el libro |
| `traslados` | `id`, `empresa_id`, `sede_origen_id`, `sede_destino_id`, `estado` (`enviado`, `recibido`, `anulado`), `enviado_por`, `recibido_por` | Mientras está `enviado`, la mercancía está "en tránsito": no está en ninguna de las dos sedes |
| `traslado_items` | `id`, `traslado_id`, `variante_id`, `unidad_serial_id?`, `cantidad` | |

### 6.5 Compras

| Tabla | Columnas clave | Notas |
|---|---|---|
| `proveedores` | `id`, `empresa_id`, `nombre`, `tipo_documento`, `documento`, `tipo` (`formal`, `informal`), `telefono` | `informal` → probablemente requiere documento soporte DIAN |
| `compras` | `id`, `empresa_id`, `sede_id`, `proveedor_id`, `numero_factura_proveedor`, `fecha`, `subtotal`, `impuestos`, `total`, `estado` (`registrada`, `anulada`), `adjunto_path`, `origen` (`manual`, `xml_dian`, `importacion`) | `adjunto_path`: foto o PDF de la factura en Storage. `origen` deja la puerta a XML y, más adelante, a IA |
| `compra_items` | `id`, `compra_id`, `variante_id`, `presentacion_id?`, `cantidad`, `costo_unitario` | Si maneja serial, cada IMEI escaneado crea su fila en `unidades_serial` |

### 6.6 Ventas (POS)

| Tabla | Columnas clave | Notas |
|---|---|---|
| `clientes` | `id`, `empresa_id`, `tipo_documento`, `documento`, `nombre`, `telefono`, `email` | Compartidos entre sedes |
| `ventas` | `id`, `empresa_id`, `sede_id`, `caja_sesion_id`, `cliente_id?`, `vendedor_id`, `numero`, `origen` (`mostrador`; mañana `pedido`), `estado` (`pagada`, `pendiente`, `anulada`), `subtotal`, `descuento`, `impuestos`, `total`, `anulada_por?`, `motivo_anulacion?`, `factura_electronica_id?` | `origen` y `estado` son puertas para distribución y crédito. `numero` consecutivo por sede |
| `venta_items` | `id`, `venta_id`, `variante_id`, `unidad_serial_id?`, `presentacion_id?`, `cantidad`, `precio_unitario`, `descuento`, `costo_unitario` | Guarda el **costo al momento de vender** → utilidad real y comisiones |
| `venta_pagos` | `id`, `venta_id`, `caja_sesion_id`, `medio` (`efectivo`, `tarjeta`, `transferencia`, `nequi`, `daviplata`, `retoma`), `valor`, `referencia` | Varios pagos por venta. Una venta a crédito = pagos que llegan después (puerta a cartera). La tarjeta se cobra en el datáfono (Bold u otro) y aquí se marca el medio |
| `retomas` | `id`, `venta_id`, `unidad_serial_id`, `valor_reconocido`, `condicion`, `notas` | El equipo recibido entra al inventario como unidad nueva |

### 6.7 Caja

| Tabla | Columnas clave | Notas |
|---|---|---|
| `cajas` | `id`, `empresa_id`, `sede_id`, `nombre` | Una sede puede tener varias |
| `caja_sesiones` | `id`, `caja_id`, `abierta_por`, `abierta_en`, `base_inicial`, `cerrada_por?`, `cerrada_en?`, `conteo_final?`, `diferencia?` | Apertura → turno → cierre con arqueo |
| `movimientos_caja` | `id`, `empresa_id`, `sede_id`, `caja_sesion_id`, `tipo` (`venta`, `ingreso`, `egreso`, `retiro`, `pago_compra`), `medio`, `valor`, `documento_tipo`, `documento_id`, `motivo` | Libro, igual que el inventario: no se edita |

### 6.8 Postventa y rastro

| Tabla | Columnas clave | Notas |
|---|---|---|
| `garantias` | `id`, `empresa_id`, `sede_id`, `venta_item_id`, `unidad_serial_id?`, `vence_en`, `estado` (`vigente`, `en_proceso`, `resuelta`, `vencida`), `notas` | Se crea sola al vender si el producto tiene `meses_garantia`. Ley 1480 |
| `auditoria` | `id`, `empresa_id`, `tabla`, `registro_id`, `accion`, `antes` (jsonb), `despues` (jsonb), `usuario_id`, `creado_en` | La llena un trigger, no la app |

### 6.9 Funciones transaccionales (todo o nada)

| Función | Qué hace en una sola transacción |
|---|---|
| `registrar_compra` | Compra + ítems + unidades serial + movimientos de inventario (+ movimiento de caja si se paga de contado) |
| `registrar_venta` | Valida stock y que cada IMEI esté `en_stock` en esa sede → venta + ítems + pagos + retomas → movimientos de inventario y caja → garantías |
| `anular_venta` | Marca `anulada` con motivo, revierte inventario y caja con movimientos de signo contrario |
| `enviar_traslado` / `recibir_traslado` | Saca de la sede origen → "en tránsito" → entra en destino |
| `abrir_caja` / `cerrar_caja` | Sesión de caja, arqueo y diferencia |
| `ajustar_inventario` | Ajuste por conteo, con motivo y rol autorizado |

### 6.10 Puertas para la distribuidora (ya en el modelo, sin pantallas)

`presentaciones` (vender por caja) · `sedes.tipo = bodega` · `ventas.origen` y `ventas.estado` ·
`precios.lista_id` · `venta_pagos` separados de la venta (crédito). Cuando llegue el módulo se
suman `pedidos`, `despachos`, `listas_precios`, `cartera` y `rutas`, sin rehacer lo anterior.

---

## 7. Preguntas abiertas

- [ ] **Nombre del producto.**
- [ ] **POS sin internet:** ¿tiene que poder vender si se cae la conexión? Cambia bastante la
      arquitectura. *(No lo hablamos; lo agrego yo.)*
- [ ] **Facturación electrónica:** ¿Alegra o Siigo? Comparar API y precio por documento.
- [ ] **Comisiones de vendedores:** en Tecnomora son % de la utilidad. ¿Entran en la v1 general?
- [ ] **Modelo de cobro:** precio mensual por empresa, por sede o por usuario.
- [ ] Confirmar con un contador lo del **documento soporte** en compras a informales y retomas.

## 8. Siguientes pasos

1. Revisar este modelo de datos.
2. Reunión con el compañero de Tecnomora: propiedad del código, precio y preguntas pendientes.
3. Escribir el diseño formal y el plan de implementación.
4. Crear el repo con la primera migración (`empresas`, `sedes`, `membresias` + RLS + test de
   aislamiento) antes que cualquier pantalla.

---

## Fuentes consultadas

- [Odoo — Document digitization](https://www.odoo.com/documentation/17.0/applications/finance/accounting/vendor_bills/invoice_digitization.html)
- [Odoo Apps — AI Invoice Digitization](https://apps.odoo.com/apps/modules/16.0/dx_purchase_digitization)
- [Valora Analitik — Alegra integra IA](https://www.valoraanalitik.com/entrevista-alegra-inteligencia-artificial/)
- [Siigo — Compras y gastos](https://www.siigo.com/compras-y-gastos-siigo/)
- [Bold POS](https://bold.co/academia/resena-de-productos/bold-pos-vende-controla-y-factura-desde-cualquier-dispositivo)

## Relacionado

- [[Proyectos]]
- [[TECNOMORA ERP]] — primer cliente y de donde salieron las lecciones
- [[MotoRed]] — Next.js + Supabase multi-tenant
- [[Inventario Ok-producciones]] — otro inventario con Postgres
