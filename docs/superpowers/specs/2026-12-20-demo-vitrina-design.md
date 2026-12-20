---
tags: [proyecto, erp, pos, demo, diseño]
creado: 2026-12-20
estado: aprobado (Erick, 2026-12-20)
---

# Demo vitrina para vender ERP POS

## 1. Para qué es

Una demo que Erick presenta **en persona** a dueños de negocios para venderles ERP POS. El mensaje
es: «esto es lo que tenemos y esto se le puede sumar». No hay un cliente fijo; el público son
negocios de mostrador de tipos muy distintos (celulares, licorería, discoteca, etc.).

Lo que tiene que pasar en la cabeza del dueño al terminar:

1. «Me sirve para **mi** negocio», aunque el de al lado sea de otro tipo.
2. «Factura electrónicamente ante la DIAN», que es la primera objeción de cualquier tienda desde
   que la venta POS debe salir como documento electrónico.
3. «Veo mi inventario desde el celular».
4. «Puede crecer: se le prenden cosas cuando las necesite».

Se eligió la **opción A** (2026-12-20): una demo de pantallas con datos de ejemplo en el navegador,
donde solo la factura electrónica es real, contra el sandbox de Factus. Ver la sección 4.

## 2. Metas, no metas y anti-metas

**Metas**

- Un recorrido guiado de unos 10 minutos que salga igual cada vez.
- Cambiar de tipo de negocio en vivo y que el sistema se reacomode: catálogo, pantalla de venta y
  módulos visibles.
- Emitir una factura electrónica real de prueba (CUFE y QR de Factus sandbox) desde una venta.
- Ver existencias y ventas del día desde un celular.
- Mostrar los módulos que se pueden sumar después, sin construirlos.
- Reiniciar la demo a su estado inicial con un botón, entre una visita y otra.

**No metas**

- Usuarios, inicio de sesión, roles o multiempresa real. Hay una sola «empresa demo» por tipo de
  negocio.
- Base de datos, RLS o funciones de Postgres. Eso es ERP POS fase 2, no la demo.
- Que un dueño la use solo, sin Erick al lado: no hay recorrido de bienvenida ni ayuda.
- Modo sin internet.
- Notas crédito, documento soporte, nómina o cualquier documento de Factus distinto de la factura
  de venta.

**Anti-metas** (si pasa esto, fracasó aunque funcione)

- Que la factura falle en plena presentación y no haya plan B.
- Que la demo prometa algo que ERP POS no piensa construir.
- Que se vea genérica: si el dueño de la licorería ve iPhones en pantalla, se perdió.
- Que alguien la confunda con un sistema en producción y quiera usarla para facturar de verdad.
- Que la credencial de Factus quede en el navegador o en el repositorio.

## 3. Restricciones

- **Stack:** Next.js (App Router) + TypeScript, el mismo previsto para ERP POS, para que las
  pantallas sirvan de base a la fase 2.
- **Diseño:** los tokens de `docs/diseno/plan-mvp.md` §2 (tema claro, cifras grandes, un solo
  acento, plata en `es-CO` sin decimales, IMEI agrupado 2-6-6-1). Ver la sección 6.4 para lo que
  cambia.
- **Factus:** API REST con OAuth2 (`grant_type=password`, `client_id`, `client_secret`, usuario y
  clave). El token dura 3.600 s. Sandbox en `https://api-sandbox.factus.com.co`. Crear y validar
  factura: `POST /v2/bills/validate`. Devuelve `data.cufe`, `data.number`, `data.links.qr` y
  `data.links.public_url`. Las credenciales del sandbox **no son de autoservicio**: se piden por
  WhatsApp. Fuente: developers.factus.com.co, leído el 2026-12-20.
- **Sandbox compartido:** es gratis, pero los documentos de otras empresas son visibles y al revés.
  Nada de datos reales de personas en las facturas de la demo.
