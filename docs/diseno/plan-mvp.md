---
tags: [proyecto, erp, pos, diseño]
creado: 2026-11-21
estado: borrador para revisar
---

# Plan de diseño del MVP (fase 2)

> [!summary]
> Tokens, navegación, estados por pantalla y lo que el diseño le pide a la base. Los wireframes
> están en [[wireframes-mvp]]. El contexto (usuarios, principios) en [[PRODUCT]].
> Lo marcado **⚠️ decidir** necesita una respuesta antes de construir.

---

## 1. La escena que decide el tema

Un vendedor de pie detrás de un mostrador de vidrio, bajo luz fluorescente fuerte y vitrinas
iluminadas, mira un portátil de 14" a 60 cm mientras el cliente, al frente, a veces voltea a ver
el total.

Eso fuerza **tema claro**, alto contraste y cifras grandes. Un tema oscuro refleja más y se ve
peor con mucha luz. No hay modo oscuro en el MVP.

## 2. Tokens

### Color: estrategia "contenida"

Neutros con un tinte frío muy leve, más un solo acento. El acento es **violeta tinta** y se usa
solo en la acción principal (Cobrar, Abrir caja, Registrar compra), la selección y el foco.

Por qué violeta y no azul o verde: verde, rojo y ámbar ya están ocupados con significado (éxito,
error, aviso). Si el botón principal fuera verde, "Cobrar" se confundiría con "cobrado". Y azul es
el reflejo de todo software de plata. El acento es un token: cuando el producto tenga marca, se
cambia en un solo lugar.

| Token | OKLCH | Hex aprox. | Para qué |
|---|---|---|---|
| `fondo` | `oklch(0.985 0.003 285)` | `#fafafc` | Superficie de trabajo |
| `panel` | `oklch(0.958 0.006 285)` | `#f0f1f5` | Barra superior, panel de cobro, encabezados de tabla |
| `borde` | `oklch(0.885 0.008 285)` | `#d8d8de` | Separadores. Decorativo, no delimita controles |
| `borde-control` | `oklch(0.62 0.01 285)` | `#85858c` | Borde de campos y botones secundarios (3,5:1) |
| `texto` | `oklch(0.23 0.012 285)` | `#1c1c22` | Texto y cifras (16,2:1) |
| `texto-2` | `oklch(0.47 0.012 285)` | `#5a5a61` | Etiquetas y ayudas (6,5:1) |
| `acento` | `oklch(0.46 0.16 292)` | `#5d3fa8` | Acción principal, foco, selección (7,3:1 con texto claro) |
| `acento-suave` | `oklch(0.95 0.025 292)` | `#eeecfe` | Fila seleccionada, línea recién agregada |
| `exito` / `exito-suave` | `oklch(0.50 0.11 152)` / `oklch(0.95 0.03 152)` | `#267543` / `#e0f5e5` | Venta cobrada, caja cuadrada |
| `peligro` / `peligro-suave` | `oklch(0.52 0.18 27)` / `oklch(0.95 0.025 27)` | `#ba2b28` / `#ffe9e6` | Errores que bloquean, faltante, anular |
| `aviso` / `aviso-suave` | `oklch(0.52 0.11 70)` / `oklch(0.95 0.05 85)` | `#915c08` / `#feedc9` | Sin conexión, mora, sobrante, poco stock |

Los contrastes los calculé a partir de los valores OKLCH. Los hex son aproximados: el token de
verdad es el OKLCH.

### Tipografía

- **Una sola familia: la del sistema** (`"Segoe UI", system-ui, sans-serif`). Las tiendas usan
  Windows y Segoe UI está muy bien hecha para pantalla. No pesa nada en 4G y se ve nativa.
  Alternativa: una fuente propia (IBM Plex Sans, por ejemplo) se ve igual en Windows y en tablet, a
  cambio de una descarga la primera vez. No vale la pena hasta que el producto tenga marca.
- **Cifras tabulares** (`font-variant-numeric: tabular-nums`) en todo valor de plata y cantidad,
  para que las columnas se alineen.
