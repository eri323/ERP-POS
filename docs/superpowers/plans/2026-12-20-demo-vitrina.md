# Demo vitrina ERP POS — plan de construcción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una demo web que Erick presenta en persona: cuatro tipos de negocio (celulares, licorería, minimercado, discoteca), venta en vivo, factura electrónica real contra el sandbox de Factus y tablero en el celular que ve las ventas del portátil.

**Architecture:** Un solo proceso Next.js (`next start`) en Render. El estado de la demo vive en memoria del servidor, en un singleton que se clona, se modifica y se reemplaza entero en cada operación (todo o nada). La lógica de negocio son funciones puras de TypeScript en `src/dominio/`, con tests. El navegador consulta el estado cada 2 s. Factus se llama solo desde el servidor, detrás de una interfaz con un proveedor simulado y uno real.

**Tech Stack:** Next.js (App Router, última estable) + TypeScript + Tailwind (lo que trae `create-next-app`), Vitest, Playwright, `qrcode`.

**Spec:** `C:\Users\erick\Documents\Personal\Projects\ERP-POS\docs\superpowers\specs\2026-12-20-demo-vitrina-design.md`

**Repo:** el de ERP POS (`github.com/eri323/ERP-POS`, decidido por Erick el 2026-12-20), en la carpeta **`demo/`**, con su propio `package.json`. **Todas las rutas de archivos de este plan son relativas a `demo/`**, salvo las que empiezan por `ERP-POS/`. Rama de trabajo: `main` (creada desde `chore/supabase-local`, decidido por Erick el 2026-12-20), un commit por tarea. Las reglas de `ERP-POS/CLAUDE.md` (plata en Postgres, RLS) no aplican a `demo/`; la Task 1 lo deja escrito en ese archivo.

## Global Constraints

- Plata en **pesos enteros** (`number` entero). Formato `$ 1.250.000` (`es-CO`, sin decimales). Lo negativo con palabra: «Faltan $ 12.000».
- Precios del catálogo **con IVA incluido**. Tarifas de IVA posibles: 0, 5, 19.
- Tokens visuales de `ERP-POS/docs/diseno/plan-mvp.md` §2: tema claro, Segoe UI/system-ui, `tabular-nums` en cifras, monoespaciada para IMEI agrupado 2-6-6-1, radios 6/10 px, botón Cobrar de 56 px.
- Acento por negocio (variable CSS `--acento`, por `data-negocio` en `<body>`): celulares `oklch(0.46 0.16 292)`, licorería `oklch(0.42 0.12 350)`, minimercado `oklch(0.48 0.09 200)`, discoteca `oklch(0.48 0.17 265)`. Cada uno con contraste ≥ 4,5:1 contra texto blanco; si alguno no da, se oscurece la luminancia, no se cambia el tono.
- Rótulo fijo en la barra superior: **«Demo — datos de ejemplo»**.
- Todos los datos son inventados. Nada de Tecnomora, ni nombres, cédulas o teléfonos reales.
- Credenciales de Factus solo en variables de entorno del servidor. Nunca en código, en el cliente ni en el repo. `.env*` en `.gitignore`, salvo `.env.example`.
- Facturas en el sandbox compartido: cliente **consumidor final**, sin datos de personas.
- Textos de la interfaz en español de Colombia, de tú.
- Node ≥ 20.9 (`engines` en `package.json`).

## Review Focus

1. **Dos pantallas venden el mismo IMEI casi al mismo tiempo** → la segunda falla con «Este IMEI ya se vendió». Test en la Task 5.
2. **Doble clic en Cobrar o reintento por red lenta** → una sola venta. El `id` lo genera el navegador antes de cobrar y la venta no se duplica. Test en la Task 4.
3. **Factus lento o caído en plena presentación** → a los 15 s se corta la espera, sale un mensaje claro y la venta **no** queda marcada como facturada. Test en la Task 6.
4. **Peso escrito con coma** («0,75» kg) → se interpreta como 0,75, no como 75 ni como error. Test en la Task 3.
5. **Reiniciar la demo con el celular abierto** → el celular vuelve al estado sembrado sin quedarse pegado. La versión del estado sube también al reiniciar, nunca vuelve a 0. Test en la Task 5.

---

### Task 1: Proyecto, tipos y plata

**Files:**
- Create: el proyecto con `create-next-app`, `vitest.config.ts`, `.env.example`, `src/dominio/tipos.ts`, `src/dominio/plata.ts`
- Test: `tests/dominio/plata.test.ts`

**Interfaces:**
- Produces (`src/dominio/tipos.ts`):

