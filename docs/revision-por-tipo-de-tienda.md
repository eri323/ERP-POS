---
tags: [proyecto, erp, pos, modelo-de-datos, revision]
creado: 2026-11-21
estado: para decidir
---

# Revisión del modelo v2 con otros tipos de tienda

> [!summary]
> Se tomó [[modelo-de-datos]] v2 y se pasó por seis tipos de tienda de mostrador distintos a una
> de celulares. La pregunta era qué le falta o qué le estorba a cada una. Salen **seis cambios de
> esquema** que conviene hacer antes de la primera migración, porque después son caros. También
> salen varios módulos que pueden esperar.
> Nada de esto está decidido. Lo que se decida pasa a la sección 17 del modelo, con fecha.

---

## 1. Las tiendas que se probaron

| Tienda | Qué la hace distinta |
|---|---|
| Celulares y electrónica | La base del modelo: seriales, retomas, garantías |
| Ferretería | Vende por metro o por kilo, compra en rollos o bultos, fía a contratistas, cotiza |
| Ropa y calzado | Talla y color, cambios de talla, devoluciones parciales |
| Droguería | Lotes, fecha de vencimiento, vende por blíster o por caja |
| Minimercado / tienda de barrio | Mucho volumen, balanza, impuestos que no son IVA, fiado |
| Papelería | Servicios sin inventario: fotocopias, impresiones, recargas |
| Repuestos de motos | Varias referencias por pieza, búsqueda por código del fabricante |

---

## 2. Cambios de esquema antes de la primera migración

Son caros de meter después porque tocan `venta_items`, el libro de inventario o `registrar_venta`.

> [!success] Decidido el 2026-11-21: la v1 va para tiendas no responsables de IVA
> El 2.1 se descarta. El 2.2 se resuelve así: el precio es el precio final y no se separa IVA.
> Ver la sección 17 de [[modelo-de-datos]].

> [!warning] Corrección del 2026-11-21: el 2.1 probablemente no aplica
> Hasta donde recuerdo (sin verificar), los impuestos saludables los cobra el productor o el
> importador, no la tienda. La tienda los paga dentro del costo de compra y no los cobra aparte.
> Si es así, la tienda solo maneja **IVA por línea**, y la bolsa plástica va como una línea más.
> Lo que sí cambia el modelo es el **régimen de la empresa** frente al IVA (ver 2.2). Confirmar con
> el contador antes de decidir.

### 2.1 Varios impuestos por línea, y algunos de valor fijo

**Quién lo sufre:** minimercado y tienda de barrio.

**El problema:** `venta_items` tiene un solo `impuesto_id`, y `impuestos` solo tiene `tarifa`, que
es un porcentaje. Una gaseosa azucarada lleva IVA y además el impuesto a bebidas ultraprocesadas
azucaradas. La bolsa plástica lleva el impuesto nacional al consumo, que es un valor fijo por
unidad. Ninguno de los dos cabe en el modelo.

**Propuesta:**
- `impuestos` gana `forma_calculo` (`porcentaje`, `valor_por_unidad`).
- `producto_impuestos (empresa_id, producto_id, impuesto_id)` en lugar de `productos.impuesto_id`.
- `venta_item_impuestos (empresa_id, venta_item_id, impuesto_id, base, tarifa, valor)`, copiado al
  vender. `venta_items` deja de tener las columnas de impuesto.
- Lo mismo en compras (`compra_item_impuestos`).

Factus pide los impuestos de cada línea como una lista, así que esta forma también le sirve a la
facturación.

> [!warning] No verificado
> Los nombres y tarifas exactos de los impuestos saludables y del impuesto a la bolsa hay que
> confirmarlos con el contador. Lo que sí importa para el esquema es que existen impuestos de valor
> fijo y que una línea puede tener más de uno.

### 2.2 ¿El precio incluye impuestos?

**Quién lo sufre:** todas.

**El problema:** el modelo no dice si `precios.precio` lleva el IVA incluido. En el mostrador
colombiano el precio que se ve en la góndola es el final. Si se guarda sin IVA, el total sale con
pesos sueltos ($11.899,99) y el cajero no puede cobrar el precio que ve.

**Propuesta:** `precios.precio` es el precio final, con impuestos. La base y el impuesto se sacan
hacia atrás al vender, y el redondeo cae en la base. Se registra como regla en la sección 0.

**Riesgo:** al sacar la base hacia atrás quedan diferencias de centavos frente a lo que calcule la
DIAN. Hay que fijar la regla de redondeo antes de la fase de Factus.

