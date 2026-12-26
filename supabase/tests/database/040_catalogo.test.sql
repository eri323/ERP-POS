-- Catálogo: lo escribe solo el dueño, desde funciones, y nada de A toca ni apunta a B.
begin;
select plan(56);

create temp table fx (clave text primary key, id uuid not null);

insert into fx (clave, id)
select x.clave, x.id
  from pruebas.crear_empresa_de_prueba('Tienda A') e,
       lateral (values ('a_empresa', e.empresa_id), ('a_dueno', e.dueno_id), ('a1', e.sede_id)) x(clave, id);
insert into fx (clave, id)
select x.clave, x.id
  from pruebas.crear_empresa_de_prueba('Tienda B') e,
       lateral (values ('b_empresa', e.empresa_id), ('b_dueno', e.dueno_id), ('b1', e.sede_id)) x(clave, id);

insert into fx (clave, id)
select r, pruebas.crear_usuario(r || '.c@prueba.test')
  from unnest(array['vendedor', 'admin_sede', 'consulta']) r;
insert into fx (clave, id) values ('sin_empresa', pruebas.crear_usuario('sin.c@prueba.test'));
insert into public.membresias (empresa_id, usuario_id, rol)
select (select id from fx where clave = 'a_empresa'), id, clave
  from fx where clave in ('vendedor', 'admin_sede', 'consulta');

create function pg_temp.fx(p_clave text) returns uuid
language sql stable as $$ select id from fx where clave = p_clave $$;
grant select, insert on fx to authenticated, anon;
grant execute on function pg_temp.fx(text) to authenticated, anon;

-- 1. Datos iniciales
select results_eq(
  $$select nombre, tipo, tarifa from public.impuestos where empresa_id = pg_temp.fx('a_empresa') order by nombre collate "C"$$,
  $$values ('Excluido', 'excluido', 0::numeric), ('Exento', 'exento', 0), ('IVA 19%', 'gravado', 19),
           ('IVA 5%', 'gravado', 5), ('No aplica', 'no_aplica', 0)$$,
  'una empresa nueva nace con sus impuestos');
select is(
  (select count(*) from public.listas_precios where empresa_id = pg_temp.fx('a_empresa') and es_base),
  1::bigint, 'una empresa nueva nace con una lista base');

-- 2. Catálogo de B, y sus ids para los intentos de A
select pruebas.actuar_como(pg_temp.fx('b_dueno'));
insert into fx select x.clave, x.id
  from public.crear_producto('Cable B', p_precio => 5000, p_codigo_barras => '770', p_sku => 'CAB') c,
       lateral (values ('b_producto', c.producto_id), ('b_variante', c.variante_id)) x(clave, id);
insert into fx values ('b_categoria', public.crear_categoria('Cables')),
                      ('b_marca', public.crear_marca('Acme'));
insert into fx select 'b_impuesto', id from public.impuestos where tipo = 'no_aplica';
insert into fx select 'b_presentacion', public.agregar_presentacion(pg_temp.fx('b_variante'), 'Rollo', 100);

-- 3. El dueño de A crea lo suyo
reset role;
select pruebas.actuar_como(pg_temp.fx('a_dueno'));
insert into fx values ('a_categoria', public.crear_categoria('Cables')),
                      ('a_marca', public.crear_marca('Acme'));
select lives_ok(
  $$insert into fx select x.clave, x.id
      from public.crear_producto('  Cargador 20W ', p_precio => 45000, p_codigo_barras => ' 770 ',
             p_sku => 'CAB', p_categoria_id => pg_temp.fx('a_categoria'), p_marca_id => pg_temp.fx('a_marca')) c,
           lateral (values ('producto', c.producto_id), ('variante', c.variante_id)) x(clave, id)$$,
  'A crea un producto con el mismo código, SKU, categoría y marca que B');
select results_eq(
  $$select p.nombre, p.control, p.activo, i.tipo from public.productos p join public.impuestos i on i.id = p.impuesto_id$$,
  $$values ('Cargador 20W', 'cantidad', true, 'no_aplica')$$,
  'nombre sin espacios sobrantes e impuesto no aplica por defecto');
select results_eq(
  $$select id, es_por_defecto, activa from public.variantes$$,
  $$select pg_temp.fx('variante'), true, true$$,
  'el producto nace con su variante por defecto');
select results_eq(
  $$select codigo, variante_id from public.codigos_barras$$,
  $$select '770'::text, pg_temp.fx('variante')$$,
  'el código queda sin espacios y A solo ve el suyo');

-- 4. Todo o nada
select throws_ok(
  $$select public.crear_producto('Otro', p_codigo_barras => '770')$$,
  'P0001', 'codigo_duplicado', 'un código es de un solo producto');