```ts
export type Negocio = 'celulares' | 'licoreria' | 'minimercado' | 'discoteca'
export type Control = 'cantidad' | 'serial' | 'peso' | 'sin_inventario'
export type TarifaIva = 0 | 5 | 19
export interface Presentacion { id: string; nombre: string; factor: number; precio: number } // factor: unidades base que descuenta (Caja x12 → 12)
export interface Producto {
  id: string; negocio: Negocio; nombre: string; categoria: string
  codigoBarras?: string; control: Control; tarifaIva: TarifaIva
  presentaciones: Presentacion[]          // mínimo 1; la primera es la de venta por defecto
  stockMinimo: number
  impConsumoIlustrativo?: number          // pesos por unidad, solo licorería, solo informativo
  garantiaMeses?: number                  // solo serial
}
export interface UnidadSerial { imei: string; productoId: string; estado: 'en_stock' | 'vendido'; vendidaEn?: string }
export interface LineaCarrito { productoId: string; presentacionId: string; cantidad: number; imei?: string }
export interface LineaVenta extends LineaCarrito {
  nombre: string; precioUnitario: number; total: number; base: number; iva: number; tarifaIva: TarifaIva
  garantiaHasta?: string
}
export type MedioPago = 'efectivo' | 'tarjeta' | 'transferencia' | 'retoma'
export interface Pago { medio: MedioPago; monto: number }
export interface FacturaEmitida { numero: string; cufe: string; qrUrl: string; urlPublica: string; emitidaEn: string; simulada: boolean }
export interface Venta {
  id: string; negocio: Negocio; numero: number; fecha: string
  lineas: LineaVenta[]; pagos: Pago[]; total: number; vueltas: number
  mesaId?: string; factura?: FacturaEmitida
}
export interface Mesa { id: string; nombre: string; cuenta: LineaCarrito[]; abiertaEn?: string }
export interface EstadoNegocio {
  productos: Producto[]
  stock: Record<string, number>           // productoId → unidades base (kg si es por peso). Sin entrada para serial y sin_inventario
  seriales: UnidadSerial[]; ventas: Venta[]; mesas: Mesa[]
}
export interface EstadoDemo { version: number; negocios: Record<Negocio, EstadoNegocio>; ultimaFactura?: FacturaEmitida }
export class ErrorDemo extends Error {}
```

- Produces (`src/dominio/plata.ts`): `formatearPesos(n: number): string`, `desglosarIva(precioConIva: number, tarifa: TarifaIva): { base: number; iva: number }`, `totalLinea(precioUnitario: number, cantidad: number): number`, `calcularCambio(total: number, pagos: Pago[]): { faltan: number; vueltas: number }`

- [ ] **Step 1: Crear el proyecto**

Antes: confirmar que se está en `main` (`git branch --show-current`).

Run (en `ERP-POS/`):
`npx create-next-app@latest demo --ts --app --src-dir --tailwind --eslint --no-cache-components --import-alias "@/*" --use-npm --disable-git`

`--disable-git` porque `demo/` vive dentro de un repo que ya existe: no debe crear un git anidado.
Luego `npm i -D vitest` y `vitest.config.ts` con alias `@` → `./src`. Scripts: `"test": "vitest run"`. `engines.node: ">=20.9"`.
Expected: `npm run build` termina sin errores.

`--no-cache-components` es a propósito: con los componentes en caché, Next puede pre-renderizar como estático un `GET` que no lee la petición, y el estado de la demo tiene que leerse en vivo.

- [ ] **Step 2: Escribir los tests que fallan**

```ts
test('formatearPesos', () => {
  expect(formatearPesos(1250000)).toBe('$ 1.250.000')
  expect(formatearPesos(0)).toBe('$ 0')
})
test('desglosarIva redondea la base y el IVA completa el precio', () => {
  expect(desglosarIva(119000, 19)).toEqual({ base: 100000, iva: 19000 })
  expect(desglosarIva(10000, 19)).toEqual({ base: 8403, iva: 1597 })
  expect(desglosarIva(5000, 0)).toEqual({ base: 5000, iva: 0 })
})
test('totalLinea redondea al peso', () => {
  expect(totalLinea(6900, 0.75)).toBe(5175)
  expect(totalLinea(3333, 3)).toBe(9999)
})
test('calcularCambio', () => {
  expect(calcularCambio(50000, [{ medio: 'efectivo', monto: 100000 }])).toEqual({ faltan: 0, vueltas: 50000 })
  expect(calcularCambio(50000, [{ medio: 'tarjeta', monto: 30000 }])).toEqual({ faltan: 20000, vueltas: 0 })
})
```

