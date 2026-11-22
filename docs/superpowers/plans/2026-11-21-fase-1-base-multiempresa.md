# Fase 1: base multiempresa. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar en Postgres (Supabase local) las tablas de plataforma y de quién (empresas, sedes,
usuarios, membresías, suscripción, módulos) con RLS, las funciones que las administran y los tests
que prueban que una empresa no ve ni toca nada de otra.

**Architecture:** Todo vive en migraciones SQL y se prueba con pgTAP (`supabase test db`). La
empresa del usuario sale de `privado.empresa_actual()`, que la lee de `membresias` con
`auth.uid()`. Las tablas solo se leen con RLS; toda escritura pasa por funciones `SECURITY DEFINER`
con `search_path = ''`. No hay código de app en esta fase.

**Tech Stack:** Supabase CLI 3.2.0 (Postgres 17), pgTAP, Node 24 solo para correr la CLI.

**Spec:** `docs/superpowers/specs/2026-11-21-orden-de-construccion-mvp-design.md` (fase 1) y
`docs/modelo-de-datos.md` (secciones 0, 2, 3 y 16). Leer los dos.

## Global Constraints

- `empresa_id uuid NOT NULL` en toda tabla. Excepciones: `planes` (de plataforma), `empresas` (es
  el tenant, usa `id`) y `perfiles` (decisión: sin `empresa_id`).
- RLS activa en todas las tablas del esquema `public`.
- La empresa sale de `privado.empresa_actual()`. Ninguna función recibe `empresa_id` como
  parámetro, salvo las de plataforma que solo ejecuta `service_role`.
- FKs compuestas `(empresa_id, x_id)` hacia toda tabla de empresa. Toda tabla de empresa tiene
  `UNIQUE (empresa_id, id)` para poder ser destino.
- Columnas comunes: `id uuid primary key default gen_random_uuid()`, `empresa_id`,
  `creado_en timestamptz not null default now()`, `creado_por uuid` (= `auth.uid()` cuando hay).
- Nada se borra: no hay políticas ni grants de `DELETE` para `anon` ni `authenticated`.
- `UNIQUE (usuario_id)` en `membresias`.
- Roles: `dueno`, `admin_sede`, `vendedor`, `consulta`.
- Nombres de tablas, columnas y funciones en español y `snake_case`.
- Funciones `SECURITY DEFINER` siempre con `set search_path = ''` y nombres calificados
  (`public.empresas`, `auth.uid()`).
- En políticas, envolver la función: `using (empresa_id = (select privado.empresa_actual()))`.
- Errores: `raise exception using errcode = 'P0001', message = '<codigo>'`. Códigos de esta fase:
  `no_autenticado` (*no se lanza: un usuario sin sesión recibe `rol_no_permitido`*), `rol_no_permitido`, `usuario_ya_tiene_empresa`, `sede_no_valida`,
  `membresia_no_valida`, `no_puede_cambiarse_a_si_mismo`, `rol_no_valido`.
- Fecha de "hoy" para la suscripción: `(now() at time zone 'America/Bogota')::date`.

## Review Focus

1. **Un usuario sin membresía** (recién registrado) llama cualquier `select` o función: no ve nada y
   las funciones fallan con `rol_no_permitido`, nunca con un error de `NULL`. Test en Task 2.
2. **Membresía desactivada:** un vendedor al que el dueño desactivó deja de ver la empresa en la
   siguiente consulta. Test en Task 4.
3. **El dueño se quita a sí mismo el rol o se desactiva** y deja la empresa sin dueño: debe fallar
   con `no_puede_cambiarse_a_si_mismo`. Test en Task 4.
4. **Fechas en el borde** de la suscripción (el día exacto de `periodo_fin`, el día 5 y el 6 de
   mora, el 30 y el 31): son los que deciden si una tienda vende. Test en Task 3.
