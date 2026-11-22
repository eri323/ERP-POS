---
tags: [proyecto, erp, pos, diseño, wireframes]
creado: 2026-11-21
estado: borrador para revisar
---

# Wireframes del MVP

> [!note]
> Pensados para un portátil de 1366×768, la pantalla más común en las tiendas. Los estados y el
> porqué de cada decisión están en [[plan-mvp]]. `[Ctrl+Enter]` es una tecla dibujada en el botón.

---

## 1. POS: vendiendo

El carrito ocupa el ancho a la izquierda; el total y el cobro van en un panel fijo a la derecha
(unos 400 px). Sin rejilla de fotos: el vendedor escanea o escribe.

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ CeluMundo        Vender   Caja   Productos   Compras        Caja 1 abierta · Laura ▾    │
├──────────────────────────────────────────────────────────────┬───────────────────────────┤
│ ┌──────────────────────────────────────────────────────────┐ │ Cliente                   │
│ │ ⌕  Escanea o escribe el nombre                     Enter │ │ Consumidor final  Cambiar │
│ └──────────────────────────────────────────────────────────┘ │                           │
│                                                              │ 3 productos               │
│  Producto                          Cant.   Precio     Total  │ Descuento        − 5.000  │
│  ──────────────────────────────────────────────────────────  │                           │
│  Cargador 20W USB-C                  1    35.000    35.000   │ Total                     │
│  CG-20W                                                      │ $ 450.000                 │
│  ──────────────────────────────────────────────────────────  │                           │
│  Vidrio templado iPhone 13           2    15.000    25.000   │                           │
│  VT-IP13 · descuento 5.000                                   │                           │
│  ──────────────────────────────────────────────────────────  │                           │
│ ░Xiaomi Redmi 13 128 GB              1   390.000   390.000░  │                           │
│ ░IMEI 35 209900 176148 1                                   ░ │                           │
│  ──────────────────────────────────────────────────────────  │ ┌───────────────────────┐ │
│                                                              │ │ Cobrar $ 450.000      │ │
│                                                              │ │          [Ctrl+Enter] │ │
│  ↑ seleccionar línea   + − cantidad   Supr quitar            │ └───────────────────────┘ │
└──────────────────────────────────────────────────────────────┴───────────────────────────┘
  ░ = línea recién agregada (acento-suave, se apaga en 600 ms)
```

- Los atajos se ven siempre al pie del carrito, en `texto-2`. No hay ayuda escondida.
- El código o el IMEI va debajo del nombre, en monoespaciada y en `texto-2`.
- La columna del total va alineada a la derecha, con cifras tabulares.

### 1a. Producto con IMEI recién escaneado (falta el IMEI)

Se escaneó el código de la caja del equipo. El foco pasa al IMEI de esa línea.

```
│  Samsung Galaxy A15 128 GB           1   620.000   620.000   │
│  ┌─────────────────────────────────────────────┐             │
│  │ Escanea el IMEI del equipo                   │  Esc quitar │
│  └─────────────────────────────────────────────┘             │
│    Disponibles en esta sede (3)                              │
│    › 35 441208 902117 6     entró 2 dic                      │
│      35 441208 902355 2     entró 2 dic                      │
│      35 441208 903001 9     entró 28 nov                     │
```

Si se escanea el IMEI directamente, sin la caja, la línea entra completa de una vez.

### 1b. Carrito vacío

```
├──────────────────────────────────────────────────────────────┬───────────────────────────┤
│ ┌──────────────────────────────────────────────────────────┐ │ Cliente                   │
│ │ ⌕  Escanea o escribe el nombre                     Enter │ │ Consumidor final          │
│ └──────────────────────────────────────────────────────────┘ │                           │
│                                                              │ Total                     │
│                                                              │ $ 0                       │
│        ▥  Escanea un producto o escribe su nombre.           │                           │
│           Los equipos se pueden escanear por su IMEI.        │                           │
│                                                              │                           │
│                                                              │ (Cobrar deshabilitado)    │
│  Última venta: 000123 · 10:42 · $ 85.000    Reimprimir [Ctrl+P]                          │
```

### 1c. Error en una línea (viene de la base)

```
│  Funda silicona A15                  3    12.000    36.000   │
│  ⚠ Solo quedan 2 en esta sede.   [Dejar 2]   [Quitar]        │
```

El error vive en la línea, con ícono, texto y salida. Cobrar se deshabilita y dice al lado:
"Corrige la línea marcada".

## 2. POS: cobrando

El mismo panel derecho cambia de paso. El carrito queda visible y atenuado a la izquierda, para que
el vendedor le pueda mostrar al cliente qué está pagando.

```
                                                               ┌───────────────────────────┐
                                                               │ ← Volver al carrito  Esc  │
                                                               │                           │
                                                               │ Total                     │
                                                               │ $ 450.000                 │
                                                               │                           │
                                                               │ Medio de pago             │
                                                               │ (•) Efectivo  ( ) Tarjeta │
                                                               │ ( ) Transferencia         │
                                                               │ ( ) Nequi  ( ) Daviplata  │
                                                               │                           │
                                                               │ Recibido                  │
                                                               │ ┌───────────────────────┐ │
                                                               │ │ $ 500.000             │ │
                                                               │ └───────────────────────┘ │
                                                               │ [Exacto] [460.000] [500.000]
                                                               │                           │
                                                               │ Vueltas                   │
                                                               │ $ 50.000                  │
                                                               │                           │
                                                               │ + Otro medio de pago      │
                                                               │ ┌───────────────────────┐ │
                                                               │ │ Cobrar $ 450.000      │ │
                                                               │ │          [Ctrl+Enter] │ │
                                                               │ └───────────────────────┘ │
                                                               └───────────────────────────┘
