-- Plataforma: planes, suscripción (estado derivado de fechas), módulos por empresa y
-- crear_empresa. Ver docs/modelo-de-datos.md, sección 2.

-- ---------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------
-- De plataforma: no tiene empresa_id.
create table public.planes (
  id                uuid primary key default gen_random_uuid(),
  codigo            text not null unique,
  nombre            text not null,
  precio_mensual    numeric not null default 0 check (precio_mensual >= 0),
  modulos_incluidos text[] not null default '{}',
  max_sedes         int check (max_sedes > 0),     -- null = sin límite
  max_usuarios      int check (max_usuarios > 0),  -- null = sin límite
  dias_prueba       int not null default 14 check (dias_prueba >= 1),
  dias_mora         int not null default 5 check (dias_mora >= 0),
  dias_restringida  int not null default 30,
  dias_retencion    int not null default 90 check (dias_retencion >= 0),
  activo            boolean not null default true,
  creado_en         timestamptz not null default now(),
  creado_por        uuid,
  check (dias_restringida >= dias_mora)
);

-- Una fila por empresa. El estado no se guarda: lo calcula estado_suscripcion(). Renovar es
-- mover periodo_fin (a mano, como postgres, en el MVP). Solo cancelada_en se marca y se guarda.
create table public.suscripciones (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas (id),
  plan_id        uuid not null references public.planes (id),
  es_prueba      boolean not null default true,
  periodo_inicio date not null,
  periodo_fin    date not null,
  cancelada_en   timestamptz,
  creado_en      timestamptz not null default now(),
  creado_por     uuid,
  check (periodo_fin >= periodo_inicio),
  unique (empresa_id),
  unique (empresa_id, id)
);

create index suscripciones_plan_id_idx on public.suscripciones (plan_id);

-- Única fuente de qué módulos tiene prendidos cada empresa. El plan solo la siembra.
create table public.empresa_modulos (
  empresa_id uuid not null references public.empresas (id),
  modulo     text not null,
  activo     boolean not null default true,
  origen     text not null check (origen in ('plan', 'manual')),
  creado_en  timestamptz not null default now(),
  creado_por uuid,
  primary key (empresa_id, modulo)
);

insert into public.planes (codigo, nombre, modulos_incluidos)
values ('base', 'Base', '{}');

-- ---------------------------------------------------------------------------
-- 2. RLS y políticas
-- ---------------------------------------------------------------------------
alter table public.planes          enable row level security;
alter table public.suscripciones   enable row level security;
alter table public.empresa_modulos enable row level security;

create policy planes_select on public.planes
  for select to authenticated
  using (activo);

-- La suscripción (fechas de pago) solo la ve el dueño.
create policy suscripciones_select on public.suscripciones
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual())
         and (select privado.rol_actual()) = 'dueno');

create policy empresa_modulos_select on public.empresa_modulos
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

revoke all on public.planes, public.suscripciones, public.empresa_modulos
  from anon, authenticated;

grant select on public.planes, public.suscripciones, public.empresa_modulos
  to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Estado de la suscripción