`formatearPesos` puede devolver un espacio duro de `Intl`; normalízalo a espacio simple para que el test sea estable.

- [ ] **Step 3: Correr y ver que fallan.** Run: `npm test` · Expected: FAIL (módulo no existe)
- [ ] **Step 4: Implementar `tipos.ts` y `plata.ts`.** `desglosarIva`: `base = Math.round(precio / (1 + tarifa/100))`, `iva = precio - base`.
- [ ] **Step 5: Correr.** Run: `npm test` · Expected: PASS
- [ ] **Step 6: `.env.example`** con `FACTUS_MODO=simulado`, `FACTUS_URL=https://api-sandbox.factus.com.co`, `FACTUS_CLIENT_ID=`, `FACTUS_CLIENT_SECRET=`, `FACTUS_USUARIO=`, `FACTUS_CLAVE=`, `FACTUS_RANGO_ID=`. Confirmar que `.gitignore` ignora `.env*` menos `.env.example`.
- [ ] **Step 7: Excepción en `ERP-POS/CLAUDE.md`.** Agregar a «Dónde está cada cosa» la fila: `demo/` → «Demo de ventas (Next.js, datos en memoria, sin base de datos). Las reglas de "Arquitectura: lo que no se negocia" y "Pruebas obligatorias" **no** aplican aquí. Spec y plan en `docs/superpowers/` con fecha 2026-12-20». Agregar también el comando `cd demo && npm test`.
- [ ] **Step 8: Commit** (desde `ERP-POS/`)

```bash
git add demo CLAUDE.md docs/superpowers && git commit -m "chore(demo): proyecto Next.js, tipos del dominio y cálculos de plata"
```

---

### Task 2: Catálogos de ejemplo de los cuatro negocios

**Files:**
- Create: `src/dominio/semillas/celulares.ts`, `licoreria.ts`, `minimercado.ts`, `discoteca.ts`, `src/dominio/semillas/index.ts`
- Test: `tests/dominio/semillas.test.ts`

**Interfaces:**
- Consumes: tipos de la Task 1.
- Produces: `crearEstadoInicial(): EstadoDemo` (`version: 1`, cuatro negocios sembrados, ventas vacías salvo la de celulares descrita abajo).

Contenido que fija el spec (el resto, productos y precios creíbles para Colombia, a criterio):

| Negocio | Debe traer |
|---|---|
| Celulares | ≥ 4 equipos `serial` con `garantiaMeses: 12` y ≥ 3 IMEI `en_stock` cada uno; **un IMEI `vendido`** con una venta sembrada de hace 2 días (el momento estrella); ≥ 8 accesorios `cantidad` con código de barras |
| Licorería | ≥ 10 productos; ≥ 3 con presentaciones `Unidad` (factor 1) y `Caja x12` (factor 12, precio menor que 12 unidades); `impConsumoIlustrativo` en los licores; ≥ 2 con stock por debajo del mínimo |
| Minimercado | ≥ 15 productos con código de barras; ≥ 2 `peso` (precio por kg); ≥ 1 con IVA 5 y ≥ 1 con IVA 0 |
| Discoteca | ≥ 10 productos (botellas, cocteles); `Cover` como `sin_inventario`; **8 mesas** vacías (`Mesa 1`…`Mesa 8`) |

- [ ] **Step 1: Tests que fallan**

```ts
const e = crearEstadoInicial()
test('versión inicial', () => expect(e.version).toBe(1))
test('códigos de barras únicos por negocio', ...)          // sin repetidos dentro de cada negocio
test('IMEI de 15 dígitos y Luhn válido', ...)              // todos los e.negocios.celulares.seriales
test('celulares tiene un IMEI vendido con su venta', ...)  // estado 'vendido' y una venta que lo contiene
test('licorería tiene cajas de 12', ...)                   // ≥3 productos con presentación factor 12
test('minimercado tiene productos por peso', ...)          // ≥2 control 'peso'
test('discoteca tiene 8 mesas y cover sin inventario', ...)
test('todo producto cantidad o peso tiene stock sembrado', ...)
```

- [ ] **Step 2: Correr.** Run: `npm test` · Expected: FAIL
- [ ] **Step 3: Escribir las semillas y `crearEstadoInicial`.** Los IMEI se generan con dígito de Luhn calculado, no a mano.
- [ ] **Step 4: Correr.** Run: `npm test` · Expected: PASS
- [ ] **Step 5: Commit** `feat: catálogos de ejemplo de los cuatro negocios`

---

