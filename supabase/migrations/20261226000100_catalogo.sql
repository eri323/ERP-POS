-- Catálogo: impuestos, categorías, marcas, productos, variantes, presentaciones y códigos de
-- barras. Solo tablas, lectura y datos iniciales; se escribe desde las funciones de
-- 20261226000300. Ver docs/modelo-de-datos.md, sección 4.

-- ---------------------------------------------------------------------------
-- 1. Tablas. Las restricciones con nombre propio se traducen a códigos de error estables en
--    privado.codigo_de_restriccion (20261226000300).
--    En los numeric, "< 'Infinity'" también descarta NaN, que Postgres ordena por encima.
-- ---------------------------------------------------------------------------
create table public.impuestos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  nombre      text not null check (trim(nombre) <> ''),
  -- no_aplica: lo que usa una empresa no responsable de IVA.
  tipo        text not null check (tipo in ('gravado', 'exento', 'excluido', 'no_aplica')),
  tarifa      numeric not null default 0 check (tarifa >= 0 and tarifa <= 100),
  codigo_dian text,  -- se llena en la fase de facturación electrónica
  creado_en   timestamptz not null default now(),
  creado_por  uuid,
  check ((tipo = 'gravado') = (tarifa > 0)),
  unique (empresa_id, id),
  unique (empresa_id, nombre)
);

-- El "no aplica" es el impuesto por defecto: tiene que haber uno solo.
create unique index impuestos_no_aplica_uno on public.impuestos (empresa_id) where tipo = 'no_aplica';

create table public.categorias (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  nombre     text not null check (trim(nombre) <> ''),
  padre_id   uuid,
  creado_en  timestamptz not null default now(),
  creado_por uuid,
  check (padre_id <> id),
  unique (empresa_id, id),
  constraint categorias_padre_fk
    foreign key (empresa_id, padre_id) references public.categorias (empresa_id, id)
);

create unique index categorias_nombre_unico
  on public.categorias (empresa_id, padre_id, lower(nombre)) nulls not distinct;

create table public.marcas (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  nombre     text not null check (trim(nombre) <> ''),
  creado_en  timestamptz not null default now(),
  creado_por uuid,
  unique (empresa_id, id)
);

create unique index marcas_nombre_unico on public.marcas (empresa_id, lower(nombre));

create table public.productos (
  id                  uuid primary key default gen_random_uuid(),
  empresa_id          uuid not null references public.empresas (id),
  categoria_id        uuid,
  marca_id            uuid,
  nombre              text not null check (trim(nombre) <> ''),
  impuesto_id         uuid not null,
  control             text not null default 'cantidad',
  fraccionable        boolean not null default false,
  tiene_variantes     boolean not null default false,
  controla_inventario boolean not null default true,
  costo_fijo          numeric,
  unidad_base         text not null default 'und' check (trim(unidad_base) <> ''),
  meses_garantia      int not null default 0 check (meses_garantia >= 0),
  activo              boolean not null default true,
  creado_en           timestamptz not null default now(),
  creado_por          uuid,
  unique (empresa_id, id),
  constraint productos_control_valido
    check (control in ('cantidad', 'serial', 'lote')),
  constraint productos_fraccionable_por_cantidad
    check (not fraccionable or control = 'cantidad'),
  constraint productos_servicio_por_cantidad
    check (controla_inventario or control = 'cantidad'),
  -- El costo de lo que lleva inventario sale de las compras, no de un campo fijo.
  constraint productos_costo_fijo_solo_servicio
    check (costo_fijo is null
           or (not controla_inventario and costo_fijo >= 0 and costo_fijo < 'Infinity')),
  constraint productos_categoria_fk
    foreign key (empresa_id, categoria_id) references public.categorias (empresa_id, id),
  constraint productos_marca_fk
    foreign key (empresa_id, marca_id) references public.marcas (empresa_id, id),
  constraint productos_impuesto_fk
    foreign key (empresa_id, impuesto_id) references public.impuestos (empresa_id, id)
);

create index productos_categoria_idx on public.productos (empresa_id, categoria_id);
create index productos_marca_idx on public.productos (empresa_id, marca_id);
create index productos_impuesto_idx on public.productos (empresa_id, impuesto_id);

create table public.variantes (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas (id),
  producto_id    uuid not null,
  sku            text check (trim(sku) <> ''),
  atributos      jsonb not null default '{}',
  es_por_defecto boolean not null default false,
  activa         boolean not null default true,
  creado_en      timestamptz not null default now(),
  creado_por     uuid,
  unique (empresa_id, id),
  constraint variantes_atributos_objeto check (jsonb_typeof(atributos) = 'object'),
  constraint variantes_producto_fk
    foreign key (empresa_id, producto_id) references public.productos (empresa_id, id)
);