5. **Sede de otra empresa** pasada en `p_sedes` a `asignar_membresia`: debe fallar aunque el uuid
   exista. Test en Task 4.

---

## Estructura de archivos

| Archivo | Responsabilidad |
|---|---|
| `package.json` | Fija la CLI de Supabase y los scripts `db:reset` y `db:test` |
| `supabase/seed.sql` | Esquema `pruebas` con ayudas para los tests. Solo corre en local (`db reset`), nunca en la nube |
| `supabase/migrations/20261121000100_quien.sql` | `empresas`, `sedes`, `perfiles`, `membresias`, `membresia_sedes`, esquema `privado` y funciones de contexto, RLS |
| `supabase/migrations/20261121000200_plataforma.sql` | `planes`, `suscripciones`, `empresa_modulos`, estado de la suscripción, `crear_empresa` |
| `supabase/migrations/20261121000300_membresias.sql` | Trigger de `perfiles`, `asignar_membresia`, `actualizar_membresia` |
| `supabase/tests/database/000_estructura.test.sql` | Ninguna tabla sin RLS; `empresa_id NOT NULL`; sin grants de borrado |
| `supabase/tests/database/010_aislamiento.test.sql` | Empresa A contra B |
| `supabase/tests/database/020_membresias.test.sql` | Roles, sedes y membresías |
| `supabase/tests/database/030_suscripcion.test.sql` | Estados y `empresa_puede_operar` |

---

### Task 1: Herramientas y test de estructura

**Files:**
- Create: `package.json`, `supabase/seed.sql`, `supabase/tests/database/000_estructura.test.sql`, `.claude/verify-cmd`
- Modify: `CLAUDE.md` (sección "Estado del proyecto": comandos), `.gitignore` (agregar `node_modules/`)

**Interfaces:**
- Produces (en `supabase/seed.sql`, esquema `pruebas`):
  - `pruebas.crear_usuario(p_email text) returns uuid`: inserta en `auth.users` (`id`, `email`,
    `aud = 'authenticated'`, `role = 'authenticated'`, `instance_id = '00000000-0000-0000-0000-000000000000'`) y devuelve el id.
  - `pruebas.actuar_como(p_usuario uuid) returns void`: `set_config('role', 'authenticated', true)`
    y `set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true)`.
  - `pruebas.actuar_como_anonimo() returns void`: rol `anon`, claims vacíos.
  - Para volver a `postgres` dentro de un test: `reset role;` (no es una función).
  - `grant usage on schema pruebas to authenticated, anon` y `execute` en sus funciones.

- [ ] **Step 1: `package.json`** con `"private": true`, devDependency `"supabase": "3.2.0"` y scripts
  `"db:reset": "supabase db reset"`, `"db:test": "supabase test db"`. Correr `npm install`.
- [ ] **Step 2: Escribir `000_estructura.test.sql`** (`begin; select plan(3); … select * from finish(); rollback;`):
  - `is((select count(*) from pg_tables where schemaname = 'public' and not rowsecurity), 0::bigint, 'ninguna tabla de public sin RLS')`
  - `is((select count(*) from information_schema.tables t where t.table_schema = 'public' and t.table_type = 'BASE TABLE' and t.table_name not in ('planes','empresas','perfiles') and not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.table_name and c.column_name = 'empresa_id' and c.is_nullable = 'NO')), 0::bigint, 'toda tabla de empresa tiene empresa_id NOT NULL')`
  - `is((select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon','authenticated') and privilege_type in ('DELETE','TRUNCATE')), 0::bigint, 'nadie borra desde la API')`
- [ ] **Step 3: Escribir `supabase/seed.sql`** con las funciones de `pruebas` de arriba.
- [ ] **Step 4: Correr** `npm run db:reset && npm run db:test`. Esperado: `000_estructura` pasa
  (3/3) porque aún no hay tablas. Este test se vuelve útil desde la Task 2: cada task lo corre.