### 2.3 Productos que no llevan inventario

**Quién lo sufre:** papelería (fotocopias), celulares (servicio técnico, instalación), ferretería
(corte, domicilio).

**El problema:** sin stock no se vende (decisión de costeo), así que un servicio nunca se podría
vender.

**Propuesta:** `productos.controla_inventario boolean`. Si está en `false`, `registrar_venta` no
toca el libro ni `stock_actual`, y el costo se toma de un campo fijo o es cero.

### 2.4 Un solo campo para el tipo de control, no tres interruptores

**El problema:** `maneja_serial`, `tiene_variantes` y `se_vende_por_peso` son tres booleanos que
se pueden combinar de formas que no tienen sentido, como serial y por peso a la vez. Además, "por
peso" se queda corto: la ferretería vende cable por metro, no por kilo.

**Propuesta:**
- `productos.control` (`cantidad`, `serial`, `lote`): cómo se rastrea cada unidad.
- `productos.fraccionable boolean`: si admite 2,5 metros o 0,350 kg.
- `tiene_variantes` se queda, porque es independiente de los otros dos.

### 2.5 Dejar la puerta a lotes y vencimientos

**Quién lo sufre:** droguería y minimercado (perecederos).

**El problema:** el lote es una tercera forma de rastreo, entre "por cantidad" y "con serial". Si
`movimientos_inventario` nace sin `lote_id`, meterlo después obliga a migrar el libro, y el libro
no se edita.

**Propuesta:** ahora solo la puerta. Una tabla `lotes (empresa_id, variante_id, sede_id, codigo,
vence_en)` y `lote_id?` en `movimientos_inventario`, `compra_items`, `venta_items` y
`traslado_items`. Las pantallas y el módulo `lotes` quedan para después. El costo sigue siendo el
promedio por sede.

### 2.6 Devoluciones parciales y cambios

**Quién lo sufre:** todas, sobre todo ropa.

**El problema:** solo existe `anular_venta`, que revierte la venta completa. El caso diario es otro:
"me llevé tres, devuelvo una" o "cámbiame la talla". Anular y volver a vender rompe el consecutivo y
la caja del día, y en la fase de Factus es una nota crédito parcial.

**Propuesta:**
- `devoluciones (empresa_id, sede_id, venta_id, caja_sesion_id, motivo, forma_reintegro)`.
- `devolucion_items (empresa_id, devolucion_id, venta_item_id, cantidad, unidad_serial_id?)`.
- `forma_reintegro`: `efectivo` (genera un egreso de caja), `saldo_a_favor` o `cambio`. En un
  cambio, la devolución y la venta nueva se registran juntas.
- Una función `registrar_devolucion` que devuelve el inventario al costo de la venta original.

---

## 3. Lo que puede esperar, como módulo

El esquema actual no les cierra la puerta.

| Qué | Tiendas | Puerta que ya existe o que hay que dejar |
|---|---|---|
| **Fiado / crédito a clientes** | Barrio, ferretería | `ventas.estado` solo admite `pagada` y `anulada`. **Ver pregunta 1** |
| Apartados | Celulares, ropa | El estado `reservado` del serial vuelve con el módulo |
| Cotizaciones | Ferretería, repuestos | Tabla aparte. No toca ventas |
| Códigos de balanza (peso dentro del código de barras) | Minimercado | Una regla de lectura en el POS. No toca el esquema |
| Pantallas de variantes | Ropa y calzado | El esquema ya las soporta |
| Referencias del fabricante y compatibilidad | Repuestos | `codigos_barras` ya admite varios códigos por variante |

---

## 4. Lo que esto dice del mercado de la v1

Con las pantallas que entran en la v1 (cantidad y serial, sin variantes, sin lotes) y sin fiado:

| Tienda | ¿Puede usar la v1? |
|---|---|
| Celulares y electrónica | Sí |
| Repuestos | Sí |
| Papelería | Sí, con el cambio 2.3 |
| Ferretería | A medias: necesita el 2.4 (fraccionable) y casi seguro el fiado |
| Minimercado | No: necesita el 2.1, balanza y fiado |
| Ropa y calzado | No: necesita las pantallas de variantes y el 2.6 |
| Droguería | No: necesita lotes y vencimientos |

El supuesto que hay que probar: **¿a qué tienda le vas a vender primero?** Si la respuesta es
"celulares", la v1 está bien enfocada y el resto son puertas. Si es "cualquier tienda de
mostrador", al alcance actual le faltan el fiado y las variantes.