- **Datos personales:** todos los clientes, productos y empresas de la demo son inventados. Ningún
  dato de Tecnomora ni de sus dueños.
- **Hosting:** el plan Hobby de Vercel no permite uso comercial, y una demo de ventas lo es. Ver la
  sección 8.

## 4. Formas de construirla (Approaches)

| | A. Pantallas + Factus real | B. Sobre ERP POS real | C. Prototipo en Figma |
|---|---|---|---|
| Qué es | Next.js con datos de ejemplo en el navegador. Solo la factura llama a Factus, desde el servidor | Fase 2 de ERP POS: Supabase, RLS, funciones transaccionales y pantallas por negocio | Pantallas enlazadas sin lógica |
| Tiempo estimado (sin medir) | 1 a 3 semanas | Meses: licorería y discoteca piden cambios al modelo | Días |
| En vivo | Vende, descuenta inventario, factura de verdad, se ve en el celular | Todo real | Nada; no se puede facturar en vivo |
| Lo que se pierde | Si una tienda dice que sí, el producto real aún no existe | Rigor invisible para el comprador antes de saber si alguien compra | Justo lo que más convence |

**Elegida: A** (Erick, 2026-12-20). Factura real a costo de semanas. Para no botar el trabajo, la
capa de datos queda detrás de una interfaz que luego se cambia por Supabase.

**Descartada:** montarla sobre Odoo. Es lo más rápido para mostrar «de todo», pero no queda un
producto propio, y eso ya está descartado en ERP POS.

## 5. Los tipos de negocio

Cuatro tipos (propuestos por mí, aprobados por Erick el 2026-12-20), cada uno con su «momento estrella», lo que en
la presentación hace decir «eso es lo mío». Mejor cuatro bien hechos que diez a medias.

| Negocio | Catálogo de ejemplo | Momento estrella | Lo que tiene de distinto |
|---|---|---|---|
| **Celulares** | Equipos con IMEI, accesorios con código de barras | Escanear un IMEI ya vendido y que el sistema lo frene | Venta por serial, garantía con fecha, retoma como medio de pago |
| **Licorería** | Botellas, six-packs, cajas | Vender por unidad o por caja del mismo producto y que el inventario cuadre | Presentaciones (unidad/caja), alerta de inventario bajo, impuesto al consumo además del IVA |
| **Discoteca** | Botellas, cocteles, cover | Abrir la cuenta de una mesa, sumar rondas toda la noche y cerrarla al final | **Otro flujo:** cuentas abiertas por mesa, no venta de mostrador. Es el más caro de los cuatro |
| **Minimercado** | Abarrotes con código de barras, frutas por peso | Pasar 10 productos con el lector en segundos | Venta muy rápida, producto por peso (balanza simulada: se digita el peso) |

> [!warning] Impuestos de la licorería
> El impuesto al consumo de licores y la tarifa de IVA de los licores no están verificados. En la
> demo se muestran como una línea más del impuesto con valores ilustrativos y un rótulo que lo
> dice. Confirmar con un contador antes de presentárselo a una licorería real.

## 6. Qué se ve

### 6.1 Selector de negocio

Primera pantalla. Cuatro tarjetas grandes. Al elegir una, se carga el catálogo de ejemplo de ese
negocio y se entra a la pantalla de venta. Desde la barra superior se puede cambiar de negocio en
cualquier momento, sin perder lo que se vendió en cada uno.

```
¿Qué negocio tienes?
[ 📱 Celulares ]  [ 🍾 Licorería ]  [ 🎶 Discoteca ]  [ 🏪 Minimercado ]
```

### 6.2 Vender (POS)

Una sola caja de búsqueda (código de barras, IMEI, nombre), el carrito y el panel de cobro con
varios medios de pago (efectivo, tarjeta, Nequi/transferencia). Al cobrar:
descuenta inventario, guarda la venta y ofrece **«Emitir factura electrónica»**.

