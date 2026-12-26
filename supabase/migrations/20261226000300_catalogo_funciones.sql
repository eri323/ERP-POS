-- Escritura del catálogo y de los precios: solo el dueño, solo con la suscripción al día y solo
-- desde estas funciones. Ver docs/modelo-de-datos.md, secciones 4 y 5.

-- ---------------------------------------------------------------------------
-- 1. Ayudas privadas
-- ---------------------------------------------------------------------------
-- Empresa del dueño que llama. Falla si no es dueño o si la empresa no puede operar.
create function privado.empresa_del_dueno()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_actual();
begin
  if v_empresa is null or privado.rol_actual() is distinct from 'dueno' then
    raise exception using errcode = 'P0001', message = 'rol_no_permitido';
  end if;
  if not privado.empresa_puede_operar() then
    raise exception using errcode = 'P0001', message = 'empresa_restringida';
  end if;
  return v_empresa;
end;
$$;

-- Código de error estable para una restricción violada. Las tablas son la autoridad (también con
-- dos llamadas a la vez); aquí solo se traduce.
create function privado.codigo_de_restriccion(p_restriccion text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_restriccion
           when 'categorias_nombre_unico'            then 'nombre_duplicado'
           when 'marcas_nombre_unico'                then 'nombre_duplicado'
           when 'presentaciones_nombre_unico'        then 'nombre_duplicado'
           when 'variantes_sku_unico'                then 'sku_duplicado'
           when 'codigos_barras_codigo_unico'        then 'codigo_duplicado'
           when 'categorias_padre_fk'                then 'categoria_no_valida'
           when 'productos_categoria_fk'             then 'categoria_no_valida'
           when 'productos_marca_fk'                 then 'marca_no_valida'
           when 'productos_impuesto_fk'              then 'impuesto_no_valido'
           when 'productos_control_valido'           then 'control_no_valido'
           when 'productos_fraccionable_por_cantidad' then 'control_no_valido'
           when 'productos_servicio_por_cantidad'    then 'control_no_valido'
           when 'productos_costo_fijo_solo_servicio' then 'costo_no_valido'
           when 'variantes_producto_fk'              then 'producto_no_valido'
           when 'presentaciones_variante_fk'         then 'variante_no_valida'
           when 'presentaciones_factor_valido'       then 'cantidad_no_valida'
           when 'codigos_barras_variante_fk'         then 'variante_no_valida'
           when 'codigos_barras_presentacion_fk'     then 'presentacion_no_valida'
           when 'precios_variante_fk'                then 'variante_no_valida'
           when 'precios_sede_fk'                    then 'sede_no_valida'
           when 'precios_precio_valido'              then 'precio_no_valido'
           when 'precios_cantidad_valida'            then 'cantidad_no_valida'
           else 'datos_incompletos'
         end;
$$;

revoke execute on function privado.empresa_del_dueno() from public, anon, authenticated;
revoke execute on function privado.codigo_de_restriccion(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Categorías y marcas
-- ---------------------------------------------------------------------------
create function public.crear_categoria(p_nombre text, p_padre_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_id          uuid;
  v_restriccion text;
begin
  insert into public.categorias (empresa_id, nombre, padre_id, creado_por)
  values (v_empresa, trim(p_nombre), p_padre_id, (select auth.uid()))
  returning id into v_id;
  return v_id;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

create function public.crear_marca(p_nombre text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_id          uuid;
  v_restriccion text;
begin
  insert into public.marcas (empresa_id, nombre, creado_por)
  values (v_empresa, trim(p_nombre), (select auth.uid()))
  returning id into v_id;
  return v_id;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Precios (base, por sede y por cantidad)
-- ---------------------------------------------------------------------------
-- Pone el precio en la lista base desde ya. Si había uno abierto para la misma sede y cantidad, lo
-- cierra. El mismo precio no hace nada: devuelve el que ya estaba.
create function public.poner_precio(
  p_variante_id     uuid,
  p_precio          numeric,
  p_sede_id         uuid default null,
  p_cantidad_minima numeric default 1
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_lista       uuid;
  v_abierto     public.precios%rowtype;
  v_desde       timestamptz := now();
  v_id          uuid;
  v_restriccion text;
begin
  -- Bloquea la variante: dos cambios de precio a la vez van uno detrás del otro.
  perform 1 from public.variantes v
    where v.empresa_id = v_empresa and v.id = p_variante_id
      for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'variante_no_valida';
  end if;

  select l.id into strict v_lista
    from public.listas_precios l
   where l.empresa_id = v_empresa and l.es_base;

  select * into v_abierto
    from public.precios p
   where p.empresa_id = v_empresa
     and p.lista_id = v_lista
     and p.variante_id = p_variante_id
     and p.sede_id is not distinct from p_sede_id
     and p.cantidad_minima = p_cantidad_minima
     and p.vigente_hasta is null;

  if found then
    if v_abierto.precio = p_precio then
      return v_abierto.id;
    end if;
    -- now() es el inicio de la transacción: si esperó el bloqueo, el precio abierto puede haber
    -- empezado después.
    v_desde := greatest(v_desde, v_abierto.vigente_desde);
    update public.precios
       set vigente_hasta = v_desde
     where empresa_id = v_empresa and id = v_abierto.id;
  end if;

  insert into public.precios
    (empresa_id, lista_id, variante_id, sede_id, cantidad_minima, precio, vigente_desde, creado_por)
  values
    (v_empresa, v_lista, p_variante_id, p_sede_id, p_cantidad_minima, p_precio, v_desde,
     (select auth.uid()))
  returning id into v_id;
  return v_id;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

-- Cierra un precio abierto sin reemplazo. Sirve para que una sede vuelva al precio general.
create function public.quitar_precio(p_precio_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_del_dueno();
begin
  update public.precios
     set vigente_hasta = greatest(now(), vigente_desde)
   where empresa_id = v_empresa
     and id = p_precio_id
     and vigente_hasta is null;
  if not found then
    raise exception using errcode = 'P0001', message = 'precio_no_valido';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Códigos de barras y presentaciones
-- ---------------------------------------------------------------------------
-- Si el código ya está en uso, el DETAIL trae el nombre del producto que lo tiene.
create function public.agregar_codigo_barras(
  p_variante_id     uuid,
  p_codigo          text,
  p_presentacion_id uuid default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_id          uuid;
  v_restriccion text;
  v_codigo      text;
  v_producto    text;
begin
  insert into public.codigos_barras (empresa_id, codigo, variante_id, presentacion_id, creado_por)
  values (v_empresa, trim(p_codigo), p_variante_id, p_presentacion_id, (select auth.uid()))
  returning id into v_id;
  return v_id;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  v_codigo := privado.codigo_de_restriccion(v_restriccion);
  if v_codigo = 'codigo_duplicado' then
    select p.nombre into v_producto
      from public.codigos_barras c
      join public.variantes v on v.empresa_id = c.empresa_id and v.id = c.variante_id
      join public.productos p on p.empresa_id = v.empresa_id and p.id = v.producto_id
     where c.empresa_id = v_empresa and c.codigo = trim(p_codigo) and c.activo;
    raise exception using errcode = 'P0001', message = v_codigo,
      detail = json_build_object('producto', v_producto)::text;
  end if;
  raise exception using errcode = 'P0001', message = v_codigo;
end;
$$;

-- Desactiva un código mal puesto y lo deja libre para otro producto.
create function public.quitar_codigo_barras(p_codigo text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_del_dueno();
begin
  update public.codigos_barras
     set activo = false
   where empresa_id = v_empresa
     and codigo = trim(p_codigo)
     and activo;
  if not found then
    raise exception using errcode = 'P0001', message = 'codigo_no_existe';
  end if;
end;
$$;

create function public.agregar_presentacion(p_variante_id uuid, p_nombre text, p_factor numeric)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_id          uuid;
  v_restriccion text;
begin
  insert into public.presentaciones (empresa_id, variante_id, nombre, factor, creado_por)
  values (v_empresa, p_variante_id, trim(p_nombre), p_factor, (select auth.uid()))
  returning id into v_id;
  return v_id;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Productos y variantes
-- ---------------------------------------------------------------------------
-- Impuesto por defecto: 'no aplica'. Una empresa responsable de IVA tiene que escogerlo, para que
-- no venda sin IVA por un olvido.
create function privado.impuesto_o_defecto(p_empresa_id uuid, p_impuesto_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_impuesto_id is not null then
    return p_impuesto_id;
  end if;
  if (select e.responsable_iva from public.empresas e where e.id = p_empresa_id) then
    raise exception using errcode = 'P0001', message = 'impuesto_no_valido';
  end if;
  select i.id into strict v_id
    from public.impuestos i
   where i.empresa_id = p_empresa_id and i.tipo = 'no_aplica';
  return v_id;
end;
$$;

revoke execute on function privado.impuesto_o_defecto(uuid, uuid) from public, anon, authenticated;

-- Crea, todo o nada: producto, su variante por defecto y, si vienen, código de barras y precio.
create function public.crear_producto(
  p_nombre              text,
  p_precio              numeric default null,
  p_codigo_barras       text default null,
  p_sku                 text default null,
  p_control             text default 'cantidad',
  p_fraccionable        boolean default false,
  p_controla_inventario boolean default true,
  p_costo_fijo          numeric default null,
  p_unidad_base         text default 'und',
  p_meses_garantia      int default 0,
  p_categoria_id        uuid default null,
  p_marca_id            uuid default null,
  p_impuesto_id         uuid default null
)
returns table (producto_id uuid, variante_id uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_producto    uuid;
  v_variante    uuid;
  v_restriccion text;
begin
  insert into public.productos
    (empresa_id, categoria_id, marca_id, nombre, impuesto_id, control, fraccionable,
     controla_inventario, costo_fijo, unidad_base, meses_garantia, creado_por)
  values
    (v_empresa, p_categoria_id, p_marca_id, trim(p_nombre),
     privado.impuesto_o_defecto(v_empresa, p_impuesto_id), p_control, p_fraccionable,
     p_controla_inventario, p_costo_fijo, trim(p_unidad_base), p_meses_garantia,
     (select auth.uid()))
  returning id into v_producto;

  insert into public.variantes (empresa_id, producto_id, sku, es_por_defecto, creado_por)
  values (v_empresa, v_producto, nullif(trim(p_sku), ''), true, (select auth.uid()))
  returning id into v_variante;

  if nullif(trim(p_codigo_barras), '') is not null then
    perform public.agregar_codigo_barras(v_variante, p_codigo_barras);
  end if;
  if p_precio is not null then
    perform public.poner_precio(v_variante, p_precio);
  end if;

  return query select v_producto, v_variante;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

-- Reemplaza todos los datos del producto; activo = false lo saca de la venta sin borrarlo.
create function public.editar_producto(
  p_producto_id         uuid,
  p_nombre              text,
  p_control             text,
  p_fraccionable        boolean,
  p_controla_inventario boolean,
  p_costo_fijo          numeric,
  p_unidad_base         text,
  p_meses_garantia      int,
  p_categoria_id        uuid,
  p_marca_id            uuid,
  p_impuesto_id         uuid,
  p_activo              boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_restriccion text;
begin
  update public.productos
     set nombre              = trim(p_nombre),
         control             = p_control,
         fraccionable        = p_fraccionable,
         controla_inventario = p_controla_inventario,
         costo_fijo          = p_costo_fijo,
         unidad_base         = trim(p_unidad_base),
         meses_garantia      = p_meses_garantia,
         categoria_id        = p_categoria_id,
         marca_id            = p_marca_id,
         impuesto_id         = privado.impuesto_o_defecto(v_empresa, p_impuesto_id),
         activo              = p_activo
   where empresa_id = v_empresa
     and id = p_producto_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'producto_no_valido';
  end if;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

-- El costo no está en los grants de productos: solo el dueño lo lee, y por aquí. Leer no exige
-- tener la suscripción al día.
create function public.costo_fijo_de(p_producto_id uuid)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_actual();
  v_costo   numeric;
begin
  if v_empresa is null or privado.rol_actual() is distinct from 'dueno' then
    raise exception using errcode = 'P0001', message = 'rol_no_permitido';
  end if;
  select p.costo_fijo into v_costo
    from public.productos p
   where p.empresa_id = v_empresa and p.id = p_producto_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'producto_no_valido';
  end if;
  return v_costo;
end;
$$;

create function public.agregar_variante(
  p_producto_id uuid,
  p_atributos   jsonb,
  p_sku         text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_id          uuid;
  v_restriccion text;
begin
  insert into public.variantes (empresa_id, producto_id, sku, atributos, creado_por)
  values (v_empresa, p_producto_id, nullif(trim(p_sku), ''), p_atributos, (select auth.uid()))
  returning id into v_id;

  update public.productos set tiene_variantes = true
   where empresa_id = v_empresa and id = p_producto_id;

  return v_id;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

-- Un producto nunca queda sin variantes activas: para sacarlo de la venta se desactiva el producto.
create function public.editar_variante(
  p_variante_id uuid,
  p_sku         text,
  p_atributos   jsonb,
  p_activa      boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa     uuid := privado.empresa_del_dueno();
  v_producto    uuid;
  v_restriccion text;
begin
  select v.producto_id into v_producto
    from public.variantes v
   where v.empresa_id = v_empresa and v.id = p_variante_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'variante_no_valida';
  end if;

  -- Bloquea el producto: si no, dos llamadas a la vez podrían desactivar las dos últimas.
  perform 1 from public.productos p
    where p.empresa_id = v_empresa and p.id = v_producto
      for update;

  if not p_activa and not exists (select 1 from public.variantes v
                                   where v.empresa_id = v_empresa
                                     and v.producto_id = v_producto
                                     and v.id <> p_variante_id
                                     and v.activa) then
    raise exception using errcode = 'P0001', message = 'ultima_variante';
  end if;

  update public.variantes
     set sku = nullif(trim(p_sku), ''),
         atributos = p_atributos,
         activa = p_activa
   where empresa_id = v_empresa and id = p_variante_id;
exception when integrity_constraint_violation then
  get stacked diagnostics v_restriccion = constraint_name;
  raise exception using errcode = 'P0001', message = privado.codigo_de_restriccion(v_restriccion);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Grants
-- ---------------------------------------------------------------------------
revoke execute on function
  public.crear_categoria(text, uuid),
  public.crear_marca(text),
  public.poner_precio(uuid, numeric, uuid, numeric),
  public.quitar_precio(uuid),
  public.agregar_codigo_barras(uuid, text, uuid),
  public.quitar_codigo_barras(text),
  public.agregar_presentacion(uuid, text, numeric),
  public.crear_producto(text, numeric, text, text, text, boolean, boolean, numeric, text, int, uuid, uuid, uuid),
  public.editar_producto(uuid, text, text, boolean, boolean, numeric, text, int, uuid, uuid, uuid, boolean),
  public.costo_fijo_de(uuid),
  public.agregar_variante(uuid, jsonb, text),
  public.editar_variante(uuid, text, jsonb, boolean)
  from public, anon;

grant execute on function
  public.crear_categoria(text, uuid),
  public.crear_marca(text),
  public.poner_precio(uuid, numeric, uuid, numeric),
  public.quitar_precio(uuid),
  public.agregar_codigo_barras(uuid, text, uuid),
  public.quitar_codigo_barras(text),
  public.agregar_presentacion(uuid, text, numeric),
  public.crear_producto(text, numeric, text, text, text, boolean, boolean, numeric, text, int, uuid, uuid, uuid),
  public.editar_producto(uuid, text, text, boolean, boolean, numeric, text, int, uuid, uuid, uuid, boolean),
  public.costo_fijo_de(uuid),
  public.agregar_variante(uuid, jsonb, text),
  public.editar_variante(uuid, text, jsonb, boolean)
  to authenticated;