### Task 3: Buscar y cotizar el carrito

**Files:**
- Create: `src/dominio/vender.ts`
- Test: `tests/dominio/vender.test.ts`

**Interfaces:**
- Consumes: tipos, `plata.ts`, `crearEstadoInicial`.
- Produces:
  - `buscarParaVender(n: EstadoNegocio, texto: string): ResultadoBusqueda[]` con `ResultadoBusqueda = { productoId: string; presentacionId: string; imei?: string; etiqueta: string }`. Código de barras exacto → 1 resultado. IMEI exacto (15 dígitos, con o sin espacios) → 1 resultado con `imei`, aunque esté vendido (el error lo da `cotizar`). Si no, nombre que contenga el texto, sin importar mayúsculas ni tildes, máximo 8.
  - `cotizar(n: EstadoNegocio, lineas: LineaCarrito[], hoy: Date): Cotizacion` con `Cotizacion = { lineas: LineaVenta[]; total: number; errores: { indice: number; mensaje: string }[] }`.
  - `parsearCantidad(texto: string): number | null`: acepta `"0,75"`, `"0.75"`, `"2"`; devuelve `null` si no es un número positivo.

- [ ] **Step 1: Tests que fallan**

```ts
test('IMEI vendido se frena con fecha', () => {
  // con el IMEI vendido sembrado en celulares
  expect(cotizar(n, [{ productoId, presentacionId, cantidad: 1, imei }], hoy).errores[0].mensaje)
    .toMatch(/^Este IMEI ya se vendió el \d{2}\/\d{2}\/\d{4}$/)
})
test('mismo IMEI dos veces en el carrito', ...)            // mensaje 'Este IMEI ya está en el carrito'
test('caja de 12 descuenta 12 del stock disponible', ...)  // stock 20: 1 caja ok; 2 cajas → 'Solo quedan 20 unidades'
test('producto por peso', ...)                             // 0,75 kg a $ 6.900/kg → total 5175
test('sin_inventario no valida stock', ...)                // Cover
test('serial agrega garantiaHasta = hoy + garantiaMeses', ...)
test('parsearCantidad', () => {
  expect(parsearCantidad('0,75')).toBe(0.75)
  expect(parsearCantidad('0.75')).toBe(0.75)
  expect(parsearCantidad('abc')).toBeNull()
  expect(parsearCantidad('-1')).toBeNull()
})
test('buscar ignora tildes', ...)                          // 'cafe' encuentra 'Café'
```

- [ ] **Step 2: Correr.** Run: `npm test` · Expected: FAIL
- [ ] **Step 3: Implementar `vender.ts`.** Cada línea toma `precio` de su presentación y IVA del producto con `desglosarIva(total, tarifa)`. Un producto `serial` exige `imei` y cantidad 1.
- [ ] **Step 4: Correr.** Run: `npm test` · Expected: PASS
- [ ] **Step 5: Commit** `feat: búsqueda y cotización del carrito`

---

### Task 4: Registrar la venta

**Files:**
- Modify: `src/dominio/vender.ts`
- Test: `tests/dominio/registrar-venta.test.ts`

**Interfaces:**
- Consumes: `cotizar`, `calcularCambio`.
- Produces:
  - `registrarVenta(e: EstadoDemo, negocio: Negocio, entrada: { id: string; lineas: LineaCarrito[]; pagos: Pago[]; mesaId?: string }, ahora: Date): Venta`. Modifica `e` en el lugar; quien la llama le pasa un clon (Task 5).
  - `marcarFacturada(e: EstadoDemo, negocio: Negocio, ventaId: string, f: FacturaEmitida): void`, que también guarda `e.ultimaFactura = f`.

Reglas: si ya existe una venta con ese `id` en el negocio, la devuelve sin hacer nada más. Si `cotizar` trae errores, lanza `ErrorDemo` con el primero. Si `faltan > 0` → `ErrorDemo('Faltan $ X')`. Las vueltas no pueden superar lo pagado en efectivo → `ErrorDemo('Las vueltas solo pueden salir del efectivo')`. `retoma` solo se acepta en celulares. Descuenta `cantidad × factor` del stock, pasa los seriales a `vendido` con `vendidaEn` y asigna `numero` consecutivo por negocio.

- [ ] **Step 1: Tests que fallan**