select is((select count(*) from public.productos), 1::bigint,
  'si el código falla, tampoco queda el producto');
select throws_ok($$select public.crear_producto('Otro', p_precio => 0)$$,
  'P0001', 'precio_no_valido', 'el precio tiene que ser mayor que cero');
select throws_ok($$select public.crear_producto('Otro', p_precio => 'NaN')$$,
  'P0001', 'precio_no_valido', 'el precio no puede ser NaN');
select throws_ok($$select public.crear_producto('Otro', p_sku => 'cab')$$,
  'P0001', 'sku_duplicado', 'el SKU no se repite, sin importar mayúsculas');
select throws_ok($$select public.crear_producto('  ')$$, 'P0001', 'datos_incompletos', 'sin nombre no hay producto');
select throws_ok($$select public.crear_producto(null)$$, 'P0001', 'datos_incompletos', 'nombre nulo');

do $$
declare v_detalle text;
begin
  perform public.agregar_codigo_barras(pg_temp.fx('variante'), '770');
exception when raise_exception then
  get stacked diagnostics v_detalle = pg_exception_detail;
  perform set_config('pruebas.detalle', v_detalle, true);
end;
$$;
select is(current_setting('pruebas.detalle')::json ->> 'producto', 'Cargador 20W',
  'codigo_duplicado dice de qué producto de A es, no el de B');

-- 5. Combinaciones de control
select throws_ok($$select public.crear_producto('X', p_control => 'serial', p_fraccionable => true)$$,
  'P0001', 'control_no_valido', 'un serial no se fracciona');
select throws_ok($$select public.crear_producto('X', p_control => 'lote', p_controla_inventario => false)$$,
  'P0001', 'control_no_valido', 'un servicio no lleva lote');
select throws_ok($$select public.crear_producto('X', p_control => 'peso')$$,
  'P0001', 'control_no_valido', 'control desconocido');
select throws_ok($$select public.crear_producto('X', p_costo_fijo => 100)$$,
  'P0001', 'costo_no_valido', 'solo un servicio tiene costo fijo');
select lives_ok(
  $$insert into fx select 'servicio', producto_id
      from public.crear_producto('Fotocopia', p_controla_inventario => false, p_costo_fijo => 50)$$,
  'un servicio con costo fijo');

-- 6. A no apunta a nada de B
select throws_ok($$select public.crear_producto('X', p_categoria_id => pg_temp.fx('b_categoria'))$$,
  'P0001', 'categoria_no_valida', 'categoría de B');
select throws_ok($$select public.crear_producto('X', p_marca_id => pg_temp.fx('b_marca'))$$,
  'P0001', 'marca_no_valida', 'marca de B');
select throws_ok($$select public.crear_producto('X', p_impuesto_id => pg_temp.fx('b_impuesto'))$$,
  'P0001', 'impuesto_no_valido', 'impuesto de B');
select throws_ok($$select public.crear_categoria('X', pg_temp.fx('b_categoria'))$$,
  'P0001', 'categoria_no_valida', 'categoría padre de B');
select throws_ok(
  $$select public.editar_producto(pg_temp.fx('b_producto'), 'hackeado', 'cantidad', false, true, null, 'und', 0, null, null, null, true)$$,
  'P0001', 'producto_no_valido', 'A no edita un producto de B');
select throws_ok($$select public.agregar_variante(pg_temp.fx('b_producto'), '{}')$$,
  'P0001', 'producto_no_valido', 'A no agrega variantes a B');
select throws_ok($$select public.editar_variante(pg_temp.fx('b_variante'), null, '{}', true)$$,
  'P0001', 'variante_no_valida', 'A no edita variantes de B');
select throws_ok($$select public.agregar_codigo_barras(pg_temp.fx('b_variante'), '999')$$,
  'P0001', 'variante_no_valida', 'A no agrega códigos a B');
select throws_ok(
  $$select public.agregar_codigo_barras(pg_temp.fx('variante'), '999', pg_temp.fx('b_presentacion'))$$,
  'P0001', 'presentacion_no_valida', 'ni usa una presentación de B');
select throws_ok($$select public.agregar_presentacion(pg_temp.fx('b_variante'), 'Caja', 2)$$,
  'P0001', 'variante_no_valida', 'A no agrega presentaciones a B');
select throws_ok($$select public.costo_fijo_de(pg_temp.fx('b_producto'))$$,
  'P0001', 'producto_no_valido', 'A no lee costos de B');
select is(
  (select count(*) from public.productos where empresa_id <> pg_temp.fx('a_empresa')),
  0::bigint, 'A no ve productos de B');

