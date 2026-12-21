# ERP POS · Demo de ventas

Demo para mostrar en persona qué hace un ERP con punto de venta en cuatro negocios distintos:
celulares, licorería, minimercado y discoteca. Vende, controla inventario, factura ante la DIAN por
medio de Factus y deja ver las ventas desde el celular mientras pasan.

Todo lo que hay adentro son **datos de ejemplo inventados**. No hay base de datos: el estado vive en
la memoria del servidor y se borra al reiniciar el proceso o con «Reiniciar demo».

## Correr en local

Requiere Node 20.9 o superior.

```powershell
cd demo
npm ci
npm run dev
```

Abre `http://localhost:3000`. Para verla desde el celular en la misma red, abre
`http://<IP-del-portátil>:3000` (o usa el botón «Ver en el celular» en Inventario).

### Pruebas

```powershell
npm test                 # dominio y API (Vitest)
npx playwright test      # flujos de punta a punta en Chromium (levanta su propio servidor en el puerto 3210)
npm run build            # build de producción
```

La primera vez, Playwright necesita su navegador: `npx playwright install chromium`.

`e2e/capturas.spec.ts` toma capturas de las pantallas principales para revisar el diseño. Se salta
en la suite normal; se activa con `CAPTURAS=1` y deja las imágenes en `e2e/_capturas/` (ignorada por git).

## Variables de entorno

Copia `.env.example` a `.env.local`. **Las credenciales de Factus van solo ahí o en el panel de
Render, nunca en el repositorio** (el repo es público).

| Variable | Qué es |
|---|---|
| `FACTUS_MODO` | `simulado` (por defecto) o `real` |
| `FACTUS_URL` | URL base de la API de Factus (sandbox mientras se prueba) |
| `FACTUS_CLIENT_ID`, `FACTUS_CLIENT_SECRET` | Credenciales OAuth que entrega Factus |
| `FACTUS_USUARIO`, `FACTUS_CLAVE` | Usuario y clave de la cuenta de Factus |
| `FACTUS_RANGO_ID` | Rango de numeración (opcional) |

Con `FACTUS_MODO=simulado` la factura sale con número `SIM-…`, CUFE `SIMULADA-…`, sin QR, y la
pantalla lo dice: «Factura simulada: sin conexión con Factus». Si Factus falla en modo real, la
pantalla ofrece «Reintentar» y «Mostrar una factura emitida antes».

## Despliegue en Render (lo hace Erick)

1. *New → Web Service* desde `eri323/ERP-POS`, rama `main`.
2. **Root Directory: `demo`**. Plan **Starter** (el gratuito se duerme y tarda en despertar delante del cliente).
3. Build: `npm ci && npm run build` · Start: `npm start`.
4. Variables: las de la tabla, con `FACTUS_MODO=simulado` hasta que lleguen las credenciales.
5. **Una sola instancia.** El estado vive en la memoria del proceso: con dos instancias, la caja y
   el celular podrían ver datos distintos. Cada despliegue o reinicio del servicio vuelve la demo a cero.

Prueba antes de presentar: abre la URL en el portátil y en un celular real, vende en uno y mira
que la venta aparezca en el otro en menos de 3 segundos.

### Cuando lleguen las credenciales de Factus

1. En local, `FACTUS_MODO=real` con las credenciales del sandbox; emite una factura y confirma
   que salen CUFE y QR.
2. Guarda esa factura ya mapeada en `src/servidor/factus/ejemplo-factura.json` y cárgala como
   `ultimaFactura` inicial en `crearEstadoInicial`, para que el plan B exista desde el arranque.
   (Pendiente: no se puede hacer sin una factura real.)
3. Pregunta a Factus si su API emite **documento equivalente POS electrónico**. Hoy la demo emite
   factura electrónica de venta (documento `01`) a consumidor final.
4. Después, `FACTUS_MODO=real` en Render y un ensayo completo del guion.