- [ ] **Step 5: Comprobar que el test muerde.** Crear a mano en psql
  (`postgresql://postgres:postgres@127.0.0.1:54322/postgres`) `create table public.x (id int);`,
  correr `npm run db:test`, ver que falla el primer test, y luego `npm run db:reset` para borrarla.
- [ ] **Step 6: Documentar.** En `CLAUDE.md`, reemplazar "No hay comandos de build, lint ni test"
  por: `npx supabase start` (levantar), `npm run db:reset` (migraciones + seed), `npm run db:test`
  (todos los tests), `npx supabase test db supabase/tests/database/010_aislamiento.test.sql` (un
  solo archivo). `.claude/verify-cmd` contiene `npm run db:test`.
- [ ] **Step 7: Commit** `chore: supabase local, pgTAP y test de estructura`.

### Task 2: Empresas, sedes, perfiles y membresías con RLS

**Files:**
- Create: `supabase/migrations/20261121000100_quien.sql`, `supabase/tests/database/010_aislamiento.test.sql`
- Modify: `supabase/seed.sql` (agregar `pruebas.crear_empresa_de_prueba`)

**Interfaces:**
- Produces:
  - Tablas según `docs/modelo-de-datos.md` sección 3: `empresas` (+ `responsable_iva boolean not null default false`, `tope_descuento_vendedor numeric not null default 0`), `sedes` (`tipo` in `tienda`,`bodega`), `perfiles` (`id` = `auth.users.id`), `membresias` (`rol` con `check` de los 4 roles, `activa boolean not null default true`, `unique (usuario_id)`, `unique (empresa_id, id)`), `membresia_sedes` (pk `(membresia_id, sede_id)`, FKs compuestas a `membresias(empresa_id, id)` y `sedes(empresa_id, id)`).
  - Esquema `privado` (`grant usage … to authenticated`; no expuesto en la API):
    - `privado.empresa_actual() returns uuid`: `empresa_id` de la membresía **activa** de `auth.uid()`, o `NULL`. `stable security definer`.
    - `privado.rol_actual() returns text`: igual, el `rol`.
    - `privado.puede_operar_en_sede(p_sede_id uuid) returns boolean`: `true` si la sede es de `empresa_actual()` y el rol es `dueno`, o si hay fila en `membresia_sedes` para la membresía activa.
  - RLS: `select` para `authenticated` con `empresa_id = (select privado.empresa_actual())` en `sedes`, `membresias`, `membresia_sedes`; `id = (select privado.empresa_actual())` en `empresas`; en `perfiles`, el propio (`id = (select auth.uid())`) o el de un usuario con membresía en la misma empresa. `update (nombre, telefono)` de `perfiles` solo el propio (grant por columna + política).
  - Grants: `revoke all … from anon, authenticated` en las 5 tablas; luego `grant select … to authenticated` y el `update (nombre, telefono)` de `perfiles`.
  - Índices: `membresias (usuario_id)` ya lo da el unique; `sedes (empresa_id)`, `membresia_sedes (empresa_id, membresia_id)`.
  - En seed: `pruebas.crear_empresa_de_prueba(p_nombre text) returns table (empresa_id uuid, dueno_id uuid, sede_id uuid)`: en esta task inserta directo como `postgres` (empresa, una sede `tienda`, usuario dueño, membresía `dueno`). La Task 3 la cambia para que use `crear_empresa`.

- [ ] **Step 1: Escribir `010_aislamiento.test.sql`.** Fixture: empresas A y B con
  `crear_empresa_de_prueba`, y un usuario `sin_empresa` sin membresía. Tests:
  - Como dueño de A: `results_eq('select id from public.empresas', array[A])`; `is((select count(*) from public.sedes where empresa_id = B), 0)`; `is((select count(*) from public.membresias where empresa_id = B), 0)`.
  - Como dueño de A: `throws_ok($$insert into public.sedes (empresa_id, nombre, tipo, direccion) values (B, 'x', 'tienda', 'x')$$, '42501')`.
  - Como dueño de A: `throws_ok($$update public.membresias set rol = 'vendedor' where empresa_id = B$$, '42501')`. No hay grant de `update` en `membresias`, así que falla antes de llegar a la RLS.
  - Como `sin_empresa`: `is(privado.empresa_actual(), null)` y `is((select count(*) from public.empresas), 0)`.
  - Como anónimo: `throws_ok('select * from public.empresas', '42501')`.
