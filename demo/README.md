# ERP POS · Demo

Un solo punto de venta que cambia con cada negocio: celulares, licorería, minimercado y discoteca.
Sirve para ver y ajustar la experiencia antes de conectar la base de datos real. **No es para vender
todavía.**

Todo lo que hay adentro son **datos inventados**. No hay base de datos: el estado vive en la memoria
del servidor y se borra al reiniciar el proceso o con «Reiniciar demo».

## Qué funciona, qué es simulado y qué falta

| Estado | Módulos |
|---|---|
| Funciona (en memoria) | Vender, Mesas (discoteca), Caja, Ventas con anulación, Inventario |
| Se prende por negocio | Fiado (prendido en minimercado), Retoma (solo celulares) |
| Simulado | Factura electrónica: no se conecta con Factus ni llega a la DIAN |
| Falta | Guardar datos, usuarios y permisos, compras. La pantalla Módulos lista lo propio de cada negocio |

El brief de diseño está en `docs/diseno/brief-demo.md`.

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

Si ya tienes un Chromium instalado, `CHROMIUM_PATH=/ruta/a/chromium npx playwright test` lo usa en vez del de Playwright.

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
pantalla lo dice: «Factura simulada: sin conexión con Factus», y la tirilla lleva el sello SIMULADA. En modo real, una venta fiada no se factura todavía: falta el plazo y el comprador identificado. Si Factus falla en modo real, la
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

## Recorrido para probarla (10 minutos)

Antes de empezar: menú `⋯` → «Reiniciar demo». Sin lector, toca las etiquetas: equivale a escanear.

| Dónde | Qué haces | En qué fijarte |
|---|---|---|
| Portada | Pulsa `1` | El local elegido se vuelve la barra de arriba |
| Celulares | «Un iPhone que ya se vendió» | Sale en rojo y Cobrar queda bloqueado. Quítalo con la X |
| Celulares | `iphone 15`, Enter, elige un IMEI. Escanea `7701234500031` | El total cambia solo en los dígitos que se mueven |
| Celulares | `F2` → «Retoma» $ 800.000 → «Dividir pago» → «Confirmar venta» | Sale la tirilla con la garantía. Emite la factura: queda con el sello SIMULADA |
| Minimercado | Escanea `7707000000011` y `2000000000046`, escribe `0,75` kg. `F2`, Enter, Enter | Venta exacta sin tocar el mouse |
| Minimercado | Otra venta, `F2` → «Fiado» → elige un cliente | La tirilla dice cuánto queda debiendo |
| Minimercado → Fiado | Abre el cliente, «Paga todo», «Guardar abono» | El efectivo aparece en Caja |
| Minimercado → Ventas | «Anular esta venta» con un motivo | Vuelve el inventario y la venta queda marcada |
| Minimercado → Caja | Anota una salida, cuenta billetes, «Cerrar caja» | Dice si cuadra, sobra o falta. Con la caja cerrada no se puede cobrar |
| Minimercado → Inventario | «Ver en el celular» | Vende en el computador: el celular cambia en menos de 3 segundos |
| Licorería → Módulos | Prende «Fiado» | Aparece en la barra y como forma de pago |
| Discoteca | Mesa 3: `K001` dos veces. Vuelve a las mesas, entra otra vez, `B004`. «Cerrar cuenta» | Cuentas abiertas toda la noche |

Atajos: `Enter` agrega el primer resultado; `F2` cobra o empieza la venta siguiente; en el cobro,
`Enter` con el monto vacío es pago exacto y `Esc` vuelve al carrito. En la portada, `1` a `4`.

## Dónde está cada cosa

| Ruta | Qué hay |
|---|---|
| `src/dominio/` | Reglas puras: plata e IVA, ventas, anulación, caja, fiado, mesas, módulos por negocio, datos de ejemplo |
| `src/servidor/almacen.ts` | El estado en memoria (`mutar` aplica todo o nada y sube la versión) |
| `src/servidor/factus/` | Cliente de Factus (real y simulado) y armado del JSON de la factura |
| `src/app/api/` | `estado`, `cotizar`, `ventas`, `anular`, `caja`, `fiado`, `modulos`, `factura`, `mesas/[mesaId]`, `reiniciar` |
| `src/ui/` | Pantallas y piezas. `ProveedorEstado.tsx` lee el estado una vez para todas y guarda el carrito |
| `docs/superpowers/` (raíz del repo) | Spec y plan de esta demo |

Las pantallas piden el estado cada 2 segundos; así el celular ve las ventas sin recargar.
