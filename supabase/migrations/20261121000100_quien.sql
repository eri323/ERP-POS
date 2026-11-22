-- Quién: empresas, sedes, perfiles y membresías, con el aislamiento por empresa.
-- Ver docs/modelo-de-datos.md, secciones 0 y 3.

-- ---------------------------------------------------------------------------
-- 0. Privilegios por defecto
-- ---------------------------------------------------------------------------
-- Supabase da por defecto ALL a anon y authenticated en las tablas nuevas de public, y EXECUTE
-- en las funciones nuevas. Aquí nada se abre solo: cada tabla y cada función da sus grants
-- explícitos. Los objetos los crea postgres (el rol que corre las migraciones).
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

-- El EXECUTE para PUBLIC es un privilegio por defecto global de Postgres, no de un esquema:
-- un "in schema" no lo puede quitar (los de esquema solo suman a los globales). Por eso este va
-- sin "in schema" y cubre public, privado y cualquier esquema futuro de postgres.
alter default privileges for role postgres
  revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------
create table public.empresas (
  id                      uuid primary key default gen_random_uuid(),
  nombre                  text not null,
  tipo_negocio            text,
  razon_social            text,
  tipo_documento          text,
  nit                     text,
  dv                      text,
  regimen                 text,
  responsable_iva         boolean not null default false,
  tope_descuento_vendedor numeric not null default 0 check (tope_descuento_vendedor >= 0),
  activa                  boolean not null default true,
  creado_en               timestamptz not null default now(),
  creado_por              uuid
);

create table public.sedes (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  nombre       text not null,
  tipo         text not null check (tipo in ('tienda', 'bodega')),
  razon_social text,
  nit          text,
  direccion    text,
  activa       boolean not null default true,
  creado_en    timestamptz not null default now(),
  creado_por   uuid,
  unique (empresa_id, id)
);

create table public.perfiles (
  id        uuid primary key references auth.users (id),
  nombre    text not null default '',
  telefono  text,
  creado_en timestamptz not null default now()
);

create table public.membresias (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  usuario_id uuid not null references auth.users (id),
  rol        text not null check (rol in ('dueno', 'admin_sede', 'vendedor', 'consulta')),
  activa     boolean not null default true,
  creado_en  timestamptz not null default now(),
  creado_por uuid,
  -- Un usuario, una empresa (decidido 2026-11-21). Este unique también indexa usuario_id.
  unique (usuario_id),
  unique (empresa_id, id)
);

create table public.membresia_sedes (
  empresa_id   uuid not null,
  membresia_id uuid not null,
  sede_id      uuid not null,
  creado_en    timestamptz not null default now(),
  creado_por   uuid,
  primary key (membresia_id, sede_id),
  foreign key (empresa_id, membresia_id) references public.membresias (empresa_id, id),
  foreign key (empresa_id, sede_id) references public.sedes (empresa_id, id)
);

create index sedes_empresa_id_idx on public.sedes (empresa_id);
create index membresia_sedes_empresa_membresia_idx on public.membresia_sedes (empresa_id, membresia_id);

-- ---------------------------------------------------------------------------
-- 2. Esquema privado: de dónde sale la empresa. No está expuesto en la API
--    (config.toml: api.schemas), pero authenticated necesita usage porque lo evalúan las
--    políticas.
-- ---------------------------------------------------------------------------
create schema privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

-- Empresa de la membresía activa del usuario, o NULL si no tiene, o si la membresía o la empresa
-- están inactivas. Nunca falla por NULL.
create function privado.empresa_actual()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.empresa_id
    from public.membresias m
    join public.empresas e on e.id = m.empresa_id
   where m.usuario_id = (select auth.uid())
     and m.activa
     and e.activa;
$$;

-- Rol de la membresía activa del usuario, o NULL. Misma regla que empresa_actual().
create function privado.rol_actual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.rol
    from public.membresias m
    join public.empresas e on e.id = m.empresa_id
   where m.usuario_id = (select auth.uid())
     and m.activa
     and e.activa;
$$;

-- true si la sede está activa, es de la empresa (activa) del usuario y él es dueño o tiene la
-- sede asignada. Una sede inactiva no la opera nadie, ni el dueño.
create function privado.puede_operar_en_sede(p_sede_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.membresias m
      join public.empresas e
        on e.id = m.empresa_id
      join public.sedes s
        on s.empresa_id = m.empresa_id
       and s.id = p_sede_id
     where m.usuario_id = (select auth.uid())
       and m.activa
       and e.activa
       and s.activa
       and (m.rol = 'dueno'
            or exists (select 1
                         from public.membresia_sedes ms
                        where ms.empresa_id = m.empresa_id
                          and ms.membresia_id = m.id
                          and ms.sede_id = s.id))
  );
$$;

revoke execute on function privado.empresa_actual() from public, anon;
revoke execute on function privado.rol_actual() from public, anon;
revoke execute on function privado.puede_operar_en_sede(uuid) from public, anon;
grant execute on function privado.empresa_actual() to authenticated;
grant execute on function privado.rol_actual() to authenticated;
grant execute on function privado.puede_operar_en_sede(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. RLS y políticas
-- ---------------------------------------------------------------------------
alter table public.empresas        enable row level security;
alter table public.sedes           enable row level security;
alter table public.perfiles        enable row level security;
alter table public.membresias      enable row level security;
alter table public.membresia_sedes enable row level security;

create policy empresas_select on public.empresas
  for select to authenticated
  using (id = (select privado.empresa_actual()));

create policy sedes_select on public.sedes
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy membresias_select on public.membresias
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy membresia_sedes_select on public.membresia_sedes
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

-- El perfil propio, o el de alguien con membresía en la misma empresa.
create policy perfiles_select on public.perfiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (select 1
                 from public.membresias m
                where m.usuario_id = perfiles.id
                  and m.empresa_id = (select privado.empresa_actual()))
  );

create policy perfiles_update on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. Grants: se cierra todo y se abre solo la lectura (y nombre/teléfono del perfil propio).
--    Escribir en estas tablas se hará desde funciones (Task 3: crear_empresa).
-- ---------------------------------------------------------------------------
revoke all on public.empresas, public.sedes, public.perfiles, public.membresias,
              public.membresia_sedes
  from anon, authenticated;

grant select on public.empresas, public.sedes, public.perfiles, public.membresias,
                public.membresia_sedes
  to authenticated;

grant update (nombre, telefono) on public.perfiles to authenticated;