```

Pago dividido (tarjeta + efectivo):

```
│ Tarjeta               $ 300.000  ✕  │
│ Efectivo              $ 150.000  ✕  │
│ ─────────────────────────────────── │
│ Cuadra                              │
```

Si falta: "Faltan $ 50.000" en `peligro`, y Cobrar deshabilitado con ese texto al lado.

### 2a. Cobrado

```
│ ┌───────────────────────────────┐ │   fondo exito-suave
│ │ ✓ Cobrado. Venta 000124        │ │
│ │                                │ │
│ │ Vueltas                        │ │
│ │ $ 50.000                       │ │
│ │                                │ │
│ │ Reimprimir [Ctrl+P]            │ │
│ └───────────────────────────────┘ │
│ Escanea el siguiente producto     │
│ para empezar otra venta.          │
```

### 2b. Corte de conexión al cobrar

```
│ ┌───────────────────────────────┐ │   fondo aviso-suave
│ │ Se cortó la conexión mientras │ │
│ │ se guardaba la venta.         │ │
│ │                               │ │
│ │ No la vuelvas a cobrar:       │ │
│ │ estamos revisando si quedó    │ │
│ │ registrada.                   │ │
│ │ ◌ Revisando…                  │ │
│ └───────────────────────────────┘ │
```

## 3. POS bloqueado

### 3a. Sin caja abierta

```
├──────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                          │
│          Para vender, abre la caja.                                                      │
│          ¿Con cuánta plata en efectivo empiezas?                                         │
│                                                                                          │
│          Base en efectivo                                                                │
│          ┌──────────────────────┐                                                        │
│          │ $ 100.000            │   [ Abrir caja ]                                       │
│          └──────────────────────┘                                                        │
│          La última caja se cerró con $ 100.000 en efectivo.                              │
```

### 3b. Tienda restringida, con caja abierta (vendedor)

```
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ ■ La tienda no puede vender en este momento. Avísale al dueño.                           │ peligro-suave
├──────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                          │
│          Tienes la Caja 1 abierta desde las 8:02 a. m.                                   │
│          Puedes cerrarla ahora para dejar cuadrado el turno.                             │
│                                                                                          │
│          [ Cerrar caja ]                                                                 │
```

### 3c. Sin conexión mientras se vende

```
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ ▲ Sin conexión. Revisa el módem. El carrito se guarda mientras vuelve.                   │ aviso-suave
├──────────────────────────────────────────────────────────────┬───────────────────────────┤
│  ...                                                         │                           │
│  7701234567890                       1         ···       ··· │ Cobrar deshabilitado      │
│  esperando conexión                                          │ Sin conexión: no se puede │
│                                                              │ cobrar todavía.           │
```

## 4. Caja: cerrar

### 4a. Paso 1, contar (cierre ciego)

```
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  Cerrar Caja 1 · abierta por Laura a las 8:02 a. m.                                      │
│                                                                                          │
│  1 Contar  ›  2 Revisar y cerrar                                                         │
│                                                                                          │
│  ¿Cuánto efectivo hay en la caja?                                                        │
│  Cuenta todo, incluida la base.                                                          │
│                                                                                          │
│  Efectivo contado                                                                        │
│  ┌──────────────────────┐                                                                │
│  │ $ 1.288.000          │                                                                │
│  └──────────────────────┘                                                                │
│                                                                                          │
│  ▾ Contar por billetes y monedas                                                         │
│      Billete      Cuántos      Suma                                                      │
│      100.000      [  8 ]       800.000                                                   │
│       50.000      [  6 ]       300.000                                                   │
│       20.000      [  7 ]       140.000                                                   │
│       10.000      [  3 ]        30.000                                                   │
│        5.000      [  2 ]        10.000                                                   │
│        2.000      [  3 ]         6.000                                                   │
│      Monedas      1.000 [ 1 ]  500 [ 2 ]  200 [ 0 ]  100 [ 0 ]  50 [ 0 ]                 │
│                   Total por billetes y monedas      1.288.000  → pasa al campo de arriba │
│                                                                                          │
│  [ Seguir ]                                                                              │
```

### 4b. Paso 2, revisar y cerrar

```
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  1 Contar  ›  2 Revisar y cerrar                                                         │
│                                                                                          │
│  Efectivo                                                                                │
│    Base inicial                              100.000                                     │
│    Ventas en efectivo                      1.200.000                                     │
│    Debería haber                           1.300.000                                     │
│    Contaste                                1.288.000                                     │
│    ──────────────────────────────────────────────────                                    │
│    ✕ Faltan $ 12.000                                         (peligro)                   │
│                                                                                          │
│    ¿Sabes por qué? (opcional)                                                            │
│    ┌───────────────────────────────────────────────┐                                     │
│    │                                               │                                     │
│    └───────────────────────────────────────────────┘                                     │
│                                                                                          │
│  Otros medios, para que los revises con el datáfono y el celular                         │
│    Tarjeta 640.000 · Transferencia 120.000 · Nequi 310.000 · Daviplata 0                 │
│                                                                                          │
│  23 ventas · 1 anulada                                                                   │
│                                                                                          │
│  [ Volver a contar ]                              [ Cerrar caja ]                        │
```

Los otros medios van en una línea: son informativos y no se arquean. Si cuadra, la línea de
diferencia dice "✓ Cuadra" en `exito`.

## 5. Compra con IMEI

```
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  Nueva compra                                                                            │
│  Proveedor [ Distribuidora Movil SAS ▾ ]   Factura [ FE-4410 ]   Fecha [ 2 dic 2026 ]    │
│  ¿Cómo se pagó?  ( ) Con plata de la caja  (•) Por fuera de la caja  ( ) A crédito       │
│                                                                                          │
│  ┌──────────────────────────────────────────────────────────┐                            │
│  │ ⌕  Escanea o busca el producto que llegó                 │                            │
│  └──────────────────────────────────────────────────────────┘                            │
│                                                                                          │
│  Cargador 20W USB-C        Cantidad [ 20 ]   Costo por unidad, con IVA [ 14.000 ]  280.000│
│  ──────────────────────────────────────────────────────────────────────────────────────  │
│  Xiaomi Redmi 13 128 GB    3 IMEI escaneados  Costo por unidad, con IVA [ 310.000 ] 930.000│
│    ┌───────────────────────────────────┐                                                 │
│    │ Escanea el siguiente IMEI          │                                                │
│    └───────────────────────────────────┘                                                 │
│    35 209900 176148 1   ✕                                                                │
│    35 209900 176202 6   ✕                                                                │
│    35 209900 176311 5   ✕                                                                │
│    35 209900 176148 1   ⚠ Repetido en esta compra, no se sumó                            │
│  ──────────────────────────────────────────────────────────────────────────────────────  │
│                                                                                          │
│  Total de la factura del proveedor (opcional) [ 1.210.000 ]                              │
│  Suma de las líneas                                1.210.000   ✓ Coincide                │
│                                                                                          │
│                                                               [ Registrar compra ]       │
```

## 6. Tirilla de 80 mm

Unos 42 caracteres por línea con letra de 12 px.

```
        [logo de una tinta]
          CELUMUNDO
      NIT 1.234.567-8
   Cra. 7 # 12-34, Local 105
      Tel. 300 123 4567

COMPROBANTE DE VENTA
No es factura electrónica.
------------------------------------------
Venta 000124          2 dic 2026  10:58
Vendió: Laura
Cliente: Consumidor final
------------------------------------------
Cargador 20W USB-C
  1 x 35.000                      35.000
Vidrio templado iPhone 13
  2 x 15.000                      30.000
  Descuento                       -5.000
Xiaomi Redmi 13 128 GB
  IMEI 35 209900 176148 1
  1 x 390.000                    390.000
------------------------------------------
TOTAL                            450.000
Efectivo                         500.000
Vueltas                           50.000
------------------------------------------
     Gracias por su compra.
```

La garantía no va en la tirilla todavía: el módulo es de la fase 3. Cuando entre, cada equipo
llevará "Garantía hasta: ...".

## 7. Comportamiento en tablet (secundario)

Entre 768 y 1023 px el panel derecho pasa a una barra fija abajo con el total y Cobrar. Al tocar
Cobrar, el panel de cobro sube y ocupa la mitad inferior. Los controles miden 44 px. En celular
no se optimiza el POS; la pantalla apila todo sin romperse.
