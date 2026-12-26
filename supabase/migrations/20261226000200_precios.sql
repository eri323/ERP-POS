-- Precios: listas, precios con historial y precio_para, la única regla de precio.
-- Ver docs/modelo-de-datos.md, sección 5.

-- ---------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------
create table public.listas_precios (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  nombre     text not null check (trim(nombre) <> ''),
  es_base    boolean not null default false,
  activa     boolean not null default true,
  creado_en  timestamptz not null default now(),
  creado_por uuid,
  check (activa or not es_base),
  unique (empresa_id, id),
  unique (empresa_id, nombre)
);

create unique index listas_precios_base_una on public.listas_precios (empresa_id) where es_base;

-- El precio es el final que paga el cliente, por unidad base. Rige en [vigente_desde,
-- vigente_hasta). Cambiarlo cierra la fila y abre otra: el historial no se reescribe.
create table public.precios (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  lista_id        uuid not null,
  variante_id     uuid not null,
  sede_id         uuid,  -- null = todas las sedes
  cantidad_minima numeric not null default 1,
  precio          numeric not null,
  vigente_desde   timestamptz not null default now(),
  vigente_hasta   timestamptz,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  unique (empresa_id, id),
  constraint precios_precio_valido check (precio > 0 and precio < 'Infinity'),
  constraint precios_cantidad_valida check (cantidad_minima >= 1 and cantidad_minima < 'Infinity'),
  -- Iguales = nunca rigió (dos cambios en la misma transacción).
  check (vigente_hasta >= vigente_desde),
  constraint precios_lista_fk
    foreign key (empresa_id, lista_id) references public.listas_precios (empresa_id, id),
  constraint precios_variante_fk
    foreign key (empresa_id, variante_id) references public.variantes (empresa_id, id),
  constraint precios_sede_fk
    foreign key (empresa_id, sede_id) references public.sedes (empresa_id, id)
);

-- Un solo precio abierto por lista, variante, sede y cantidad.
create unique index precios_abierto_uno
  on public.precios (empresa_id, lista_id, variante_id, sede_id, cantidad_minima) nulls not distinct
  where vigente_hasta is null;
create index precios_variante_idx on public.precios (empresa_id, variante_id);
create index precios_sede_idx on public.precios (empresa_id, sede_id);

-- ---------------------------------------------------------------------------
-- 2. RLS y grants
-- ---------------------------------------------------------------------------
alter table public.listas_precios enable row level security;
alter table public.precios        enable row level security;

create policy listas_precios_select on public.listas_precios
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy precios_select on public.precios
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

revoke all on public.listas_precios, public.precios from anon, authenticated;
grant select on public.listas_precios, public.precios to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Lista base de toda empresa, nueva o existente.
-- ---------------------------------------------------------------------------
create function privado.sembrar_lista_base()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.listas_precios (empresa_id, nombre, es_base) values (new.id, 'Base', true);
  return new;
end;
$$;

revoke execute on function privado.sembrar_lista_base() from public, anon, authenticated;

create trigger sembrar_lista_base
  after insert on public.empresas
  for each row execute function privado.sembrar_lista_base();

insert into public.listas_precios (empresa_id, nombre, es_base)
select e.id, 'Base', true from public.empresas e;

-- ---------------------------------------------------------------------------
-- 4. precio_para: la única regla de precio.
-- ---------------------------------------------------------------------------
-- Precio final por unidad base, o NULL si no hay. Gana el precio de la sede sobre el general, y
-- dentro de cada uno la cantidad_minima más alta que no supere la cantidad. Menos de una unidad
-- (0,350 kg) usa el precio desde 1. p_cantidad va en unidades base.
--
-- p_cliente_id es parte de la firma definitiva, pero falla mientras no exista la tabla clientes:
-- es mejor un error que ignorar en silencio la lista de ese cliente.
create function public.precio_para(
  p_variante_id uuid,
  p_cliente_id  uuid default null,
  p_cantidad    numeric default 1,
  p_sede_id     uuid default null,
  p_fecha       timestamptz default now()
)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_actual();
  v_precio  numeric;
begin
  if v_empresa is null then
    raise exception using errcode = 'P0001', message = 'rol_no_permitido';
  end if;

  if not exists (select 1 from public.variantes v
                  where v.empresa_id = v_empresa and v.id = p_variante_id) then
    raise exception using errcode = 'P0001', message = 'variante_no_valida';
  end if;

  if p_cliente_id is not null then
    raise exception using errcode = 'P0001', message = 'cliente_no_valido';
  end if;

  if p_cantidad is null or p_cantidad <= 0 or p_cantidad >= 'Infinity' then
    raise exception using errcode = 'P0001', message = 'cantidad_no_valida';
  end if;

  if p_sede_id is not null then
    perform privado.validar_sedes_de_empresa(v_empresa, array[p_sede_id]);
  end if;

  select p.precio into v_precio
    from public.precios p
    join public.listas_precios l
      on l.empresa_id = p.empresa_id
     and l.id = p.lista_id
     and l.es_base
   where p.empresa_id = v_empresa
     and p.variante_id = p_variante_id
     and (p.sede_id is null or p.sede_id = p_sede_id)
     and p.cantidad_minima <= greatest(p_cantidad, 1)
     and p.vigente_desde <= coalesce(p_fecha, now())
     and (p.vigente_hasta is null or p.vigente_hasta > coalesce(p_fecha, now()))
   order by (p.sede_id is not null) desc, p.cantidad_minima desc
   limit 1;

  return v_precio;
end;
$$;

revoke execute on function public.precio_para(uuid, uuid, numeric, uuid, timestamptz) from public, anon;
grant execute on function public.precio_para(uuid, uuid, numeric, uuid, timestamptz) to authenticated;