- **Monoespaciada del sistema** (`Consolas, ui-monospace`) solo para IMEI, SKU y códigos. El IMEI
  se muestra agrupado `35 209900 176148 1` (2-6-6-1), que es como viene en la caja del equipo.
- Escala fija en rem, razón aprox. 1,2: `12 · 14 · 16 · 19 · 23 · 28 · 40 · 56` px. 16 es el
  cuerpo, 40 el total del carrito y 56 el total en el paso de cobro y las vueltas.
- Pesos: 400 texto, 500 etiquetas, 600 títulos y botones, 700 solo para totales.

### Plata

- Pesos colombianos sin decimales: `$ 1.250.000`. Formato `es-CO`.
- Un campo de plata acepta `85000` o `85.000` y muestra los puntos mientras se escribe.
- Lo negativo se escribe con palabra: "Faltan $ 12.000", "Sobran $ 3.000". No se usan paréntesis
  contables.

### Espacio, forma y movimiento

- Escala de espacio en base 4: `4 · 8 · 12 · 16 · 24 · 32 · 48`. Las filas del carrito van
  apretadas (12) y los bloques del panel de cobro holgados (24 a 32).
- Radios: 6 px en controles, 10 px en paneles. Sin sombras, salvo en las listas desplegables.
- Altura de controles: 40 px en escritorio y 44 px en tablet. El botón Cobrar mide 56 px.
- Foco: anillo de 2 px en `acento` con 2 px de separación, en todo lo que recibe foco.
- Movimiento: 150 a 200 ms con curva ease-out-quart. Solo dos usos: la línea recién agregada se
  ilumina con `acento-suave` y se apaga en 600 ms, y el panel de cobro cambia de paso. Con
  `prefers-reduced-motion` no hay transición y la línea nueva queda marcada sin animación.

## 3. Navegación y roles

Barra superior horizontal, sin barra lateral: son pocas secciones y un portátil de 1366×768 no
tiene ancho de sobra.

```
[Logo/nombre tienda]  Vender  Caja  Productos  Compras        Caja 1 abierta · Laura ▾
```

| Pantalla | Dueño | Admin sede | Vendedor | Consulta |
|---|---|---|---|---|
| Vender (POS) | Sí | Sí | Sí (entra directo aquí) | No |
| Caja (abrir, cerrar, ventas del turno) | Sí, y ve las diferencias de todos | Su sede | La suya | No |
| Productos | Crea y edita | Ve | Ve precio y existencias | Ve |
| Compras | Registra | Registra | No | Ve |

Lo que un rol no puede usar no aparece en la barra. No se muestra deshabilitado.

## 4. Estados globales

Valen en todas las pantallas. Se muestran en una franja bajo la barra superior que no se puede
cerrar mientras dure la condición. Nada de toasts para esto.

### Sin conexión

- Se detecta por una petición que falla y por un latido cada 15 s, no solo con `navigator.onLine`,
  que miente.
- Franja `aviso`: **"Sin conexión. Revisa el módem. El carrito se guarda mientras vuelve."** Cuando
  vuelve dice "Conexión de vuelta" y se va a los 3 s.
- POS: el buscador sigue recibiendo escaneos. Cada código queda como línea pendiente (se ve el
  código, sin nombre ni precio) y se resuelve sola cuando vuelve la conexión. **Cobrar queda
  deshabilitado**, con el motivo escrito al lado del botón.
- El carrito y la compra en borrador se guardan en el navegador (`localStorage`), con la clave del
  usuario, y se borran al cerrar sesión. Es un borrador, no una regla: los precios se vuelven a
  pedir a la base al reconectar.

### Venta enviada sin respuesta (el estado más delicado)

Si la conexión se cae después de mandar `registrar_venta`, la pantalla no sabe si la venta quedó.

- Panel de cobro: **"Se cortó la conexión mientras se guardaba la venta. No la vuelvas a cobrar:
  estamos revisando si quedó registrada."**
- Reintenta sola con el mismo identificador de venta (ver 7.1). Si quedó, muestra la confirmación
  normal. Si no quedó, vuelve al paso de cobro con los mismos pagos.
