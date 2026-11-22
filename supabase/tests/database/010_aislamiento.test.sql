-- Aislamiento entre empresas: un usuario de A no ve ni toca nada de B.
begin;
select plan(21);

-- Fixture (como postgres): empresas A y B, y un usuario sin membresía.
create temp table fx (clave text primary key, id uuid not null);

insert into fx (clave, id)
select x.clave, x.id
  from pruebas.crear_empresa_de_prueba('Tienda A') e,
       lateral (values ('a_empresa', e.empresa_id), ('a_dueno', e.dueno_id), ('a_sede', e.sede_id)) x(clave, id);

insert into fx (clave, id)
select x.clave, x.id
  from pruebas.crear_empresa_de_prueba('Tienda B') e,
       lateral (values ('b_empresa', e.empresa_id), ('b_dueno', e.dueno_id), ('b_sede', e.sede_id)) x(clave, id);

insert into fx (clave, id) values ('sin_empresa', pruebas.crear_usuario('sin_empresa@prueba.test'));

create function pg_temp.fx(p_clave text) returns uuid
language sql stable as $$ select id from fx where clave = p_clave $$;

grant select on fx to authenticated, anon;
grant execute on function pg_temp.fx(text) to authenticated, anon;

-- 1. Dueño de A: solo ve lo suyo.
select pruebas.actuar_como(pg_temp.fx('a_dueno'));

select results_eq(
  'select id from public.empresas',
  array[pg_temp.fx('a_empresa')],
  'el dueño de A solo ve la empresa A'
);

select is(
  (select count(*) from public.sedes where empresa_id = pg_temp.fx('b_empresa')),
  0::bigint,
  'el dueño de A no ve sedes de B'
);

select is(
  (select count(*) from public.membresias where empresa_id = pg_temp.fx('b_empresa')),
  0::bigint,
  'el dueño de A no ve membresías de B'
);

select is(
  (select count(*) from public.perfiles where id = pg_temp.fx('b_dueno')),
  0::bigint,
  'el dueño de A no ve el perfil del dueño de B'
);

select is(
  (select count(*) from public.perfiles where id = pg_temp.fx('a_dueno')),
  1::bigint,
  'el dueño de A ve su propio perfil'
);

select is(privado.empresa_actual(), pg_temp.fx('a_empresa'), 'empresa_actual() del dueño de A es A');
select is(privado.rol_actual(), 'dueno', 'rol_actual() del dueño de A es dueno');
select ok(privado.puede_operar_en_sede(pg_temp.fx('a_sede')), 'el dueño de A opera en su sede');
select ok(not privado.puede_operar_en_sede(pg_temp.fx('b_sede')), 'el dueño de A no opera en la sede de B');

-- 2. Dueño de A: no escribe en B.
select throws_ok(
  format($$insert into public.sedes (empresa_id, nombre, tipo, direccion) values (%L, 'x', 'tienda', 'x')$$,
         pg_temp.fx('b_empresa')),
  '42501', null,
  'el dueño de A no crea sedes en B'
);

select throws_ok(
  format($$update public.membresias set rol = 'vendedor' where empresa_id = %L$$, pg_temp.fx('b_empresa')),
  '42501', null,
  'el dueño de A no cambia roles de B'
);

select throws_ok(
  format($$update public.membresias set rol = 'vendedor' where usuario_id = %L$$, pg_temp.fx('a_dueno')),
  '42501', null,
  'nadie edita su propia membresía desde la API'
);

-- 3. Perfiles: cada uno edita solo el suyo.
update public.perfiles set nombre = 'Dueño A editado' where id = pg_temp.fx('a_dueno');
update public.perfiles set nombre = 'hackeado' where id = pg_temp.fx('b_dueno');

reset role;
select is(
  (select nombre from public.perfiles where id = pg_temp.fx('a_dueno')),
  'Dueño A editado',
  'el dueño de A edita su perfil'
);
select isnt(
  (select nombre from public.perfiles where id = pg_temp.fx('b_dueno')),
  'hackeado',
  'el dueño de A no edita el perfil de B'
);

-- 4. Usuario sin membresía: empresa_actual() es null, sin error, y no ve nada.
select pruebas.actuar_como(pg_temp.fx('sin_empresa'));

select is(privado.empresa_actual(), null, 'sin membresía, empresa_actual() es null');
select is((select count(*) from public.empresas), 0::bigint, 'sin membresía no ve empresas');

-- 5. Anónimo: ni siquiera puede consultar.
reset role;
select pruebas.actuar_como_anonimo();

select throws_ok('select * from public.empresas', '42501', null, 'el anónimo no lee empresas');

-- 6. Sede inactiva: ni el dueño opera en ella.
reset role;
update public.sedes set activa = false where id = pg_temp.fx('a_sede');
select pruebas.actuar_como(pg_temp.fx('a_dueno'));

select ok(not privado.puede_operar_en_sede(pg_temp.fx('a_sede')),
  'el dueño no opera en una sede inactiva');

-- 7. Empresa inactiva: su dueño queda sin empresa y no ve nada.
reset role;
update public.empresas set activa = false where id = pg_temp.fx('a_empresa');
select pruebas.actuar_como(pg_temp.fx('a_dueno'));

select is(privado.empresa_actual(), null, 'empresa inactiva: empresa_actual() es null');
select is(privado.rol_actual(), null, 'empresa inactiva: rol_actual() es null');
select is((select count(*) from public.sedes), 0::bigint, 'empresa inactiva: no ve sus sedes');

select * from finish();
rollback;