En la discoteca la pantalla cambia: arriba van las mesas (libre, ocupada con su total); al tocar una
mesa se le suman productos; «Cerrar cuenta» lleva al mismo panel de cobro.

### 6.3 Factura electrónica

Pasos visibles para el dueño: «Enviando a la DIAN…» → «Aceptada». Muestra número, CUFE, QR y un
botón al enlace público de Factus. La venta queda marcada como facturada en el historial.

Si Factus falla o tarda más de unos segundos: mensaje claro, botón de reintentar y, como plan B de
la presentación, **mostrar la última factura aceptada** con el rótulo «Ejemplo de una factura
emitida antes». Nunca se finge una aceptación nueva.

### 6.4 Inventario y tablero en el celular

Vista para el teléfono: ventas del día, productos más vendidos, existencias con búsqueda y alertas
de inventario bajo. Erick la abre en su celular, o le muestra al dueño un QR para abrirla en el de
él. Es la misma app, adaptada a pantalla pequeña.

**Cómo se entera el celular de lo que se vendió en el portátil:** como los datos viven en el
navegador, el celular no ve las ventas del portátil. Para que las compartan, el estado tiene que
vivir fuera del navegador: en un proceso Node que corra siempre (Render, Fly, un VPS) o en un
almacén clave-valor (KV/Redis). La memoria de una función serverless (Vercel) **no sirve**: cada
instancia tiene la suya y se reinicia sola. Ver la sección 8, porque esto cambia la arquitectura.

### 6.5 Módulos que se pueden sumar

Una pantalla «Lo que se le puede agregar» y entradas en el menú con candado: Fiado y cartera,
Domicilios, Varias sedes, Nómina electrónica, Lectura de facturas de proveedor con IA, Tienda en
línea. Al tocar una: una frase de qué resuelve y «Disponible bajo pedido». No hay pantallas falsas
detrás.

*Regla:* solo entra a esta lista lo que ERP POS piensa construir (`docs/modelo-de-datos.md` y la
nota del proyecto). Nada inventado para impresionar.

### 6.6 Diseño visual

Se usan los tokens de `plan-mvp.md` §2. *Propuesta mía:* el acento cambia por tipo de negocio
(violeta en celulares, ámbar en licorería, magenta en discoteca, verde en minimercado). Muestra
«la marca de tu negocio en un solo lugar» sin cambiar nada más. Riesgo: verde y ámbar ya
significan éxito y aviso en el plan del MVP; el constructor elige tonos que no choquen con esos
significados o deja esa idea por fuera.

## 7. Cómo se construye

- **Datos:** catálogo de ejemplo por negocio en archivos TypeScript (semillas). Estado de la demo
  (ventas, inventario, mesas, facturas) en la memoria del servidor, detrás de una interfaz de
  repositorio, para cambiarla por Supabase en la fase 2. Ver «Estado compartido» en la sección 8.
- **Cálculos de plata en TypeScript, en enteros de pesos**, con tests: totales, impuesto por línea,
  vueltas, descuento de inventario por presentación (una caja de 12 descuenta 12 unidades).
- **Factus solo desde el servidor:** un route handler (`/api/factura`) arma el payload desde la
  venta, pide el token (lo guarda en memoria hasta que venza), llama a `POST /v2/bills/validate` y
  devuelve CUFE, número, QR y enlace. Las credenciales van en variables de entorno, nunca en el
  cliente ni en el repo.
- **Cliente de la factura:** consumidor final por defecto. El código exacto que espera Factus para
  consumidor final no está verificado: el constructor lo confirma en la documentación.
- **Reiniciar demo:** un botón (en un menú discreto) que deja todo como recién sembrado.
- **Rótulo permanente** «Demo — datos de ejemplo» en la barra superior.

## 8. Lo que falta decidir o conseguir

