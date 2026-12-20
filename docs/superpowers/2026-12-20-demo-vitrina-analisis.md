# Demo vitrina: análisis de cierre (2026-12-20)

Rama `main` de `eri323/ERP-POS` (pública), último commit `b9dc277`. Código en `demo/`.
Cómo correrla, desplegarla y el guion de 10 minutos: `demo/README.md`.

## Qué quedó

| Pantalla | Qué muestra |
|---|---|
| Inicio | Cuatro negocios (teclas `1` a `4`), cada uno con su color |
| Vender (celulares, licorería, minimercado) | Lector y búsqueda con Enter, IMEI agrupado y frenado si ya se vendió, garantía, venta por peso con coma, presentaciones (botella, six-pack, caja), cobro con `F2`, vueltas en grande, pago dividido, retoma |
| Factura | «Enviando a la DIAN…», número, CUFE, QR, «Ver en Factus»; modo simulado rotulado; «Reintentar» y «Mostrar una factura emitida antes» |
| Discoteca | Plano de 8 mesas con total y hora; rondas que validan inventario; «Cerrar cuenta» lleva al mismo cobro y factura |
| Inventario | Vendido hoy en vivo (cada 2 s), lo más vendido, «Por acabarse», existencias con búsqueda, QR para abrirlo en el celular |
| Lo que se le puede agregar | Seis módulos «Disponible bajo pedido» |

## Cómo se probó

- 99 pruebas de dominio y API (Vitest), todas en verde.
- 17 flujos de punta a punta en Chromium (Playwright), todos en verde. Incluyen la venta que llega al celular en menos de 3 s y cada paso del guion.
- `npm run build` sin errores. `tsc` sin errores.
- Revisión final de toda la rama con un revisor nuevo: sin críticos, 2 importantes (corregidos con prueba que falló primero), 10 menores (diferidos, abajo).
- **No probado:** la factura real contra Factus (no hay credenciales) ni el despliegue en Render.

## Lo que te toca

1. **Render:** Web Service desde `eri323/ERP-POS`, rama `main`, Root Directory `demo`, plan Starter, build `npm ci && npm run build`, start `npm start`, **una sola instancia**, `FACTUS_MODO=simulado` por ahora.
2. **Factus:** pedir las credenciales del sandbox (WhatsApp). Preguntar si su API emite **documento equivalente POS electrónico**; hoy la demo emite factura de venta (`01`) a consumidor final.
3. **Primera factura real:** en local con `FACTUS_MODO=real`. Si sale, guardar esa respuesta en `demo/src/servidor/factus/ejemplo-factura.json` para tener el plan B desde el arranque (pídemelo y lo conecto).
4. **Ensayo completo** del guion en Render, con un celular real, antes de la primera cita.

## Riesgos, del más grave al menos

1. **La factura real nunca se ha emitido.** El JSON sigue la documentación, pero hay supuestos sin verificar: precios sin IVA con 2 decimales mientras el pago va en pesos enteros (Factus puede rechazar por centavos), unidad `94` también para kilos, consumidor final `22222222222`. Si falla delante del cliente, la pantalla lo dice y ofrece reintentar, pero queda mal. Mitigación: el paso 3 de arriba, antes de cualquier presentación.
2. **El estado vive en memoria.** Cada despliegue o reinicio de Render la vuelve a cero, y dos instancias la parten en dos. Para una demo está bien; para un piloto con un cliente real, no.
3. **Cualquiera con la URL puede reiniciar la demo o emitir facturas.** El QR le entrega esa URL al dueño de la tienda, y en el celular la barra tiene el menú «Reiniciar demo». Con `FACTUS_MODO=real` también podría gastar numeración del sandbox.
4. **Inventario por mesa no se aparta.** Si dos mesas piden la última botella, la segunda no puede cerrar la cuenta hasta quitarla. En una discoteca real eso pasa.
5. **No hay historial de ventas.** El spec (§6.3) dice que la venta queda «marcada como facturada en el historial»; esa pantalla no existe. El guion no la usa.

## Una alternativa que no consideraste

**Presentar desde el portátil, sin Render.** `npm run build && npm start` en el portátil y el celular conectado a su punto de acceso (hotspot). Gana: cero costo, cero arranque en frío, no depende del Wi-Fi del local ni de un despliegue que borre el estado. Pierde: el link no queda para que el dueño lo vuelva a abrir después, y Factus sigue necesitando internet. Para las primeras citas puede ser más seguro; Render sirve cuando quieras dejarle el link al cliente.

## Decisiones que tomé por ti

