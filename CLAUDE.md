# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado del proyecto

**Fase 1 en marcha: base de datos multiempresa en Supabase local.** Comandos (Docker corriendo):

- `npx supabase start`: levanta Supabase local.
- `npm run db:reset`: aplica migraciones y el seed (`supabase/seed.sql`, con el esquema `pruebas`).
- `npm run db:test`: corre todos los tests pgTAP de `supabase/tests/database/`.
- `npx supabase test db supabase/tests/database/010_aislamiento.test.sql`: un solo archivo de test.

`.claude/verify-cmd` contiene `npm run db:test`.

ERP con POS integrado para **tiendas de mostrador**, como producto propio para venderle a varios
negocios. Es multitenant: una sola base de datos para todas las empresas. Es un proyecto aparte de
Tecnomora; lo de Tecnomora se acuerda por separado antes de empezar.

## Dónde está cada cosa

| Archivo | Qué es |
|---|---|
| `ERP POS.md` | Nota de origen (Obsidian): de dónde sale la idea, la conversación, las decisiones de producto y el alcance de la v1. Es historia: no la reescribas para reflejar decisiones nuevas |
| `docs/modelo-de-datos.md` | **Modelo de datos vigente (v2).** Manda sobre la sección 6 de la nota. Cada decisión nueva se registra aquí, con fecha, en la sección 17 |
| `demo/` | **Demo de ventas** (Next.js, estado en memoria del servidor, sin base de datos). Las reglas de «Arquitectura: lo que no se negocia» y «Pruebas obligatorias» **no** aplican aquí. Spec y plan en `docs/superpowers/` con fecha 2026-12-20. Comandos: `cd demo && npm test` (Vitest), `npx playwright test` (E2E), `npm run dev` |

Las notas usan sintaxis de Obsidian (`[[enlaces]]`, callouts `> [!note]`, frontmatter). Respétala.

## Stack previsto

Next.js + TypeScript + Supabase (Postgres). Facturación electrónica por API de Factus, en la fase
final.

Hosting propuesto, sin cerrar: Supabase Pro + Vercel Pro, los dos en São Paulo, y planes gratis
mientras no haya un cliente que pague. Descartados: hosting compartido (MySQL sin RLS) y Supabase
autoalojado (backups y seguridad quedarían a mano).

## Arquitectura: lo que no se negocia

Estas reglas salen de `docs/modelo-de-datos.md` (sección 0). Si un cambio las rompe, detente y
pregunta.

- **Aislamiento por empresa en la base, no en la app.** `empresa_id NOT NULL` en todas las tablas,
  hijas incluidas. RLS activa en todas. Claves foráneas compuestas `(empresa_id, x_id)`.
- **La empresa sale de `empresa_actual()`**, que la lee de `membresias` con `auth.uid()`. **Nunca**
  del request ni de un parámetro del navegador.
- **Lo que mueve plata o inventario vive en funciones de Postgres que hacen todo o nada**
  (`registrar_venta`, `registrar_compra`, `anular_venta`, traslados, caja). TypeScript solo para
  cálculos puros con tests.
- **Libros de movimientos:** `movimientos_inventario`, `movimientos_caja` y `auditoria` solo
  aceptan `INSERT`, y solo desde esas funciones. El saldo se reconstruye sumando el libro.
- **Nada se borra, se anula**, con motivo y usuario.
- **Plata y cantidades en `numeric`.** IDs `uuid`.
- **El producto describe, la variante se vende.** Stock, precio y venta apuntan siempre a
  `variante_id`. Todo producto tiene al menos una variante.
- **Una sola regla de precio:** `precio_para(variante, cliente, cantidad, sede, fecha)`. Ningún
  canal calcula precio por su cuenta.
- **Impuesto por línea de venta**, copiado al vender, desde la tabla `impuestos`.
- **Nada específico de un cliente en el esquema.** Lo de un nicho entra como módulo general que se
  prende en `empresa_modulos`, que es la única fuente de qué tiene activo cada empresa.
- **El usuario no puede editar su rol ni sus membresías.** Solo el dueño, desde una función.

## Decisiones ya tomadas (no reabrir sin un dato nuevo)

- v1 **solo con internet**: sin modo offline. La tienda usa un módem 4G de respaldo.
- **Un usuario, una empresa**: `UNIQUE (usuario_id)` en `membresias`. No poner `empresa_id` en
  `perfiles`.
- **Costeo:** promedio ponderado por sede para productos por cantidad, costo específico para
  seriales. En v1 no se vende con stock negativo.
- **Retoma** es un módulo opcional: un pago con `medio = 'retoma'` que no genera movimiento de caja.

## Pruebas obligatorias

Cuando exista código, cada cambio debe pasar:

- Un **test de aislamiento** con dos empresas (A y B): un usuario de A intenta leer, editar y vender
  datos de B, y todo falla. Un vendedor de la sede A1 no puede vender ni abrir caja en la A2.
- Un **test que falla si alguna tabla no tiene RLS.**

## Convenciones

- Tablas, columnas y funciones de la base **en español y en `snake_case`** (`venta_items`,
  `empresa_id`, `registrar_venta`).
- La documentación y la conversación van en español de Colombia.
