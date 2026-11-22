---
tags: [proyecto, erp, pos, diseño]
creado: 2026-11-21
estado: aprobado (enfoque B, 2026-11-21)
---

# Orden de construcción del MVP

> [!summary]
> **Qué** se construye está en [[modelo-de-datos]] (v2). Este documento fija **en qué orden**:
> primero la base multiempresa, luego una venta completa de punta a punta, y después se amplía
> sobre algo que ya funciona.

## Por qué este orden

El riesgo más grande del proyecto no es técnico: es pasar meses construyendo sin que una tienda
real lo vea. El orden busca tener algo que se pueda mostrar en pocas semanas, sin saltarse lo que
no se negocia (aislamiento entre empresas).

## Objetivos

- Una tienda puede crear un producto, comprarlo, abrir caja, venderlo y cerrar caja, en una sede.
- Cada paso queda cubierto por los tests de aislamiento (empresa A contra B) y por el test que
  falla si una tabla no tiene RLS.
- Las reglas viven en funciones de Postgres desde la primera venta, no en la pantalla.

## Fuera del MVP

Fiado, facturación electrónica, pantallas de variantes y de lotes, distribuidora, IA para
facturas, pantalla de administración de plataforma (los pagos de suscripción se registran a mano).

## Anti-objetivos

- Que algún cálculo de precio, stock o caja quede en el navegador "por ahora".
- Una tabla creada sin RLS "para probar".
- Pantallas adelantadas con datos de mentira que obliguen a reescribir la base.

## Enfoques considerados

| Enfoque | Qué es | Por qué no / por qué sí |
|---|---|---|
| A. Por capas | Todo el esquema y las funciones, después todas las pantallas | Semanas sin nada que mostrar; los errores de diseño salen tarde |
| **B. Venta completa primero** | Base multiempresa → camino mínimo de venta → ampliar | **Elegido.** Muestra algo pronto y cada paso se apoya en uno probado. Costo: volver a tocar funciones (p. ej. `registrar_venta` al meter seriales) |
| C. Por pantallas | POS con datos falsos, la base detrás | Rompe la regla de que las reglas viven en Postgres |

## Fases

1. **Base multiempresa.** *(Hecha 2026-11-21.)* `planes`, `suscripciones`, `empresa_modulos`, `empresas`, `sedes`,
   `perfiles`, `membresias`, `membresia_sedes`, `empresa_actual()`, `empresa_puede_operar()`,
   `estado_suscripcion()`. RLS en todo. Tests: aislamiento A/B, sede A1 contra A2, tabla sin RLS,
   el usuario no puede editar su rol.
2. **Camino mínimo de venta**, una sede, productos por cantidad: `impuestos`, catálogo
   (`categorias`, `marcas`, `productos`, `variantes`, `presentaciones`, `codigos_barras`), precios
   (`listas_precios`, `precios`, `precio_para`), `proveedores`, `registrar_compra`, inventario
   (libro + `stock_actual` + costo promedio), `clientes` con "Consumidor final", caja
   (`abrir_caja`, `cerrar_caja`, `movimientos_caja`), `consecutivos`, `registrar_venta`,
   `anular_venta`. Pantallas: login, catálogo, compra, POS, caja.
   **Incluye seriales** (*decidido 2026-11-21, criterio de Claude delegado por el dueño*):
   `unidades_serial`, captura de IMEI en la compra y selección del IMEI en la venta. Razón: el
   cliente que mejor encaja es la tienda de celulares, y un POS sin IMEI no le sirve como demo.
   Costo: la fase 2 crece. Traslados, retomas y garantías siguen en la fase 3.
   **También entran** (*decidido 2026-11-21*): `cotizar_carrito`, `buscar_para_vender`,
   `registrar_movimiento_caja` con su pantalla, e importación de productos desde CSV. Diseño de
   pantallas en `docs/diseno/`.
3. **Ampliación**, en este orden salvo que una tienda pida otro: varias sedes y
   traslados → devoluciones y vales → retomas → garantías → reportes básicos → auditoría completa.

## Decisiones de herramientas (llamadas mías, corregibles)

- Supabase local con la CLI (`npx supabase`) mientras no haya proyecto en la nube. El proyecto en la
  nube (São Paulo) se crea cuando se libere el cupo del plan gratis.
- Migraciones en SQL en `supabase/migrations/`.
- Tests de la base con pgTAP (`supabase test db`).
- Next.js + TypeScript (React) para las pantallas; Vitest para los cálculos puros.
- Un solo repo: la app y `supabase/` juntos.

## Lo que queda al constructor

Nombres de índices, el detalle de cada `CHECK`, la estructura de carpetas de la app y el diseño de
las pantallas (este último se conversa aparte antes de la fase 2).