create unique index variantes_sku_unico on public.variantes (empresa_id, lower(sku));
create unique index variantes_por_defecto_una on public.variantes (empresa_id, producto_id) where es_por_defecto;
create index variantes_producto_idx on public.variantes (empresa_id, producto_id);

create table public.presentaciones (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  variante_id uuid not null,
  nombre      text not null check (trim(nombre) <> ''),
  factor      numeric not null,  -- unidades base que trae: "Caja x12" -> 12
  creado_en   timestamptz not null default now(),
  creado_por  uuid,
  unique (empresa_id, id),
  unique (empresa_id, variante_id, id),
  constraint presentaciones_factor_valido check (factor > 0 and factor < 'Infinity'),
  constraint presentaciones_variante_fk
    foreign key (empresa_id, variante_id) references public.variantes (empresa_id, id)
);

create unique index presentaciones_nombre_unico
  on public.presentaciones (empresa_id, variante_id, lower(nombre));

-- Un código mal puesto se desactiva y queda libre para otro producto: el único es sobre los activos.
create table public.codigos_barras (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  codigo          text not null check (codigo = trim(codigo) and codigo <> ''),
  variante_id     uuid not null,
  presentacion_id uuid,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  unique (empresa_id, id),
  constraint codigos_barras_variante_fk
    foreign key (empresa_id, variante_id) references public.variantes (empresa_id, id),
  -- La presentación tiene que ser de esa misma variante.
  constraint codigos_barras_presentacion_fk
    foreign key (empresa_id, variante_id, presentacion_id)
    references public.presentaciones (empresa_id, variante_id, id)
);

create unique index codigos_barras_codigo_unico on public.codigos_barras (empresa_id, codigo) where activo;
create index codigos_barras_variante_idx on public.codigos_barras (empresa_id, variante_id, presentacion_id);

-- ---------------------------------------------------------------------------
-- 2. RLS y grants: toda la empresa lee su catálogo; nadie escribe directo.
-- ---------------------------------------------------------------------------
alter table public.impuestos      enable row level security;
alter table public.categorias     enable row level security;
alter table public.marcas         enable row level security;
alter table public.productos      enable row level security;
alter table public.variantes      enable row level security;
alter table public.presentaciones enable row level security;
alter table public.codigos_barras enable row level security;

create policy impuestos_select on public.impuestos
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy categorias_select on public.categorias
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy marcas_select on public.marcas
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy productos_select on public.productos
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy variantes_select on public.variantes
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy presentaciones_select on public.presentaciones
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

create policy codigos_barras_select on public.codigos_barras
  for select to authenticated
  using (empresa_id = (select privado.empresa_actual()));

revoke all on public.impuestos, public.categorias, public.marcas, public.productos,
              public.variantes, public.presentaciones, public.codigos_barras
  from anon, authenticated;

grant select on public.impuestos, public.categorias, public.marcas, public.variantes,
                public.presentaciones, public.codigos_barras
  to authenticated;

-- productos sin costo_fijo: el costo no lo ve cualquier rol. El dueño lo lee con
-- costo_fijo_de(). Ojo: por esto un "select *" sobre productos falla; hay que nombrar columnas.
grant select (id, empresa_id, categoria_id, marca_id, nombre, impuesto_id, control, fraccionable,
              tiene_variantes, controla_inventario, unidad_base, meses_garantia, activo, creado_en,
              creado_por)
  on public.productos to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Impuestos iniciales de toda empresa, nueva o existente.
-- ---------------------------------------------------------------------------
create function privado.sembrar_impuestos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.impuestos (empresa_id, nombre, tipo, tarifa)
  values (new.id, 'No aplica', 'no_aplica', 0),
         (new.id, 'IVA 19%',   'gravado',  19),
         (new.id, 'IVA 5%',    'gravado',   5),
         (new.id, 'Exento',    'exento',    0),
         (new.id, 'Excluido',  'excluido',  0);
  return new;
end;
$$;

revoke execute on function privado.sembrar_impuestos() from public, anon, authenticated;

create trigger sembrar_impuestos
  after insert on public.empresas
  for each row execute function privado.sembrar_impuestos();

insert into public.impuestos (empresa_id, nombre, tipo, tarifa)
select e.id, i.nombre, i.tipo, i.tarifa
  from public.empresas e
 cross join (values ('No aplica', 'no_aplica', 0),
                    ('IVA 19%',   'gravado',  19),
                    ('IVA 5%',    'gravado',   5),
                    ('Exento',    'exento',    0),
                    ('Excluido',  'excluido',  0)) as i (nombre, tipo, tarifa);