## Guion de la presentación (10 minutos)

Antes de empezar: menú `⋯` → «Reiniciar demo». Ten el celular a mano.

| Min | Dónde | Qué haces | Qué dices |
|---|---|---|---|
| 0:00 | Inicio | Muestra las cuatro opciones. Pulsa `1`. | El mismo sistema se acomoda a cada negocio. |
| 0:30 | Celulares | En el carrito vacío pulsa «Un iPhone que ya se vendió» (o escanea `353253119988770`). Sale en rojo «Este IMEI ya se vendió el …» y Cobrar queda bloqueado. Quítalo con la X. | Un equipo vendido no se vuelve a vender, aunque alguien se equivoque. |
| 1:30 | Celulares | Escribe `iphone 15`, Enter, elige un IMEI. Escanea `7701234500031` (vidrio templado). Mira «Garantía hasta …». | Cada equipo va por su IMEI y sale con su garantía. |
| 2:00 | Celulares | `F2` → «Retoma» $ 800.000 → «Dividir pago» (llena lo que falta con Tarjeta) → «Confirmar venta» → «Emitir factura electrónica». | Recibe el celular viejo como parte de pago y factura ante la DIAN. |
| 3:30 | Minimercado | Cambia de negocio desde la barra. Escanea `7707000000011` dos veces (arroz), `7707000000073` (leche), `2000000000046` (aguacate) y escribe `0,75` kg. | Se pasa con el lector, y la fruta va por peso. |
| 4:30 | Minimercado | `F2`, escribe `50000` en efectivo: aparecen las vueltas en grande. Confirma y factura. | El cajero no hace cuentas. |
| 5:00 | Inventario | Pestaña Inventario → «Ver en el celular». El dueño escanea el QR. Vuelve a Vender y haz otra venta: el total del celular cambia solo. | El dueño ve su negocio desde donde esté. |
| 6:30 | Licorería | Escanea `7702049000011` (aguardiente) y cambia la presentación a «Caja x12». Cobra con «Valor exacto». En Inventario, «Por acabarse» muestra whisky y vodka. | Vende por botella, six-pack o caja, y el inventario cuadra en unidades. |
| 7:30 | Discoteca | Mesa 3: escanea `K001` dos veces (mojito). «Volver a las mesas»: queda ocupada con su total y la hora. Vuelve a la Mesa 3, escanea `B004` (tequila). «Cerrar cuenta» → Tarjeta → «Valor exacto» → Confirmar. La mesa queda libre. | Cuentas abiertas toda la noche, y se cobran al final. |
| 9:00 | Lo que se le puede agregar | Muestra los seis de arriba y nombra solo los que le sirven a ese negocio. | Esto es lo que ya está; esto se suma cuando el negocio lo necesite. |
| 9:45 | `⋯` | «Reiniciar demo». | Queda lista para la próxima. |

Atajos: `Enter` agrega el primer resultado, `F2` cobra (o empieza la venta siguiente), `Esc`
vuelve del cobro al carrito. En el inicio, `1` a `4` entran a cada negocio.

## Dónde está cada cosa

| Ruta | Qué hay |
|---|---|
| `src/dominio/` | Reglas puras: plata e IVA, cotizar y registrar ventas, mesas, resumen del día, datos de ejemplo |
| `src/servidor/almacen.ts` | El estado en memoria (`mutar` aplica todo o nada y sube la versión) |
| `src/servidor/factus/` | Cliente de Factus (real y simulado) y armado del JSON de la factura |
| `src/app/api/` | `estado`, `cotizar`, `ventas`, `factura`, `mesas/[mesaId]`, `reiniciar` |
| `src/ui/` | Pantallas: barra superior, venta, cobro, factura, mesas, inventario |
| `docs/superpowers/` (raíz del repo) | Spec y plan de esta demo |

Las pantallas piden el estado cada 2 segundos; así el celular ve las ventas sin recargar.
