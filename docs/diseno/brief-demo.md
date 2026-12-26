---
tags: [proyecto, erp, pos, diseño, demo]
creado: 2026-12-26
estado: vigente para demo/
---

# Brief de la demo

> [!summary]
> Guía el diseño de `demo/`. No cambia el producto real: lo de la base manda desde
> [[modelo-de-datos]] y los principios de uso desde [[PRODUCT]].

## Objetivo

Que en dos minutos se entienda que un solo sistema sirve para negocios muy distintos. Es para ver y
ajustar la experiencia, no para vender: todo vive en memoria.

## Interfaz

- **La barra de arriba es el aviso del local.** Cada negocio tiene su color y su nombre en grande.
- **La discoteca va en oscuro** porque se atiende a oscuras. Las tiendas siguen en claro, como dice
  [[plan-mvp]]: mostrador con luz fuerte.
- **El total es un visor de registradora**: fondo oscuro y cifra grande, para que el cliente lo lea
  desde el otro lado.
- **La venta termina en una tirilla**, y la misma tirilla es el detalle en Ventas.
- Una familia, Archivo: ancha en los avisos y angosta en las cifras. Monoespaciada para códigos y tirilla.

## Uso

- El cursor siempre está donde va el próximo escaneo.
- Venta exacta solo con teclado: escanear, `F2`, `Enter`, `Enter`.
- El carrito no se pierde al pasar a otra pantalla.
- Cada error dice qué pasó y qué hacer.

## Movimiento

Una animación solo existe si dice qué cambió. Ninguna bloquea el teclado ni el clic, y todas se
apagan con `prefers-reduced-motion`.

| Qué | Duración | Qué dice |
|---|---|---|
| Local elegido que se vuelve la barra | 320 ms | Entraste a este negocio |
| Línea nueva del carrito | 900 ms de brillo, sin moverse | Esto fue lo que entró |
| Dígitos del total que cambiaron | 180 ms | Subió en miles o en millones |
| Tirilla saliendo | 650 ms | La venta quedó |
| Sello SIMULADA o ANULADA | 220 ms | Cambió el estado del papel |

## Módulos

| Módulo | Por qué está |
|---|---|
| Vender, Inventario, Mesas | Ya estaban |
| Caja | Sin cuadre no hay confianza en la plata; es una de las medidas de éxito de [[PRODUCT]] |
| Ventas con anulación | Faltaba ver y corregir lo vendido. Nada se borra |
| Fiado | [[revision-por-tipo-de-tienda]] dice que un minimercado no puede trabajar sin él |
| Retoma | Ya estaba, ahora como módulo opcional |

La lista de 21 módulos «bajo pedido» se cambió por tres grupos: lo que funciona, lo simulado y lo que
falta en cada negocio.

> [!warning] Mesas no está en el modelo de datos
> La demo la muestra, pero [[modelo-de-datos]] no la contempla. Hay que decidir si la discoteca
> entra en el producto antes de prometerla.
