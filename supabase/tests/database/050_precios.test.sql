-- Precios: precio_para es la única regla, guarda historial y no cruza empresas.
begin;
select plan(39);

create temp table fx (clave text primary key, id uuid not null);

insert into fx (clave, id)
select x.clave, x.id
  from pruebas.crear_empresa_de_prueba('Tienda A') e,
       lateral (values ('a_empresa', e.empresa_id), ('a_dueno', e.dueno_id), ('a1', e.sede_id)) x(clave, id);
insert into fx (clave, id)
select x.clave, x.id
  from pruebas.crear_empresa_de_prueba('Tienda B') e,
       lateral (values ('b_empresa', e.empresa_id), ('b_dueno', e.dueno_id), ('b1', e.sede_id)) x(clave, id);
with s as (
  insert into public.sedes (empresa_id, nombre, tipo)
  select id, 'A segunda', 'tienda' from fx where clave = 'a_empresa'
  returning id
)
insert into fx select 'a2', id from s;
insert into fx values ('vendedor', pruebas.crear_usuario('vendedor.p@prueba.test')),
                      ('sin_empresa', pruebas.crear_usuario('sin.p@prueba.test'));
insert into public.membresias (empresa_id, usuario_id, rol)
select (select id from fx where clave = 'a_empresa'), (select id from fx where clave = 'vendedor'), 'vendedor';

create function pg_temp.fx(p_clave text) returns uuid
language sql stable as $$ select id from fx where clave = p_clave $$;
-- precio_para de la variante de A, con lo que cada caso quiere variar.
create function pg_temp.precio(p_cantidad numeric default 1, p_sede text default null, p_fecha timestamptz default now())
returns numeric language sql stable as $$
  select public.precio_para(pg_temp.fx('variante'), null, p_cantidad, pg_temp.fx(p_sede), p_fecha)
$$;
grant select, insert on fx to authenticated, anon;
grant execute on function pg_temp.fx(text), pg_temp.precio(numeric, text, timestamptz) to authenticated, anon;

select pruebas.actuar_como(pg_temp.fx('b_dueno'));
insert into fx select 'b_variante', variante_id from public.crear_producto('Producto B', p_precio => 999);
insert into fx select 'b_precio', id from public.precios;
reset role;

select pruebas.actuar_como(pg_temp.fx('a_dueno'));
insert into fx select 'variante', variante_id from public.crear_producto('Vidrio templado');

-- 1. Sin precio
select is(pg_temp.precio(), null, 'sin precio devuelve null, no cero');

-- 2. General y por cantidad
select lives_ok($$select public.poner_precio(pg_temp.fx('variante'), 1000)$$, 'precio general');
select lives_ok($$select public.poner_precio(pg_temp.fx('variante'), 800, null, 12)$$, 'precio desde 12');
select is(pg_temp.precio(1), 1000::numeric, '1 unidad: general');
select is(pg_temp.precio(11.99), 1000::numeric, 'justo antes de 12: general');
select is(pg_temp.precio(12), 800::numeric, 'justo en 12: por cantidad');
select is(pg_temp.precio(500), 800::numeric, 'más de 12: por cantidad');
select is(pg_temp.precio(0.35), 1000::numeric, '0,350 kg usa el precio desde 1');

-- 3. Por sede
select lives_ok($$select public.poner_precio(pg_temp.fx('variante'), 1100, pg_temp.fx('a1'))$$, 'precio de la sede A1');
select is(pg_temp.precio(1, 'a1'), 1100::numeric, 'A1 usa su precio');
select is(pg_temp.precio(1, 'a2'), 1000::numeric, 'A2 usa el general');
select is(pg_temp.precio(1), 1000::numeric, 'sin sede, el general');
select is(pg_temp.precio(12, 'a1'), 1100::numeric,
  'el precio de la sede gana aunque el general tenga descuento por cantidad');

-- 4. Quitar el de la sede vuelve al general
select lives_ok(
  $$select public.quitar_precio(id) from public.precios where sede_id = pg_temp.fx('a1')$$, 'quita el precio de A1');
select is(pg_temp.precio(1, 'a1'), 1000::numeric, 'A1 vuelve al general');
select throws_ok(
  $$select public.quitar_precio(id) from public.precios where sede_id = pg_temp.fx('a1')$$,
  'P0001', 'precio_no_valido', 'un precio ya cerrado no se quita otra vez');