- [ ] **Step 2: Correr** `npm run db:test`. Esperado: falla, `relation "public.empresas" does not exist`.
- [ ] **Step 3: Escribir la migración `20261121000100_quien.sql`** con lo del bloque Interfaces.
- [ ] **Step 4: Correr** `npm run db:reset && npm run db:test`. Esperado: `000` y `010` pasan.
- [ ] **Step 5: Commit** `feat(db): empresas, sedes y membresías con RLS`.

### Task 3: Plataforma: planes, suscripción, módulos y `crear_empresa`

**Files:**
- Create: `supabase/migrations/20261121000200_plataforma.sql`, `supabase/tests/database/030_suscripcion.test.sql`
- Modify: `supabase/seed.sql` (`crear_empresa_de_prueba` pasa a usar `crear_empresa`), `docs/modelo-de-datos.md` sección 2 (columnas de `suscripciones`)

**Interfaces:**
- Consumes: `privado.empresa_actual()`, `privado.rol_actual()` (Task 2).
- Produces:
  - `planes` (sin `empresa_id`; RLS con `select` a `authenticated` donde `activo`): `codigo unique`, `nombre`, `precio_mensual numeric`, `modulos_incluidos text[]`, `max_sedes int`, `max_usuarios int`, `dias_prueba int default 14`, `dias_mora int default 5`, `dias_restringida int default 30`, `dias_retencion int default 90`, `activo`. La migración inserta el plan `codigo = 'base'`, `modulos_incluidos = '{}'`.
  - `suscripciones`: **una fila por empresa** (`unique (empresa_id)`): `plan_id`, `es_prueba boolean`, `periodo_inicio date`, `periodo_fin date`, `cancelada_en timestamptz`. Reemplaza las columnas `estado` y `gracia_hasta` del modelo: el estado se deriva (sección 2 del modelo). Renovar = actualizar `periodo_fin` a mano como `postgres`. RLS: `select` solo si `privado.rol_actual() = 'dueno'`.
  - `empresa_modulos`: `(empresa_id, modulo)` pk, `activo`, `origen` in (`plan`,`manual`). RLS `select` de la propia empresa.
  - `public.estado_suscripcion(p_empresa_id uuid, p_fecha date default <hoy Bogotá>) returns text`. **Solo `service_role` y `postgres`** (revocar a `authenticated`). Reglas, con `d = p_fecha - periodo_fin`:
    - `cancelada_en` no nulo → `cancelada`
    - `d <= 0` → `prueba` si `es_prueba`, si no `activa`
    - `es_prueba` y `1 <= d <= dias_restringida` → `restringida`
    - no `es_prueba` y `1 <= d <= dias_mora` → `en_mora`
    - no `es_prueba` y `dias_mora < d <= dias_restringida` → `restringida`
    - `d > dias_restringida` → `suspendida`
  - `privado.empresa_puede_operar(p_accion text default 'operar') returns boolean`, para la empresa actual. `p_accion` in (`operar`, `cerrar_caja`). `operar`: solo `prueba`, `activa`, `en_mora`. `cerrar_caja`: además `restringida`. Sin empresa → `false`. Leer y exportar no pasan por aquí.
  - `public.mi_estado_operativo() returns text`: el estado de la empresa actual; si el rol no es `dueno` y el estado es `en_mora`, devuelve `activa` (el aviso de mora solo lo ve el dueño). Sin empresa → `null`.
  - `public.crear_empresa(p_dueno_id uuid, p_nombre text, p_nit text, p_dv text, p_nombre_sede text, p_plan text default 'base') returns uuid`. **Solo `service_role`**: el alta de tiendas la haces tú. Falla con `usuario_ya_tiene_empresa` si el dueño ya tiene membresía. Crea empresa, sede `tienda`, membresía `dueno`, suscripción en prueba (`periodo_fin = hoy + dias_prueba`) y siembra `empresa_modulos` desde `modulos_incluidos` con `origen = 'plan'`.