| # | Qué | Quién | Bloquea |
|---|---|---|---|
| 1 | Pedir credenciales del sandbox de Factus (WhatsApp) | Erick | La factura en vivo |
| 2 | Preguntar a Factus si emite **documento equivalente POS electrónico** o solo factura de venta. En su documentación no aparece | Erick | Lo que se le promete a la tienda |
| 3 | Crear la cuenta de Render y pagar el plan Starter (ver «Estado compartido») | Erick | Abrir la demo en el celular |
| 4 | ~~Si el celular debe ver lo vendido en el portátil~~ **Decidido (Erick, 2026-12-20): sí, en vivo.** Ver «Estado compartido» abajo | — | — |

### Estado compartido (decisión mía sobre cómo, 2026-12-20)

- **Un solo proceso Node siempre encendido** (Next.js en modo servidor) en **Render, plan Starter**
  (de pago, sin dormirse; precio aproximado US$7/mes, no verificado). El estado de la demo vive en
  la memoria de ese proceso, sembrado al arrancar. Render permite uso comercial; el plan gratis se
  duerme tras unos minutos sin uso y tarda en despertar, inaceptable en una presentación.
- **Portátil y celular leen y escriben en el mismo servidor.** El celular se entera de las ventas
  con Server-Sent Events, o con consultas cada 2 s si SSE complica. Objetivo: la venta aparece en
  el celular en menos de 3 s.
- **Si el proceso se reinicia, la demo vuelve al estado sembrado.** Es aceptable: igual se
  reinicia entre presentaciones. No hay base de datos.
- **Alternativa descartada:** Vercel Pro + Redis/KV. Son dos servicios y dos cuentas para lo mismo,
  y cuesta más.
- **Riesgo principal:** es un solo servidor. Si se cae en plena demo, se cae todo. Mitigación:
  abrirla 10 minutos antes de presentar y tener el plan B de la factura (sección 6.3).

### Alcance de la primera versión (Erick, 2026-12-20)

La **v1 de la demo trae los cuatro negocios: celulares, licorería, minimercado y discoteca.** Sin
fecha fija de presentación. La discoteca es el flujo más distinto (cuentas abiertas por mesa) y
alarga la estimación hacia las 3 semanas. Por eso se construye **de último**, sobre el POS y el
cobro ya probados con los otros tres, para que un retraso en la discoteca no frene el resto.

### Decisiones que tomé yo tras la revisión (2026-12-20, abiertas a cambio)

- **Lector de código:** lector USB o Bluetooth que escribe como teclado, más digitación a mano. Es
  el mismo campo de búsqueda para los dos. Sin escaneo por cámara en esta versión.
- **Licorería y Factus:** la factura de la licorería sale **solo con IVA** hasta tener la tarifa
  del impuesto al consumo confirmada por un contador. La pantalla muestra el impuesto al consumo con
  el rótulo «ilustrativo, no va en la factura».
- **Si Factus no emite POS electrónico:** se sigue con Factus y el discurso pasa a «factura
  electrónica de venta». Cambiar de proveedor es otra decisión, no de esta demo.
- **Sin credenciales todavía:** `/api/factura` arranca con un adaptador simulado detrás de la misma
  interfaz, marcado como simulado en pantalla. El adaptador real reemplaza al simulado en cuanto
  lleguen las credenciales, y se prueba antes de cualquier presentación.
- **Tirilla de 80 mm:** opcional, con CSS de impresión y `window.print()`, si sobra tiempo. Sin
  integración con impresoras.

## 9. Lo que queda a criterio del constructor

- Librería de estado, de componentes y de gráficos.
- Estructura de carpetas dentro de `demo/`. *(Ya decidido por Erick, 2026-12-20: la demo vive en
  este repo, `github.com/eri323/ERP-POS`, en la carpeta `demo/`.)*
- Productos y precios de ejemplo, siempre creíbles para Colombia.
- El orden de construcción, siempre que la factura real con Factus se pruebe temprano.