```ts
test('descuenta stock y marca el serial vendido', ...)
test('mismo id dos veces → una sola venta', () => {
  const v1 = registrarVenta(e, 'celulares', entrada, ahora)
  const v2 = registrarVenta(e, 'celulares', entrada, ahora)
  expect(v2).toBe(v1)
  expect(e.negocios.celulares.ventas.filter(v => v.id === entrada.id)).toHaveLength(1)
})
test('pago insuficiente', ...)                     // lanza 'Faltan $ 20.000'
test('vueltas con tarjeta no se permiten', ...)
test('retoma fuera de celulares falla', ...)
test('consecutivo por negocio', ...)
test('marcarFacturada guarda ultimaFactura', ...)
```

- [ ] **Step 2: Correr.** Expected: FAIL
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr.** Expected: PASS
- [ ] **Step 5: Commit** `feat: registrar venta sin duplicados`

---

### Task 5: Estado compartido en el servidor y API

**Files:**
- Create: `src/servidor/almacen.ts`, `src/app/api/estado/route.ts`, `src/app/api/cotizar/route.ts`, `src/app/api/ventas/route.ts`, `src/app/api/reiniciar/route.ts`, `src/dominio/tablero.ts`
- Test: `tests/servidor/almacen.test.ts`, `tests/servidor/api.test.ts`, `tests/dominio/tablero.test.ts`

**Interfaces:**
- Produces (`almacen.ts`):
  - `leerEstado(): EstadoDemo`
  - `mutar<T>(fn: (e: EstadoDemo) => T): T`: clona con `structuredClone`, aplica `fn` al clon y, si no lanza, reemplaza el estado y sube `version` en 1. Si lanza, el estado no cambia. Guarda el estado en `globalThis.__estadoDemo` para que sobreviva a la recarga en caliente de `next dev`.
  - `reiniciar(): void`: siembra de nuevo con `version = anterior + 1`.
- Produces (`tablero.ts`): `export interface Resumen { totalVendido: number; numeroVentas: number; top: { nombre: string; unidades: number }[]; bajos: { productoId: string; nombre: string; stock: number; minimo: number }[] }` y `resumenDelDia(n: EstadoNegocio, hoy: Date): Resumen`. `top` tiene máximo 5.
- Produces (API, todas `export const dynamic = 'force-dynamic'`):
  - `GET /api/estado?negocio=X` → `200 { version, negocio: EstadoNegocio, resumen, ultimaFactura }`
  - `POST /api/cotizar { negocio, lineas }` → `200 Cotizacion`
  - `POST /api/ventas { negocio, id, lineas, pagos, mesaId? }` → `201 Venta` · `422 { error }` con `ErrorDemo`
  - `POST /api/reiniciar` → `204`
  - Negocio inválido → `400 { error: 'Negocio no existe' }`

- [ ] **Step 1: Tests que fallan**

```ts
test('mutar que lanza no cambia nada', ...)          // versión y stock iguales
test('mismo IMEI desde dos ventas distintas', () => {
  mutar(e => registrarVenta(e, 'celulares', ventaA, ahora))                   // id distinto, mismo IMEI
  expect(() => mutar(e => registrarVenta(e, 'celulares', ventaB, ahora))).toThrow(/ya se vendió/)
})
test('reiniciar sube la versión', () => {
  const antes = leerEstado().version; reiniciar()
  expect(leerEstado().version).toBe(antes + 1)
})
test('POST /api/ventas devuelve 422 con el mensaje', ...)   // importa POST y lo llama con new Request(...)
test('GET /api/estado con negocio inválido → 400', ...)
test('resumenDelDia solo cuenta ventas de hoy', ...)
```

- [ ] **Step 2: Correr.** Expected: FAIL
- [ ] **Step 3: Implementar.** Entre tests, `reiniciar()` en `beforeEach`.
- [ ] **Step 4: Correr.** Expected: PASS
- [ ] **Step 5: Commit** `feat: estado compartido en el servidor y API de venta`

---

### Task 6: Factura electrónica con Factus

**Files:**
- Create: `src/servidor/factus/proveedor.ts`, `simulado.ts`, `real.ts`, `payload.ts`, `src/app/api/factura/route.ts`
- Test: `tests/servidor/factus.test.ts`

**Interfaces:**
- Produces:
  - `interface ProveedorFactura { emitir(venta: Venta): Promise<FacturaEmitida> }`
  - `obtenerProveedor(): ProveedorFactura`: real si `FACTUS_MODO === 'real'`, si no, simulado.
  - `construirPayload(venta: Venta, rangoId?: number): object`
  - `class ErrorFactura extends Error {}`
  - `POST /api/factura { negocio, ventaId }` → `200 FacturaEmitida` · `502 { error, ultimaFactura? }` · `404` si la venta no existe.