- Mientras tanto no se puede empezar otra venta.

### Suscripción

| Estado | Dueño | Admin sede, vendedor, consulta |
|---|---|---|
| `en_mora` | Franja `aviso`: "Tu mensualidad venció el 3 de diciembre. Tienes hasta el 8 para pagar sin que se bloqueen las ventas." + contacto | Nada. ⚠️ decidir: el documento dice "aviso en pantalla" pero no a quién. Propongo no ponerle la deuda de la tienda en la cara al vendedor ni, de rebote, al cliente que mira la pantalla |
| `restringida` | Franja `peligro`: "Las ventas están detenidas porque la mensualidad sigue sin pago. Puedes consultar, exportar y cerrar la caja abierta." + contacto | POS en estado bloqueado: "La tienda no puede vender en este momento. Avísale al dueño." Si tiene caja abierta, el único botón es **Cerrar caja** |
| `suspendida` | Solo la pantalla de exportar datos, con el motivo | Al entrar: "Esta tienda no está activa. Habla con el dueño." |

Lo hace cumplir `empresa_puede_operar()` en la base. La pantalla solo lo anticipa para no dejar al
vendedor escanear diez productos y fallar al cobrar.

### Sesión vencida

Si un llamado responde "sin sesión", se pide la contraseña en la misma pantalla, sin perder el
carrito ni la compra en curso. Es el único caso donde se justifica un diálogo encima: lo que hay
debajo no se puede perder.

## 5. Errores que vienen de la base

La pantalla traduce códigos estables (ver 7.4), nunca muestra el texto de Postgres. Cada error
aparece **donde ocurrió** (en la línea del carrito, en el campo o en el panel de cobro), no en un
toast que se va.

| Código | Dónde | Texto |
|---|---|---|
| `sin_stock` | Línea | "Solo quedan 2 en esta sede." Cantidad se ajusta a 2 si el vendedor lo acepta |
| `serial_no_disponible` | Línea | "Este IMEI ya se vendió (venta 000231)." o "Este IMEI está en otra sede." |
| `serial_repetido_en_venta` | Buscador | "Ese IMEI ya está en esta venta." |
| `sin_precio` | Línea | "Este producto no tiene precio de venta. Pídele al dueño que lo ponga." (al dueño: enlace "Poner precio") |
| `precio_cambio` | Panel de cobro | "El precio de Vidrio templado cambió mientras vendías: ahora es $ 18.000. Revisa el total y cobra otra vez." |
| `caja_cerrada` | POS completo | Pasa a "Abrir caja" (sección 6.3) |
| `sede_no_permitida` | POS completo | "No tienes permiso para vender en esta sede. Pídele al dueño que te la asigne." |
| `rol_no_permitido` | En la acción | "Tu usuario no puede hacer esto. Lo puede hacer el dueño o el admin de la sede." |
| `empresa_restringida` | Ver 4 | Ver 4 |
| `pagos_incompletos` | Panel de cobro | "Faltan $ 12.000 por cobrar." |
| `codigo_duplicado` | Campo | "Ese código ya es de Cargador 20W. Un código solo puede ser de un producto." |
| `imei_duplicado` | Lista de IMEI | "Este IMEI ya está en el inventario (entró en la compra del 2 de dic.)." |
| `rol_no_valido` | Campo de rol | "Ese rol no se puede asignar. Elige admin de sede, vendedor o consulta." |
| `usuario_no_existe` | Campo del usuario | "No encontramos a ese usuario. Revisa que ya tenga cuenta." |
| `usuario_ya_tiene_empresa` | Campo del usuario | "Esta persona ya pertenece a una empresa y no se puede agregar a otra." |
| `sede_no_valida` | Campo de sedes | "Una de las sedes elegidas no existe o no es de tu empresa. Revisa la lista." |
| `membresia_no_valida` | En la acción | "No encontramos a esa persona en tu empresa. Actualiza la lista e intenta de nuevo." |
| `no_puede_cambiarse_a_si_mismo` | En la acción | "No puedes cambiar tu propio rol ni tus sedes. Pídeselo a otro administrador." |
| `datos_incompletos` | Formulario | "Faltan datos. Completa los campos marcados." |
| `plan_no_existe` | Alta de empresa (plataforma) | "El plan elegido no existe o ya no está activo." |
| `accion_no_valida` | En la acción | "No pudimos hacer esto. Recarga la pantalla e intenta de nuevo." |
| `sku_duplicado` | Campo | "Ese SKU ya lo tiene otro producto." |
| `nombre_duplicado` | Campo | "Ya existe uno con ese nombre." |
| `codigo_no_existe` | Campo | "Ese código no está en uso." |
| `precio_no_valido` | Campo de precio | "Escribe un precio mayor que cero." |
| `cantidad_no_valida` | Campo de cantidad | "Revisa la cantidad." |
| `costo_no_valido` | Campo de costo | "Solo los servicios sin inventario llevan costo fijo, y no puede ser negativo." |
| `control_no_valido` | "¿Cómo se controla?" | "Esa combinación no se puede. Solo lo que va por cantidad admite decimales o va sin inventario." |
| `impuesto_no_valido` | Campo de impuesto | "Escoge el impuesto de este producto." |
| `ultima_variante` | En la acción | "Es la única variante activa. Para dejar de vender el producto, desactívalo." |
| `categoria_no_valida`, `marca_no_valida`, `producto_no_valido`, `variante_no_valida`, `presentacion_no_valida`, `cliente_no_valido` | En la acción | "No lo encontramos en tu empresa. Actualiza la lista e intenta de nuevo." |
| Cualquier otro | Donde ocurrió | "No se pudo guardar. Intenta de nuevo; si se repite, escríbenos con este código: 7F3A." El código sirve para buscarlo en los registros |