-- 7. Códigos, presentaciones y variantes
select lives_ok($$select public.quitar_codigo_barras('770')$$, 'el dueño quita un código');
reset role;
select is(
  (select activo from public.codigos_barras where empresa_id = pg_temp.fx('b_empresa') and codigo = '770'),
  true, 'quitar el código 770 de A no toca el de B');
select pruebas.actuar_como(pg_temp.fx('a_dueno'));
select throws_ok($$select public.quitar_codigo_barras('770')$$,
  'P0001', 'codigo_no_existe', 'un código quitado ya no existe');
select lives_ok($$select public.crear_producto('Otro cargador', p_codigo_barras => '770')$$,
  'y queda libre para otro producto');
select lives_ok(
  $$select public.agregar_codigo_barras(pg_temp.fx('variante'), '771',
      public.agregar_presentacion(pg_temp.fx('variante'), 'Caja x12', 12))$$,
  'código de una presentación');
select throws_ok($$select public.agregar_presentacion(pg_temp.fx('variante'), 'Nada', 0)$$,
  'P0001', 'cantidad_no_valida', 'una presentación trae más de cero unidades');
select throws_ok($$select public.editar_variante(pg_temp.fx('variante'), null, '{}', false)$$,
  'P0001', 'ultima_variante', 'no se desactiva la única variante');
select lives_ok($$select public.agregar_variante(pg_temp.fx('producto'), '{"color": "negro"}')$$, 'segunda variante');
select is((select tiene_variantes from public.productos where id = pg_temp.fx('producto')), true,
  'el producto queda marcado con variantes');
select lives_ok($$select public.editar_variante(pg_temp.fx('variante'), null, '{}', false)$$,
  'con otra activa, sí se desactiva');

-- 8. Editar
select lives_ok(
  $$select public.editar_producto(pg_temp.fx('producto'), 'Cargador 25W', 'cantidad', false, true, null, 'und', 6, null, null, null, false)$$,
  'el dueño edita');
select results_eq(
  $$select nombre, meses_garantia, activo from public.productos where id = pg_temp.fx('producto')$$,
  $$values ('Cargador 25W', 6, false)$$, 'y queda guardado');

-- 9. Costo
select is(public.costo_fijo_de(pg_temp.fx('servicio')), 50::numeric, 'el dueño lee el costo fijo');
select throws_ok('select costo_fijo from public.productos', '42501', null,
  'el costo no se lee directo de la tabla');

-- 10. Escritura directa: ni el dueño
select throws_ok($$update public.productos set nombre = 'x'$$, '42501', null, 'el dueño no edita la tabla');
select throws_ok(
  $$insert into public.marcas (empresa_id, nombre) values (pg_temp.fx('b_empresa'), 'x')$$,
  '42501', null, 'ni inserta en B');

-- 11. Los otros roles leen y no escriben
reset role;
select pruebas.actuar_como(pg_temp.fx('vendedor'));
select is((select count(*) from public.productos), 3::bigint, 'el vendedor ve el catálogo de A');
select throws_ok($$select public.crear_producto('X')$$, 'P0001', 'rol_no_permitido', 'el vendedor no crea');
select throws_ok($$select public.costo_fijo_de(pg_temp.fx('servicio'))$$,
  'P0001', 'rol_no_permitido', 'el vendedor no ve el costo');
reset role;
select pruebas.actuar_como(pg_temp.fx('admin_sede'));
select throws_ok($$select public.crear_marca('X')$$, 'P0001', 'rol_no_permitido', 'el admin de sede no crea');
reset role;
select pruebas.actuar_como(pg_temp.fx('consulta'));
select throws_ok($$select public.quitar_codigo_barras('770')$$, 'P0001', 'rol_no_permitido', 'consulta no edita');
reset role;
select pruebas.actuar_como(pg_temp.fx('sin_empresa'));
select throws_ok($$select public.crear_producto('X')$$, 'P0001', 'rol_no_permitido', 'sin empresa no crea');

-- 12. Empresa responsable de IVA: el impuesto se escoge
reset role;
update public.empresas set responsable_iva = true where id = pg_temp.fx('a_empresa');
select pruebas.actuar_como(pg_temp.fx('a_dueno'));
select throws_ok($$select public.crear_producto('X')$$, 'P0001', 'impuesto_no_valido',
  'una empresa responsable de IVA tiene que decir el impuesto');

-- 13. Suscripción vencida: se consulta, no se edita
reset role;
update public.suscripciones
   set periodo_inicio = current_date - 60, periodo_fin = current_date - 20
 where empresa_id = pg_temp.fx('a_empresa');
select pruebas.actuar_como(pg_temp.fx('a_dueno'));
select throws_ok($$select public.crear_marca('X')$$, 'P0001', 'empresa_restringida', 'restringida no edita');
select is((select count(*) from public.productos), 3::bigint, 'restringida sí consulta');

select * from finish();
rollback;