Lo que leí en developers.factus.com.co el 2026-12-20 (Auth y Crear y validar factura): token con `POST {FACTUS_URL}/oauth/token` en form-data (`grant_type=password`, `client_id`, `client_secret`, `username`, `password`), dura 3.600 s. Factura con `POST {FACTUS_URL}/v2/bills/validate` y `Authorization: Bearer`. Campos: `reference_code`, `document` («01»), `numbering_range_id` (solo si hay varios rangos), `payment_details`, `customer`, `items` (`code_reference`, `name`, `quantity`, `price`, `unit_measure_code`, `standard_code`, `taxes`). Respuesta: `data.number`, `data.cufe`, `data.links.qr`, `data.links.public_url`.

- [ ] **Step 1: Confirmar el payload en la documentación.** Lee `https://developers.factus.com.co/facturas/crear-y-validar/` y confirma tres cosas: (a) los campos de arriba y su forma exacta; (b) si `price` va con IVA incluido o sin él; (c) los códigos de consumidor final (tipo de documento, número `222222222222`, organización y tributo). Escríbelo como comentario al inicio de `payload.ts`, con la fecha y la URL. Si algo difiere de lo de arriba, manda la documentación y los tests del Step 2 se ajustan a ella.
- [ ] **Step 2: Tests que fallan** (con `fetch` simulado por `vi.stubGlobal`)

```ts
test('payload: reference_code es el id de la venta y hay un item por línea', ...)
test('payload: consumidor final', ...)                     // los códigos confirmados en el Step 1
test('payload: licorería no incluye el impuesto al consumo', ...)
test('real: pide token una vez y lo reutiliza hasta que vence', ...)
test('real: mapea number, cufe, links.qr y links.public_url', ...)
test('real: más de 15 s → ErrorFactura("Factus no respondió a tiempo")', ...) // AbortSignal.timeout(15000), timers simulados
test('real: 4xx → ErrorFactura con el mensaje que devuelve Factus', ...)
test('simulado: simulada=true y cufe empieza por "SIMULADA-"', ...)
test('API: si falla, la venta no queda facturada y responde 502 con ultimaFactura', ...)
test('API: venta ya facturada → devuelve la misma factura sin volver a llamar a Factus', ...)
```

- [ ] **Step 3: Correr.** Expected: FAIL
- [ ] **Step 4: Implementar.** La ruta llama a `emitir` **fuera** de `mutar` (no se bloquea el estado esperando la red) y después hace `mutar(e => marcarFacturada(...))`. El simulado espera 1.200 ms para que en pantalla se vea el paso «Enviando a la DIAN…».
- [ ] **Step 5: Correr.** Expected: PASS
- [ ] **Step 6: Commit** `feat: factura electrónica con Factus y proveedor simulado`

---

### Task 7: Selector de negocio, barra superior y sincronización

**Files:**
- Create: `src/app/globals.css` (tokens), `src/app/page.tsx`, `src/app/[negocio]/layout.tsx`, `src/ui/BarraSuperior.tsx`, `src/ui/useEstadoDemo.ts`

**Interfaces:**
- Consumes: `GET /api/estado`, `POST /api/reiniciar`.
- Produces: `useEstadoDemo(negocio: Negocio): { estado: EstadoNegocio | null; resumen: Resumen | null; ultimaFactura?: FacturaEmitida; version: number; recargar(): Promise<void> }`. Consulta cada 2.000 ms y reemplaza el estado cuando `version` **cambia** (`!==`, no `>`). `recargar()` se llama justo después de cada operación propia.

Qué se ve:
- `/`: «¿Qué negocio tienes?» con cuatro tarjetas grandes (📱 Celulares, 🍾 Licorería, 🏪 Minimercado, 🎶 Discoteca). Cada una lleva a `/[negocio]/vender`.
- Barra superior en `/[negocio]/*`: el negocio actual con un menú para cambiarlo, enlaces Vender · Inventario · Lo que se le puede agregar, el rótulo «Demo — datos de ejemplo» y un menú ⋯ con «Reiniciar demo», que pide confirmación.
- `<body data-negocio>` aplica el acento.

- [ ] **Step 1: Instalar Playwright** (`npm i -D @playwright/test && npx playwright install chromium`) y crear `e2e/navegacion.spec.ts`: abre `/`, elige Licorería, ve el rótulo de demo y la URL `/licoreria/vender`; cambia a Minimercado desde la barra.
- [ ] **Step 2: Correr.** Run: `npx playwright test e2e/navegacion.spec.ts` · Expected: FAIL
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr.** Expected: PASS. Revisar contraste de los cuatro acentos (Global Constraints).
- [ ] **Step 5: Commit** `feat: selector de negocio, barra y sincronización`