-- 5. Historial: el precio general empezó hace 10 días y cambia hoy
reset role;
update public.precios set vigente_desde = now() - interval '10 days'
 where variante_id = pg_temp.fx('variante') and cantidad_minima = 1 and sede_id is null;
select pruebas.actuar_como(pg_temp.fx('a_dueno'));
select is(
  public.poner_precio(pg_temp.fx('variante'), 1000),
  (select id from public.precios where variante_id = pg_temp.fx('variante') and cantidad_minima = 1
      and sede_id is null and vigente_hasta is null),
  'poner el mismo precio no crea otra fila');
select lives_ok($$select public.poner_precio(pg_temp.fx('variante'), 1200)$$, 'cambia el precio');
select is(pg_temp.precio(), 1200::numeric, 'hoy rige el nuevo');
select is(pg_temp.precio(1, null, now() - interval '1 second'), 1000::numeric, 'hasta justo antes regía el viejo');
select is(pg_temp.precio(1, null, now() - interval '10 days'), 1000::numeric, 'el inicio está incluido');
select is(pg_temp.precio(1, null, now() - interval '11 days'), null, 'antes no había precio');
select results_eq(
  $$select precio, vigente_hasta is null from public.precios
     where variante_id = pg_temp.fx('variante') and cantidad_minima = 1 and sede_id is null order by vigente_desde$$,
  $$values (1000::numeric, false), (1200, true)$$, 'el precio viejo queda en el historial');
select lives_ok($$select public.poner_precio(pg_temp.fx('variante'), 1300)$$,
  'dos cambios en la misma transacción no fallan');
select is(pg_temp.precio(), 1300::numeric, 'y rige el último');

-- 6. Datos no válidos
select throws_ok($$select pg_temp.precio(0)$$, 'P0001', 'cantidad_no_valida', 'cantidad cero');
select throws_ok($$select pg_temp.precio('NaN')$$, 'P0001', 'cantidad_no_valida', 'cantidad NaN');
select throws_ok($$select public.poner_precio(pg_temp.fx('variante'), -1)$$, 'P0001', 'precio_no_valido', 'precio negativo');
select throws_ok($$select public.poner_precio(pg_temp.fx('variante'), 1, null, 0)$$,
  'P0001', 'cantidad_no_valida', 'cantidad mínima menor que 1');
select throws_ok($$select public.precio_para(pg_temp.fx('variante'), gen_random_uuid())$$,
  'P0001', 'cliente_no_valido', 'con cliente falla mientras no exista la tabla clientes');

-- 7. Aislamiento
select throws_ok($$select public.precio_para(pg_temp.fx('b_variante'))$$,
  'P0001', 'variante_no_valida', 'A no consulta el precio de B');
select throws_ok($$select public.poner_precio(pg_temp.fx('b_variante'), 1)$$,
  'P0001', 'variante_no_valida', 'A no pone precios en B');
select throws_ok($$select public.quitar_precio(pg_temp.fx('b_precio'))$$,
  'P0001', 'precio_no_valido', 'A no quita precios de B');
select throws_ok($$select pg_temp.precio(1, 'b1')$$, 'P0001', 'sede_no_valida', 'A no consulta con una sede de B');
select throws_ok($$select public.poner_precio(pg_temp.fx('variante'), 1, pg_temp.fx('b1'))$$,
  'P0001', 'sede_no_valida', 'A no pone precio en una sede de B');

-- 8. Roles
reset role;
select pruebas.actuar_como(pg_temp.fx('vendedor'));
select is(pg_temp.precio(), 1300::numeric, 'el vendedor consulta el precio');
select throws_ok($$select public.poner_precio(pg_temp.fx('variante'), 1)$$,
  'P0001', 'rol_no_permitido', 'el vendedor no cambia precios');
select throws_ok($$update public.precios set precio = 1$$, '42501', null, 'ni editando la tabla');
reset role;
select pruebas.actuar_como(pg_temp.fx('sin_empresa'));
select throws_ok($$select pg_temp.precio()$$, 'P0001', 'rol_no_permitido', 'sin empresa no hay precio');

select * from finish();
rollback;
