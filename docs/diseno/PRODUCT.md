---
tags: [proyecto, erp, pos, diseño]
creado: 2026-11-21
estado: borrador para revisar
---

# Product

> [!note] Contexto de diseño
> Este archivo es el contexto estratégico que usa el diseño de las pantallas. Lo visual (tokens,
> componentes) está en [[plan-mvp]]. Lo de negocio manda desde [[modelo-de-datos]].

## Register

product

## Users

Tres personas, en este orden de importancia para el MVP:

1. **Vendedor de mostrador** de una tienda de celulares y accesorios. Rotación media a alta y
   comodidad con la tecnología variable: puede ser su primera semana. Está de pie, con el cliente
   al frente y a veces fila detrás. Atiende y cobra la misma persona. Usa un computador o portátil
   con lector de código de barras USB. Abre y cierra su propia caja.
2. **Dueño.** Carga el catálogo y las compras desde un computador, a veces el mismo de la tienda,
   fuera de la hora pico. Revisa las diferencias de caja. Paga la mensualidad.
3. **Admin de sede.** Registra compras cuando llega mercancía.

El rol `consulta` solo mira catálogo y existencias.

## Product Purpose

Que una tienda de mostrador venda, compre y cuadre caja sin cuaderno y sin errores que cuesten
plata: un IMEI vendido dos veces, una venta cobrada sin quedar registrada, una caja que no cuadra
sin saber por qué.

Cómo se mide que funciona:

- Un accesorio con código de barras se vende en menos de 10 segundos, solo con el teclado.
- Un vendedor nuevo hace su primera venta sin que nadie le explique.
- El cierre de caja dice cuánto debía haber, cuánto hay y la diferencia, sin hacer cuentas a mano.

## Brand Personality

**Sobrio, claro, confiable.** Es una herramienta de trabajo que maneja la plata de otra persona:
tiene que verse seria y no de juguete, pero sin la densidad de un software contable.

- La marca que se ve es la de la **tienda** (nombre o logo pequeño arriba). La del producto es un
  marcador fácil de cambiar, porque todavía no tiene nombre.
- La voz le habla de tú al vendedor, en español de Colombia, con verbos de mostrador: vender,
  cobrar, abrir caja, contar, dar vueltas. No usa palabras del sistema como "transacción",
  "sesión", "registro" ni "entidad".
- Cada error dice qué pasó y qué hacer ahora.

## Anti-references

- **Siigo, World Office y los ERP contables:** menús de veinte opciones, tablas con todo, formularios
  de treinta campos. El vendedor no necesita ver lo que no va a usar.
- **POS de juguete:** colores de caramelo, ilustraciones, mascotas, botones de colores distintos
  por categoría.
- **La plantilla de tablero SaaS:** tarjetas con números grandes, degradados y gráficas de adorno
  en la pantalla de inicio.
- **El POS "de tablet primero"** cuando el aparato real es un portátil con teclado: rejillas de
  fotos de productos que obligan a usar el mouse.

## Design Principles

1. **El teclado nunca se pierde.** En el POS el cursor siempre está donde va el próximo escaneo.
   Nada le roba el foco al buscador sin que el vendedor lo pida, y todo se puede hacer sin mouse.
2. **Lo que se ve es lo que dijo la base.** Los precios, el stock y los totales que se muestran
   vienen de las funciones de Postgres. La pantalla nunca promete algo que la base no confirmó, y
   cuando duda (sin conexión, respuesta pendiente) lo dice.
3. **Se aprende mirando.** Los atajos se ven en los botones. Los estados vacíos enseñan el
   siguiente paso. No hay nada escondido que haya que saber.
4. **La plata no tiene ambigüedad.** Cifras grandes, alineadas, en pesos colombianos sin
   decimales. Un faltante dice "faltan" con palabra y signo, no solo en rojo.
5. **Bloquear sin dejar encerrado.** Cuando algo no se puede (caja cerrada, tienda restringida,
   sin internet), la pantalla dice por qué y qué sí se puede hacer, como cerrar la caja abierta.

## Accessibility

- WCAG 2.2 AA: contraste de texto 4,5:1 y de bordes de controles 3:1.
- Foco visible siempre: es una interfaz de teclado.
- `prefers-reduced-motion` respetado. El movimiento es mínimo de todas formas.
- Los cambios del carrito y los errores se anuncian a lectores de pantalla (`aria-live`).
- Ningún estado se comunica solo con color.
- En tablet, áreas de toque de 44 px como mínimo.