## 6. Pantallas y sus estados

### 6.1 Login

- Correo y contraseña, "Entrar". Sin registro público: al usuario lo crea el dueño.
- **Error:** "Correo o contraseña incorrectos." No se dice cuál de los dos.
- **Sin membresía:** "Tu usuario no está en ninguna tienda. Pídele al dueño que te agregue."
- **Cargando:** el botón dice "Entrando…" y se deshabilita.
- ⚠️ decidir: con rotación alta, ¿cada vendedor tiene correo? Ver 7.8.

### 6.2 Vender (POS)

Ver el wireframe en [[wireframes-mvp]]. Cómo se comporta:

**Buscador siempre enfocado.** Recibe el lector (que escribe el código y un Enter) y lo que se
escribe a mano. Al pulsar Enter se busca en código de barras, IMEI, SKU y nombre, en ese orden (ver
7.3):

| Resultado | Qué pasa |
|---|---|
| Código de un producto por cantidad | Agrega la línea o suma 1 si ya está |
| IMEI en stock en esta sede | Agrega el equipo con ese IMEI |
| Código de un producto con IMEI (la caja del equipo) | Agrega la línea "falta IMEI" y el foco pasa a escanear el IMEI de esa línea, con la lista de IMEI disponibles debajo para escogerlo con flechas |
| Texto que coincide con varios | Lista debajo del buscador, flechas y Enter |
| Nada | Bajo el buscador: "No encontramos «78901». Revisa el código o búscalo por nombre." El dueño ve además "Crear producto" |

**Teclado** (los atajos se ven en los botones como teclas dibujadas):

| Tecla | Qué hace |
|---|---|
| `Enter` | Buscar y agregar |
| `↑` con el buscador vacío | Selecciona la última línea. Con una línea seleccionada: `+` y `−` cambian la cantidad, `Supr` la quita |
| Cualquier letra o número con una línea seleccionada | Vuelve al buscador y escribe ahí: un escaneo nunca se pierde |
| `Ctrl+Enter` | Cobrar, y en el paso de cobro, confirmar |
| `Esc` | Vuelve un paso (del cobro al carrito, de una lista al buscador) |
| `Ctrl+P` | Reimprimir la última tirilla |

Por qué no hay teclas F: en casi todos los portátiles necesitan `Fn`, y F5 (recargar) o F12
(herramientas) están al lado. Un Enter suelto tampoco cobra, porque el lector manda Enter después
de cada código y un doble escaneo cobraría por error.