---

### Task 8: Pantalla de venta y factura

**Files:**
- Create: `src/app/[negocio]/vender/page.tsx`, `src/ui/vender/Buscador.tsx`, `Carrito.tsx`, `PanelCobro.tsx`, `PanelFactura.tsx`
- Test: `e2e/vender.spec.ts`

**Interfaces:**
- Consumes: `buscarParaVender` (en el cliente, sobre el estado sincronizado), `POST /api/cotizar`, `POST /api/ventas`, `POST /api/factura`.

Qué hace:
- **Buscador** con foco al cargar. Un lector USB escribe y manda Enter, así que Enter con un resultado exacto lo agrega solo. Si es por peso, pide los kg con `parsearCantidad`.
- **Carrito**: línea con nombre, presentación (selector si hay varias: Unidad / Caja x12), cantidad, total; IMEI agrupado 2-6-6-1. Los errores de `cotizar` salen en la línea, en `peligro`. La línea recién agregada se ilumina 600 ms. En licorería, debajo de la línea: «Imp. consumo (ilustrativo, no va en la factura): $ X». En celulares, debajo de cada equipo: «Garantía hasta DD/MM/AAAA» (de `garantiaHasta`), que también sale en el resumen de la venta cobrada.
- **Cobrar** (56 px, acento): efectivo, tarjeta, transferencia y, solo en celulares, retoma, con montos. Muestra «Faltan $ X» o las vueltas. El `id` de la venta es `crypto.randomUUID()` y se genera al abrir el cobro, no al confirmarlo. El botón se deshabilita mientras la petición está en curso.
- **Factura**: tras cobrar, «Emitir factura electrónica». Muestra «Enviando a la DIAN…» y luego «Aceptada», con número, CUFE, QR (imagen de `qrUrl`) y el botón «Ver en Factus». Si es simulada, el rótulo «Factura simulada — sin conexión con Factus». Si falla: el mensaje, «Reintentar» y, si hay `ultimaFactura`, «Mostrar una factura emitida antes», con el rótulo «Ejemplo de una factura emitida antes».

- [ ] **Step 1: Escribir `e2e/vender.spec.ts`** con estos casos: (a) celulares: escribir el IMEI vendido sembrado → «Este IMEI ya se vendió el …»; (b) minimercado: agregar 3 productos por código + 0,75 kg de un producto por peso, cobrar en efectivo con vueltas, emitir factura (simulada) → «Aceptada» y CUFE `SIMULADA-…`; (c) licorería: una Caja x12, cobrar y ver que el inventario bajó 12 (por `GET /api/estado`).
- [ ] **Step 2: Correr.** Run: `npx playwright test e2e/vender.spec.ts` · Expected: FAIL
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr.** Expected: PASS
- [ ] **Step 5: Commit** `feat: pantalla de venta con cobro y factura`

---

### Task 9: Inventario en el celular y lo que se le puede agregar

**Files:**
- Create: `src/app/[negocio]/inventario/page.tsx`, `src/app/[negocio]/modulos/page.tsx`, `src/ui/QrCelular.tsx`
- Test: `e2e/celular.spec.ts`

**Interfaces:**
- Consumes: `useEstadoDemo` (con `resumen`).

Qué se ve:
- **Inventario** (pensado para 375 px de ancho, sin dejar de funcionar en escritorio): ventas de hoy (total y número), top 5, alertas de inventario bajo arriba en `aviso`, y existencias con búsqueda. Los seriales se cuentan por IMEI `en_stock`.
- En escritorio, un botón «Ver en el celular» muestra un QR (`qrcode` → `toDataURL`) con la URL absoluta de `/[negocio]/inventario`.
- **Lo que se le puede agregar**: seis tarjetas con candado y una frase cada una, «Disponible bajo pedido», sin pantallas detrás. Las seis: Fiado y cartera · Domicilios · Varias sedes · Nómina electrónica · Lectura de facturas de proveedor con IA · Tienda en línea.

- [ ] **Step 1: Escribir `e2e/celular.spec.ts`**: dos contextos de navegador, uno de escritorio y otro con el viewport de móvil en `/minimercado/inventario`. Se vende en el de escritorio y el total del de móvil cambia en **menos de 3 s**. Después se reinicia la demo desde el de escritorio y el móvil vuelve a $ 0 de ventas hoy.
- [ ] **Step 2: Correr.** Expected: FAIL
- [ ] **Step 3: Implementar.** `npm i qrcode && npm i -D @types/qrcode`.
- [ ] **Step 4: Correr.** Expected: PASS
- [ ] **Step 5: Commit** `feat: inventario en el celular y módulos por agregar`