- [ ] **Step 1: Escribir `030_suscripcion.test.sql`.** Fixture: empresa con `crear_empresa_de_prueba` y `periodo_fin = '2026-12-01'`. Con `estado_suscripcion(E, fecha)`:
  - prueba: `'2026-12-01'` → `prueba`; `'2026-12-02'` → `restringida`; `'2026-12-31'` → `restringida`; `'2027-01-01'` → `suspendida`.
  - pagada (`es_prueba = false`): `'2026-12-01'` → `activa`; `'2026-12-06'` → `en_mora`; `'2026-12-07'` → `restringida`; `'2026-12-31'` → `restringida`; `'2027-01-01'` → `suspendida`.
  - `cancelada_en = now()` → `cancelada` en cualquier fecha.
  - `empresa_puede_operar`: con `periodo_fin` puesto para que hoy esté restringida, como dueño: `operar` → `false`, `cerrar_caja` → `true`. Suspendida: los dos `false`. En mora: los dos `true`.
  - `mi_estado_operativo` en mora: dueño → `en_mora`; un vendedor de la misma empresa (membresía insertada como `postgres`) → `activa`.
  - Como `authenticated`: `throws_ok('select public.crear_empresa(...)', '42501')` y lo mismo con `estado_suscripcion`.
  - `crear_empresa` dos veces con el mismo dueño → `throws_ok(…, 'P0001', 'usuario_ya_tiene_empresa')`.
- [ ] **Step 2: Correr** `npm run db:test`. Esperado: `030` falla, `function public.estado_suscripcion does not exist`.
- [ ] **Step 3: Escribir la migración `20261121000200_plataforma.sql`** y cambiar `crear_empresa_de_prueba` para que llame `public.crear_empresa`.
- [ ] **Step 4: Correr** `npm run db:reset && npm run db:test`. Esperado: `000`, `010` y `030` pasan.
- [ ] **Step 5: Actualizar `docs/modelo-de-datos.md`** sección 2: `suscripciones` queda con `es_prueba`, `periodo_inicio`, `periodo_fin`, `cancelada_en` y una fila por empresa.
- [ ] **Step 6: Commit** `feat(db): planes, suscripción derivada de fechas y crear_empresa`.

### Task 4: Membresías: alta de usuarios, roles y sedes

**Files:**
- Create: `supabase/migrations/20261121000300_membresias.sql`, `supabase/tests/database/020_membresias.test.sql`

**Interfaces:**
- Consumes: `privado.empresa_actual()`, `privado.rol_actual()`, `privado.puede_operar_en_sede()` (Task 2); `pruebas.crear_empresa_de_prueba` (Task 3).
- Produces:
  - Trigger `after insert on auth.users` → `public.perfiles (id, nombre)` con `nombre = coalesce(raw_user_meta_data->>'nombre', email)`.
  - `public.asignar_membresia(p_usuario_id uuid, p_rol text, p_sedes uuid[]) returns uuid`. Solo si `rol_actual() = 'dueno'` (si no, `rol_no_permitido`). `p_rol` in (`admin_sede`,`vendedor`,`consulta`) (si no, `rol_no_valido`: no se crean dueños por aquí). Si el usuario ya tiene membresía → `usuario_ya_tiene_empresa`. Cada sede de `p_sedes` debe ser de `empresa_actual()` → si no, `sede_no_valida` (validar antes de insertar, no depender del error de FK). Devuelve el id de la membresía.
  - `public.actualizar_membresia(p_membresia_id uuid, p_rol text, p_sedes uuid[], p_activa boolean) returns void`. Solo `dueno`. La membresía debe ser de `empresa_actual()` → si no, `membresia_no_valida`. Si es la del propio usuario → `no_puede_cambiarse_a_si_mismo`. Reemplaza las sedes (borra e inserta en `membresia_sedes`: es una tabla de asignación, no un libro). Mismas validaciones de rol y sedes.
  - Las dos: `security definer`, `set search_path = ''`, `grant execute … to authenticated`.