**Precio y total:** cada línea muestra lo que devolvió la base. Al agregar o cambiar cantidades
se vuelve a cotizar el carrito completo (ver 7.2), porque el precio puede cambiar con la cantidad
(`cantidad_minima`).

**Cliente:** "Consumidor final" por defecto, como una línea arriba del total con "Cambiar". Buscar
cliente por documento o nombre, o crearlo con documento, nombre y teléfono.

**Descuento por línea:** "Descuento" en la línea seleccionada, en pesos o en %. ⚠️ decidir quién
puede (7.6).

**Cobro (mismo panel, no un diálogo):**
1. Total en 56 px.
2. Medio de pago: Efectivo (por defecto), Tarjeta, Transferencia, Nequi, Daviplata. Es un grupo de
   opciones estándar: Tab para llegar, flechas para cambiar.
3. Efectivo: campo "Recibido" con el foco, y botones rápidos: Exacto, y los billetes siguientes
   por encima del total (con $ 85.000: $ 90.000, $ 100.000). Las vueltas se muestran en 56 px.
4. "+ Otro medio" para pago dividido. Muestra "Faltan $ X" hasta que cuadra.
5. Botón **Cobrar $ 85.000** (`Ctrl+Enter`).

Las vueltas y el "faltan" son resta pura, en TypeScript con tests. Lo que se guarda lo calcula
`registrar_venta`.

**Estados del POS:**
- **Cargando al entrar:** la estructura del carrito y el panel se ven de inmediato. Solo el estado
  de la caja muestra un esqueleto de una línea. El buscador recibe foco desde el primer momento.
- **Línea esperando a la base:** aparece de una vez con el código escaneado y el nombre y el precio
  en esqueleto. Un escaneo nunca espera al anterior: se encolan.
- **Vacío:** el carrito vacío no es un hueco. Dice: "Escanea un producto o escribe su nombre", con
  el ícono del lector y los atajos. Abajo, la última venta: "Última venta: 000123 · $ 85.000 ·
  Reimprimir".
- **Cobrando:** el botón dice "Cobrando…", todo queda bloqueado y el foco no se mueve.
- **Cobrado:** el panel pasa a `exito-suave`: **"Cobrado. Venta 000124"**, las vueltas en grande
  ("Vueltas: $ 15.000"), y se abre la impresión. Escanear el siguiente producto empieza la venta
  nueva sin tocar nada más. "Nueva venta" también existe como botón.
- **Sin caja abierta:** ver 6.3.
- **Restringida o sin conexión:** ver 4.

### 6.3 Caja

**Abrir caja (cuando no hay sesión).** Aparece en el lugar del POS, no en otra ruta: "Para vender,
abre la caja. ¿Con cuánta plata empiezas?". Un campo "Base en efectivo" y el botón **Abrir caja**.
Confirmación: "Caja abierta con $ 100.000", y el foco pasa al buscador.

**Ventas del turno.** Lista de las ventas de la sesión: número, hora, total, medio y estado.
Desde aquí se anula una venta, con motivo obligatorio. ⚠️ decidir quién y hasta cuándo (7.7).
- **Vacío:** "Todavía no hay ventas en este turno."

**Cerrar caja, en dos pasos.** Propongo un **cierre ciego**:

1. **Contar.** Se pide el efectivo contado **antes** de mostrar cuánto debería haber. Campo
   "Efectivo contado" y, abajo y plegado, "Contar por billetes y monedas". El ayudante tiene una
   fila por denominación (100.000, 50.000, 20.000, 10.000, 5.000, 2.000 y monedas de 1.000, 500,
   200, 100 y 50): se escribe cuántos hay, se navega con Tab y suma al campo de arriba.
2. **Revisar y cerrar.** Base inicial, ventas en efectivo, esperado, contado y la diferencia en
   palabras: "Cuadra", "Sobran $ 3.000" (`aviso`) o "Faltan $ 12.000" (`peligro`). Debajo, como
   totales informativos: tarjeta, transferencia, Nequi y Daviplata, y cuántas ventas y anulaciones
   hubo. Si hay diferencia, una nota opcional: "¿Sabes por qué?". Botón **Cerrar caja**.