| Decisión | Por qué | Qué cuesta si estuvo mal |
|---|---|---|
| Trabajar directo en `main` | Lo pediste | Commits sin PR |
| `registrarVenta` vacía la mesa desde la Task 4 | No reabrir la función en la Task 10 | Nada |
| Precio por unidad sin IVA con 2 decimales | Lo exige la documentación de Factus | Diferencia de centavos con el total |
| Consumidor final `13` / `22222222222` | Ejemplo oficial de Factus | Rechazo visible si la DIAN pide otro |
| Medios: efectivo `10`, tarjeta `48` (crédito), transferencia `47`, retoma `ZZZ`; efectivo neto de vueltas | No hay código genérico de tarjeta | Una tarjeta débito se reporta como crédito |
| IVA 0 % enviado como tarifa `0.00` sin marcar excluido | Simplicidad | Excluidos reportados como exentos |
| Unidad `94` para todo, incluidos kilos | No leí la tabla de unidades | Unidad errónea en productos por peso |
| `reference_code` corto: `<NEG>-<número>-<8 caracteres del id>` | Largo máximo desconocido | Nada |
| Mensaje de error de Factus: `message`, luego `data.errors`, luego «Factus respondió <código>» | La forma del error no está documentada | Mensaje genérico |
| Límite de espera propio en vez de `AbortSignal.timeout` | Se puede probar con relojes simulados | Nada |
| Color del negocio en un `div` del layout, no en `<body>` | El layout raíz no sabe el negocio | Nada |
| Iconos SVG (lucide) en vez de emoji | Regla de ui-ux-pro-max | Nada |
| El carrito se calcula en el navegador; el servidor valida otra vez al cobrar | Respuesta inmediata al escanear | Con 2 s de atraso, el error sale al confirmar y no antes |
| Archivo `lineas.ts` en vez de `carrito.ts` | Windows no distingue `Carrito.tsx` de `carrito.ts` | Nada |
| Módulos como lista y no como seis tarjetas iguales | impeccable prohíbe la grilla de tarjetas idénticas | Nada |
| `e2e/capturas.spec.ts` queda en el repo, apagado salvo `CAPTURAS=1` | Sirve para revisar el diseño | Nada |
| En una mesa, el mismo producto suma en la misma línea | Cuenta más legible | No se ve qué se pidió en cada ronda |
| En una mesa no hay +/-; se agrega o se quita la línea | Un endpoint menos | Corregir una cantidad pide quitar y volver a agregar |
| La discoteca no tiene venta rápida sin mesa (cover en la puerta) | El plan no la pide | Si quieres mostrarla, falta |
| Render, credenciales, factura de ejemplo y ensayo quedan documentados, no hechos | Dependen de tu cuenta y de credenciales que no han llegado | El plan B de factura real no existe todavía |
| Sin pantalla de historial | El guion no la usa | No puedes mostrar ventas pasadas ni facturar una venta vieja |
| Inventario por mesa validado, no apartado | Así lo decía el plan | La segunda mesa que pide la última botella no puede cerrar |

## Corregido tras la revisión final

- **Cerrar una mesa con una copia vieja de la cuenta** cobraba de menos (si otro equipo había sumado algo) o dos veces (si otro equipo ya la había cerrado). Ahora el servidor cobra su propia cuenta y frena con «La cuenta cambió, revísala» o «Esta mesa ya se cerró».
- **El límite de 15 s de Factus** no cubría el token ni la lectura de la respuesta: una respuesta colgada dejaba «Enviando a la DIAN…» para siempre. Ahora un solo límite cubre todo.

## Menores diferidos

1. «Cerrar cuenta» queda habilitado aunque una línea tenga error de inventario.
2. Quitar una línea de una mesa usa su posición; si otro equipo quitó una anterior, se borra la equivocada.
3. Si Factus acepta después del corte de 15 s, el reintento manda el mismo `reference_code` y puede chocar como duplicado (no verificado con Factus).
4. Reiniciar la demo con una factura en curso muestra «No se pudo conectar con Factus» aunque Factus la haya aceptado.
5. Respuestas del sondeo que llegan fuera de orden pueden mostrar una versión vieja por 2 s.
6. El resaltado de «Vendido hoy» salta también con ventas de otros negocios.
7. `src/servidor/` no tiene `import 'server-only'` como seguro contra importarlo desde el cliente.
8. `/api/reiniciar` y `/api/factura` no tienen protección (ver riesgo 3).
9. El servidor no valida el tipo de los montos de pago (solo afecta peticiones hechas a mano).
10. No hay pantalla de historial (ver riesgo 5).