-- ---------------------------------------------------------------------------
-- Con d = p_fecha - periodo_fin:
--   cancelada_en no nulo                         -> cancelada
--   d <= 0                                       -> prueba (si es_prueba) o activa
--   es_prueba y 1 <= d <= dias_restringida       -> restringida (la prueba no pasa por mora)
--   no es_prueba y 1 <= d <= dias_mora           -> en_mora
--   no es_prueba y dias_mora < d <= restringida  -> restringida
--   d > dias_restringida                         -> suspendida
-- p_fecha NULL se toma como hoy (Bogotá). NULL si la empresa no tiene suscripción.
create function public.estado_suscripcion(
  p_empresa_id uuid,
  p_fecha      date default (now() at time zone 'America/Bogota')::date
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when s.cancelada_en is not null  then 'cancelada'
           when x.d <= 0                    then
             case when s.es_prueba then 'prueba' else 'activa' end
           when x.d > p.dias_restringida    then 'suspendida'
           when s.es_prueba                 then 'restringida'
           when x.d <= p.dias_mora          then 'en_mora'
           else                                  'restringida'
         end
    from public.suscripciones s
    join public.planes p on p.id = s.plan_id
   cross join lateral (
     select coalesce(p_fecha, (now() at time zone 'America/Bogota')::date) - s.periodo_fin as d
   ) x
   where s.empresa_id = p_empresa_id;
$$;

revoke execute on function public.estado_suscripcion(uuid, date) from public, anon, authenticated;
grant execute on function public.estado_suscripcion(uuid, date) to service_role;

-- ¿La empresa actual puede hacer algo que mueva plata o inventario?
--   operar:      prueba, activa, en_mora
--   cerrar_caja: además restringida (cerrar la caja que quedó abierta)
-- Leer y exportar no pasan por aquí. Sin empresa -> false.
create function privado.empresa_puede_operar(p_accion text default 'operar')
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_actual();
  v_estado  text;
begin
  if p_accion is null or p_accion not in ('operar', 'cerrar_caja') then
    raise exception using errcode = 'P0001', message = 'accion_no_valida';
  end if;

  if v_empresa is null then
    return false;
  end if;

  v_estado := public.estado_suscripcion(v_empresa);

  return coalesce(
    v_estado in ('prueba', 'activa', 'en_mora')
    or (p_accion = 'cerrar_caja' and v_estado = 'restringida'),
    false);
end;
$$;

revoke execute on function privado.empresa_puede_operar(text) from public, anon;
grant execute on function privado.empresa_puede_operar(text) to authenticated;

-- Estado de la empresa actual para la pantalla. El aviso de mora solo lo ve el dueño: a los
-- demás roles en_mora se les muestra como activa. Sin empresa -> null.
create function public.mi_estado_operativo()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_actual();
  v_estado  text;
begin
  if v_empresa is null then
    return null;
  end if;

  v_estado := public.estado_suscripcion(v_empresa);

  if v_estado = 'en_mora' and privado.rol_actual() is distinct from 'dueno' then
    return 'activa';
  end if;

  return v_estado;
end;
$$;

revoke execute on function public.mi_estado_operativo() from public, anon;
grant execute on function public.mi_estado_operativo() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Alta de empresas. Solo service_role: el alta de tiendas la hace la plataforma.
-- ---------------------------------------------------------------------------
-- Crea, todo o nada: empresa, sede tienda, membresía dueno, suscripción en prueba (dias_prueba
-- días contando el de alta: periodo_fin = hoy + dias_prueba - 1) y los
-- módulos del plan (origen = 'plan'). El perfil del dueño no lo toca.
create function public.crear_empresa(
  p_dueno_id    uuid,
  p_nombre      text,
  p_nit         text,
  p_dv          text,
  p_nombre_sede text,
  p_plan        text default 'base'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_plan    public.planes%rowtype;
  v_empresa uuid;
  v_hoy     date := (now() at time zone 'America/Bogota')::date;
begin
  if p_dueno_id is null or coalesce(trim(p_nombre), '') = '' or coalesce(trim(p_nombre_sede), '') = '' then
    raise exception using errcode = 'P0001', message = 'datos_incompletos';
  end if;

  if exists (select 1 from public.membresias m where m.usuario_id = p_dueno_id) then
    raise exception using errcode = 'P0001', message = 'usuario_ya_tiene_empresa';
  end if;

  select * into v_plan from public.planes p where p.codigo = p_plan and p.activo;
  if not found then
    raise exception using errcode = 'P0001', message = 'plan_no_existe';
  end if;

  insert into public.empresas (nombre, nit, dv)
  values (trim(p_nombre), p_nit, p_dv)
  returning id into v_empresa;

  insert into public.sedes (empresa_id, nombre, tipo)
  values (v_empresa, trim(p_nombre_sede), 'tienda');

  insert into public.membresias (empresa_id, usuario_id, rol)
  values (v_empresa, p_dueno_id, 'dueno');

  insert into public.suscripciones (empresa_id, plan_id, es_prueba, periodo_inicio, periodo_fin)
  values (v_empresa, v_plan.id, true, v_hoy, v_hoy + v_plan.dias_prueba - 1);

  insert into public.empresa_modulos (empresa_id, modulo, origen)
  select distinct v_empresa, m.modulo, 'plan'
    from unnest(v_plan.modulos_incluidos) as m(modulo);

  return v_empresa;
end;
$$;

revoke execute on function public.crear_empresa(uuid, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.crear_empresa(uuid, text, text, text, text, text) to service_role;