3. **Cerrada:** "Caja cerrada. El dueño verá la diferencia de $ 12.000." Opciones: "Imprimir
   resumen" y "Salir".

Por qué ciego: si el vendedor ve primero el esperado, tiende a "contar" lo que la pantalla dice, y
la diferencia deja de servir. Riesgo: un vendedor que se equivocó al contar no se da cuenta hasta
el paso 2. Por eso el paso 2 tiene "Volver a contar" antes de cerrar.

Alternativa que no estaba sobre la mesa: mostrar el esperado desde el principio. Es más rápido y
más amable, pero solo sirve si el dueño confía del todo en quien cierra.

### 6.4 Productos (dueño)

- Tabla: nombre, código, tipo (Cantidad, IMEI, Servicio), precio, existencias en la sede. Buscador
  arriba (también recibe el lector) y filtro por categoría. Las filas son densas: aquí el dueño
  revisa, no vende.
- **Crear o editar** en un panel lateral sobre la tabla, para no perder la lista. Campos en orden
  de uso: nombre, "¿Cómo se controla?" (Por cantidad · Cada unidad tiene IMEI o serial · Servicio
  sin inventario), código de barras (se escanea), precio de venta, categoría, marca, meses de
  garantía. Variantes, presentaciones e impuesto no se muestran: la base pone la variante por
  defecto y el impuesto "no aplica" para tiendas no responsables de IVA.
- "Por cantidad" muestra además "¿Se vende con decimales?" (metros, kilos), plegado. En celulares
  casi nunca aplica.
- **Vacío:** "Todavía no tienes productos. Crea el primero; si ya los tienes en Excel, escríbenos
  y te ayudamos a cargarlos." ⚠️ ver 7.9.
- **Cargando:** esqueleto de 8 filas con las columnas reales.
- **Guardado:** "Producto guardado", en línea en el panel, que se queda abierto para crear otro.

### 6.5 Compras (dueño, admin sede)

- **Encabezado:** proveedor (buscar o crear ahí mismo con documento, nombre y teléfono), número de
  la factura del proveedor, fecha (hoy por defecto) y cómo se pagó. ⚠️ ver 7.5.
- **Líneas:** se escanea o se busca el producto. Si no existe: "No está en el catálogo. Crearlo
  aquí": el mismo formulario de 6.4 en el panel lateral, y al guardar vuelve a la línea. Llega
  mercancía nueva todo el tiempo, y obligar a salir de la compra para crear el producto es donde
  esto se abandona.
- Por cantidad: cantidad y **"Costo por unidad, con IVA"** (lo pagado: la tienda no descuenta IVA).
- Con IMEI: la cantidad no se escribe, sale de los IMEI. Bloque "Escanea los IMEI · 3 escaneados":
  cada escaneo agrega uno a la lista con su número agrupado. Un repetido dentro de la compra o ya
  en inventario se marca en la fila y no se suma. Un costo por unidad para todos, editable por IMEI
  si alguno costó distinto.
- **Control contra la factura:** campo opcional "Total de la factura del proveedor". Si no coincide
  con la suma: "La suma da $ 1.240.000 y la factura dice $ 1.250.000. Revisa antes de guardar." Es
  un aviso, no un bloqueo. Atrapa el error más común: un costo mal digitado.
- **Borrador:** se guarda en el navegador mientras se escribe (una compra con 40 IMEI no se pierde
  por un corte).
- **Registrada:** "Compra registrada. Entraron 12 unidades al inventario." con "Registrar otra" y
  "Ver productos".
- **Vacío (lista de compras):** "Aquí quedan las compras a proveedores. Registra la primera cuando
  llegue mercancía."

### 6.6 Tirilla de 80 mm

Vista de impresión con CSS (`@page { size: 80mm auto; margin: 0 }`, ancho útil de 72 mm). Ver el
wireframe. Dos realidades que hay que decirle a la tienda al instalar:

