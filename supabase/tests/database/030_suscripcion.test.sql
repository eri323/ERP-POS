-- Suscripción: el estado se deriva de las fechas; crear_empresa deja la empresa en prueba.
begin;
select plan(32);

-- Fixture (como postgres): una empresa con su dueño y un vendedor.
create temp table fx (clave text primary key, id uuid not null);

insert into fx (clave, id)
select x.clave, x.id
  from pruebas.crear_empresa_de_prueba('Tienda S') e,
       lateral (values ('empresa', e.empresa_id), ('dueno', e.dueno_id), ('sede', e.sede_id)) x(clave, id);

insert into fx (clave, id) values ('vendedor', pruebas.crear_usuario('vendedor.s@prueba.test'));
insert into fx (clave, id) values ('sin_empresa', pruebas.crear_usuario('sin_empresa.s@prueba.test'));

insert into public.membresias (empresa_id, usuario_id, rol)
select (select id from fx where clave = 'empresa'), (select id from fx where clave = 'vendedor'), 'vendedor';

create function pg_temp.fx(p_clave text) returns uuid
language sql stable as $$ select id from fx where clave = p_clave $$;

create function pg_temp.hoy() returns date
language sql stable as $$ select (now() at time zone 'America/Bogota')::date $$;

grant select on fx to authenticated, anon;
grant execute on function pg_temp.fx(text) to authenticated, anon;

-- 1. Lo que deja crear_empresa.
select results_eq(
  format($$select es_prueba, periodo_inicio, periodo_fin, cancelada_en is null
             from public.suscripciones where empresa_id = %L$$, pg_temp.fx('empresa')),
  format($$values (true, %L::date, %L::date, true)$$, pg_temp.hoy(), pg_temp.hoy() + 13),
  'crear_empresa deja una prueba de 14 días contando el de alta'
);

select is(public.estado_suscripcion(pg_temp.fx('empresa'), pg_temp.hoy() + 13), 'prueba',
  'recién creada: el día 14 sigue en prueba');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), pg_temp.hoy() + 14), 'restringida',
  'recién creada: el día 15 ya no es prueba');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), null), 'prueba',
  'fecha NULL se toma como hoy');

select results_eq(
  format($$select rol from public.membresias where usuario_id = %L$$, pg_temp.fx('dueno')),
  array['dueno'],
  'crear_empresa deja al dueño con membresía dueno'
);

select results_eq(
  format($$select tipo from public.sedes where empresa_id = %L$$, pg_temp.fx('empresa')),
  array['tienda'],
  'crear_empresa crea una sede tienda'
);

-- 2. En prueba, periodo_fin = 2026-12-01.
update public.suscripciones set periodo_fin = '2026-12-01', periodo_inicio = '2026-11-17'
 where empresa_id = pg_temp.fx('empresa');

select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-01'), 'prueba', 'prueba: último día');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-02'), 'restringida', 'prueba vencida: restringida sin pasar por mora');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-31'), 'restringida', 'prueba: día 30 restringida');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2027-01-01'), 'suspendida', 'prueba: día 31 suspendida');

-- 3. Pagada.
update public.suscripciones set es_prueba = false where empresa_id = pg_temp.fx('empresa');

select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-01'), 'activa', 'pagada: último día activa');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-02'), 'en_mora', 'pagada: día 1 en mora');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-06'), 'en_mora', 'pagada: día 5 en mora');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-07'), 'restringida', 'pagada: día 6 restringida');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-12-31'), 'restringida', 'pagada: día 30 restringida');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2027-01-01'), 'suspendida', 'pagada: día 31 suspendida');

-- 4. Cancelada, en cualquier fecha.
update public.suscripciones set cancelada_en = now() where empresa_id = pg_temp.fx('empresa');

select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2026-11-21'), 'cancelada', 'cancelada dentro del periodo');
select is(public.estado_suscripcion(pg_temp.fx('empresa'), '2027-06-01'), 'cancelada', 'cancelada después de suspendida');

update public.suscripciones set cancelada_en = null where empresa_id = pg_temp.fx('empresa');

-- 5. empresa_puede_operar, como dueño, con la fecha de hoy.
--    Restringida (pagada, día 10).
update public.suscripciones set periodo_inicio = pg_temp.hoy() - 40, periodo_fin = pg_temp.hoy() - 10
 where empresa_id = pg_temp.fx('empresa');
select pruebas.actuar_como(pg_temp.fx('dueno'));
select is(privado.empresa_puede_operar('operar'), false, 'restringida: no opera');
select is(privado.empresa_puede_operar('cerrar_caja'), true, 'restringida: sí cierra caja');
reset role;

--    Suspendida (día 40).
update public.suscripciones set periodo_inicio = pg_temp.hoy() - 70, periodo_fin = pg_temp.hoy() - 40
 where empresa_id = pg_temp.fx('empresa');
select pruebas.actuar_como(pg_temp.fx('dueno'));
select is(privado.empresa_puede_operar('operar'), false, 'suspendida: no opera');
select is(privado.empresa_puede_operar('cerrar_caja'), false, 'suspendida: no cierra caja');
reset role;

--    En mora (día 3).
update public.suscripciones set periodo_inicio = pg_temp.hoy() - 33, periodo_fin = pg_temp.hoy() - 3
 where empresa_id = pg_temp.fx('empresa');
select pruebas.actuar_como(pg_temp.fx('dueno'));
select is(privado.empresa_puede_operar(), true, 'en mora: opera (acción por defecto)');
select is(privado.empresa_puede_operar('cerrar_caja'), true, 'en mora: cierra caja');

-- 6. mi_estado_operativo en mora: el aviso solo lo ve el dueño.
select is(public.mi_estado_operativo(), 'en_mora', 'en mora: el dueño ve en_mora');
reset role;

select pruebas.actuar_como(pg_temp.fx('vendedor'));
select is(public.mi_estado_operativo(), 'activa', 'en mora: el vendedor ve activa');
select is((select count(*) from public.suscripciones), 0::bigint, 'el vendedor no ve la suscripción');
reset role;

-- 7. Sin empresa.
select pruebas.actuar_como(pg_temp.fx('sin_empresa'));
select is(privado.empresa_puede_operar(), false, 'sin empresa: no opera');
select is(public.mi_estado_operativo(), null, 'sin empresa: mi_estado_operativo es null');

-- 8. authenticated no da de alta empresas ni consulta estados ajenos.
select throws_ok(
  format($$select public.crear_empresa(%L, 'x', null, null, 'x')$$, pg_temp.fx('sin_empresa')),
  '42501', null,
  'authenticated no ejecuta crear_empresa'
);
select throws_ok(
  format($$select public.estado_suscripcion(%L)$$, pg_temp.fx('empresa')),
  '42501', null,
  'authenticated no ejecuta estado_suscripcion'
);
reset role;

-- 9. Un usuario, una empresa.
select throws_ok(
  format($$select public.crear_empresa(%L, 'Otra', null, null, 'Otra principal')$$, pg_temp.fx('dueno')),
  'P0001', 'usuario_ya_tiene_empresa',
  'crear_empresa falla si el dueño ya tiene empresa'
);

select * from finish();
rollback;