- [ ] **Step 1: Escribir `020_membresias.test.sql`.** Fixture: empresa A con sedes A1 (la de `crear_empresa_de_prueba`) y A2 (insertada como `postgres`), empresa B con sede B1, usuarios `vendedor_a`, `nuevo`.
  - Dueño A: `asignar_membresia(vendedor_a, 'vendedor', array[A1])` devuelve uuid; como `vendedor_a`, `privado.empresa_actual()` = A.
  - Como `vendedor_a`: `puede_operar_en_sede(A1)` → `true`, `(A2)` → `false`, `(B1)` → `false`. Como dueño A: `(A1)` y `(A2)` → `true`.
  - Como `vendedor_a`: `throws_ok('update public.membresias set rol = ''dueno''', '42501')`; `throws_ok(asignar_membresia(nuevo, 'vendedor', array[A1]), 'P0001', 'rol_no_permitido')`.
  - Dueño A: `asignar_membresia(nuevo, 'vendedor', array[B1])` → `sede_no_valida`; `asignar_membresia(nuevo, 'dueno', …)` → `rol_no_valido`; `asignar_membresia(vendedor_a, …)` otra vez → `usuario_ya_tiene_empresa`.
  - Dueño A sobre su propia membresía: `actualizar_membresia(mia, 'vendedor', …, true)` → `no_puede_cambiarse_a_si_mismo`.
  - Dueño B: `actualizar_membresia(membresía de vendedor_a, …)` → `membresia_no_valida`.
  - Dueño A: `actualizar_membresia(vendedor_a, 'vendedor', array[A1], false)`; como `vendedor_a`: `empresa_actual()` es `null` y `select count(*) from public.sedes` = 0.
  - Un usuario nuevo en `auth.users` tiene fila en `perfiles`.
- [ ] **Step 2: Correr** `npm run db:test`. Esperado: `020` falla, `function public.asignar_membresia does not exist`.
- [ ] **Step 3: Escribir la migración `20261121000300_membresias.sql`.**
- [ ] **Step 4: Correr** `npm run db:reset && npm run db:test`. Esperado: los 4 archivos pasan.
- [ ] **Step 5: Commit** `feat(db): alta y cambio de membresías solo por el dueño`.

### Task 5: Cierre de la fase

**Files:**
- Modify: `docs/superpowers/specs/2026-11-21-orden-de-construccion-mvp-design.md` (marcar fase 1 hecha)

- [ ] **Step 1: Correr todo desde cero:** `npx supabase stop --no-backup && npx supabase start && npm run db:reset && npm run db:test`. Esperado: todos pasan.
- [ ] **Step 2: Revisión de seguridad** del diff con el agente `goe:security-reviewer` (fugas entre empresas, funciones `security definer` sin `search_path`, grants de más). Corregir lo que salga y volver a correr los tests.
- [ ] **Step 3: Commit** `docs: fase 1 terminada`.

---

## Fuera de esta fase

- **Login de vendedores sin correo** (usuario + PIN): se resuelve con un spike antes de la pantalla
  de login de la fase 2. `asignar_membresia` ya recibe un `usuario_id`, así que no la cambia.
- Crear sedes desde la app, auditoría, pantalla de administración de plataforma.