---

### Task 10: Discoteca: cuentas por mesa

Va de último a propósito (spec §8, alcance de la v1): si se demora, no frena lo demás.

**Files:**
- Create: `src/dominio/mesas.ts`, `src/app/api/mesas/[mesaId]/route.ts`, `src/ui/vender/Mesas.tsx`
- Modify: `src/app/[negocio]/vender/page.tsx` (en discoteca muestra `Mesas` en lugar del carrito suelto)
- Test: `tests/dominio/mesas.test.ts`, `e2e/discoteca.spec.ts`

**Interfaces:**
- Produces:
  - `agregarACuenta(e: EstadoDemo, mesaId: string, linea: LineaCarrito, ahora: Date): Mesa`: valida con `cotizar` la cuenta resultante y lanza `ErrorDemo` si hay error. La primera línea fija `abiertaEn`.
  - `quitarDeCuenta(e: EstadoDemo, mesaId: string, indice: number): Mesa`
  - `POST /api/mesas/[mesaId] { accion: 'agregar' | 'quitar', linea?, indice? }` → `200 Mesa` · `422 { error }`. `params` es una `Promise` (Next 15 en adelante).
  - El cierre usa `POST /api/ventas` con `mesaId`. `registrarVenta` (Task 4) vacía la mesa y borra `abiertaEn`; si no lo hacía, se agrega aquí con su test.

Qué se ve: una cuadrícula de 8 mesas, libre u ocupada con su total y la hora de apertura. Al tocar una mesa se abre su cuenta: buscador, líneas y «Cerrar cuenta», que lleva al mismo `PanelCobro` y `PanelFactura` de la Task 8.

- [ ] **Step 1: Tests que fallan**: `agregarACuenta` no aparta stock pero falla si la cuenta pide más de lo que hay; cerrar la cuenta descuenta el stock y libera la mesa; el Cover no valida stock. E2E: abrir la Mesa 3, sumar 2 rondas en momentos distintos, cerrar, cobrar con tarjeta y ver la mesa libre.
- [ ] **Step 2: Correr.** Run: `npm test && npx playwright test e2e/discoteca.spec.ts` · Expected: FAIL
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr.** Expected: PASS
- [ ] **Step 5: Commit** `feat: discoteca con cuentas abiertas por mesa`

---

### Task 11: Despliegue en Render y factura real

**Files:**
- Create: `README.md` (cómo correr, variables, guion de la presentación), `src/servidor/factus/ejemplo-factura.json`

- [ ] **Step 1: Suite completa en local.** Run: `npm test && npx playwright test && npm run build` · Expected: todo en PASS, build sin errores.
- [ ] **Step 2: Guion de 10 minutos en el `README.md`**: selector → celulares (IMEI vendido frenado, venta con retoma) → minimercado (pasar productos, peso, factura) → mostrar el QR, el dueño abre el inventario en su celular y ve la venta llegar → licorería (caja de 12, inventario bajo) → discoteca (mesa) → lo que se le puede agregar → reiniciar. Cada paso con el código o IMEI exacto que hay que escribir.
- [ ] **Step 3 (Erick, en Render, de forma manual):** crear un *Web Service* desde el repo `eri323/ERP-POS`, rama `main`, **Root Directory `demo`**, plan **Starter**, build `npm ci && npm run build`, start `npm start`, y cargar las variables de `.env.example`. Con `FACTUS_MODO=simulado` mientras no lleguen las credenciales.
- [ ] **Step 4: Probar en Render:** abrir la URL desde el portátil y desde un celular real. Vender en uno y ver la venta en el otro en menos de 3 s.
- [ ] **Step 5 (cuando lleguen las credenciales de Factus):** `FACTUS_MODO=real` en local; emitir una factura real del sandbox; confirmar CUFE y QR. Guardar esa respuesta ya mapeada (`FacturaEmitida`) en `ejemplo-factura.json` y cargarla como `ultimaFactura` inicial en `crearEstadoInicial`, para que el plan B exista desde el arranque. No contiene secretos ni datos de personas. Después, `FACTUS_MODO=real` en Render.
- [ ] **Step 6: Ensayo completo del guion en Render**, con factura real.
- [ ] **Step 7: Commit** `docs: guion de presentación y factura de ejemplo`

> La tirilla de 80 mm (spec §8, decisiones tras la revisión) queda fuera de este plan: es opcional y
> solo entra si sobra tiempo al terminar la Task 11.