- La impresora térmica sí necesita su driver normal de Windows. "Sin drivers especiales" quiere
  decir sin programas aparte, no sin driver.
- Imprimir desde el navegador abre el diálogo de impresión **en cada venta**. Se evita con un acceso
  directo de Chrome con `--kiosk-printing`, que imprime directo en la impresora predeterminada.
  Recomiendo dejarlo en la guía de instalación; sin eso, cada venta cuesta un Enter más.

El logo se imprime en blanco y negro: la térmica no tiene grises buenos. Se pide al dueño un logo
de una sola tinta.

El texto obligatorio queda **"Comprobante de venta. No es factura electrónica."** Cambié la raya
por un punto por la regla de estilo. Mismo sentido.

## 7. Lo que el diseño le pide a la base

Esto no es diseño visual, pero si no se decide antes de las migraciones, la pantalla no puede
cumplir lo de arriba.

1. **Venta idempotente.** El navegador genera el `uuid` de la venta antes de cobrar y
   `registrar_venta` lo recibe. Si la venta ya existe con ese id, devuelve la existente en vez de
   crear otra. Sin esto, un corte del 4G en el cobro puede registrar la venta dos veces o hacer
   que el vendedor cobre dos veces. **Es lo más importante de esta lista.**
2. **Cotizar el carrito en la base.** Una función de solo lectura (p. ej. `cotizar_venta(items,
   cliente)`) que devuelva cada línea con `precio_para` y los totales. Así el navegador no suma
   precios. `registrar_venta` recibe el total que vio el vendedor y falla con `precio_cambio` si
   ya no coincide.
3. **Búsqueda unificada para vender** (p. ej. `buscar_para_vender(texto)`): código de barras, IMEI
   en stock en la sede, SKU y nombre, con el tipo de resultado. Un viaje por escaneo.
4. **Códigos de error estables** (los de la sección 5) en las funciones, separados del mensaje
   (`RAISE ... USING ERRCODE`, o un prefijo fijo en el mensaje y el detalle en `HINT`). La pantalla
   traduce el código.
5. ⚠️ **decidir: compra de contado sin caja.** Si el dueño registra la compra de noche no hay caja
   abierta. Propuesta: "¿Cómo se pagó?": *Con plata de la caja* (solo si hay una abierta, genera
   `pago_compra`) · *Por fuera de la caja* · *A crédito con el proveedor*. Hay que confirmar si
   `registrar_compra` soporta las tres.
6. ⚠️ **decidir: sacar y meter plata.** `movimientos_caja` ya tiene `ingreso`, `egreso` y `retiro`,
   pero la fase 2 no tiene pantalla para eso. Si el vendedor paga un domicilio con plata de la
   caja, el arqueo no cuadra y no queda por qué. Propongo una acción "Sacar o meter plata" con
   motivo en la pantalla de caja. Es pequeña y le quita sentido a muchas diferencias.
7. ⚠️ **decidir: anulación.** ¿Quién anula (propongo: el vendedor solo con la caja abierta y en su
   turno; el dueño siempre) y hasta cuándo?
8. ⚠️ **decidir: descuentos.** ¿El vendedor puede dar cualquier descuento? Propuesta: un tope por
   empresa (p. ej. 10 %); por encima, solo dueño o admin. Si no hay tope, el descuento es el hueco
   por donde se va la plata, aunque quede registrado quién lo dio.
9. ⚠️ **decidir: usuarios sin correo.** Con rotación alta, muchos vendedores no van a querer dar su
   correo. Supabase necesita correo o teléfono. Opciones: un usuario corto creado por el dueño
   (con un correo interno que el vendedor nunca ve) o el celular con código por SMS (costo por
   mensaje). Afecta el login y la creación de usuarios.
10. ⚠️ **riesgo de arranque: carga inicial.** Una tienda de celulares tiene cientos de accesorios.
    Sin importar desde Excel, el dueño tiene que crearlos uno por uno antes de la primera venta. No
    está en la fase 2. O se agrega una importación simple, o la carga la haces tú a mano para las
    primeras tiendas (está bien para dos o tres, no para veinte).
