-- Membresías: el alta y el cambio de rol y sedes solo los hace el dueño, desde funciones.
begin;
select plan(49);

-- Fixture (como postgres): empresa A con sedes A1 y A2, empresa B con sede B1, y usuarios sin
-- empresa: vendedor_a, nuevo y sin_empresa.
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
  select id, 'Tienda A segunda', 'tienda' from fx where clave = 'a_empresa'
  returning id
)
insert into fx (clave, id) select 'a2', id from s;

insert into fx (clave, id) values ('vendedor_a', pruebas.crear_usuario('vendedor_a@prueba.test'));
insert into fx (clave, id) values ('nuevo', pruebas.crear_usuario('nuevo@prueba.test'));
insert into fx (clave, id) values ('sin_empresa', pruebas.crear_usuario('sin_empresa.m@prueba.test'));

insert into fx (clave, id)
select 'a_mia', m.id from public.membresias m where m.usuario_id = (select id from fx where clave = 'a_dueno');

create function pg_temp.fx(p_clave text) returns uuid
language sql stable as $$ select id from fx where clave = p_clave $$;

grant select, insert on fx to authenticated, anon;
grant execute on function pg_temp.fx(text) to authenticated, anon;

-- 1. Perfiles automáticos: todo usuario nuevo de auth.users tiene perfil.
select is(
  (select count(*) from public.perfiles where id = pg_temp.fx('nuevo')),
  1::bigint,
  'un usuario nuevo tiene perfil'
);

insert into auth.users (id, email, aud, role, instance_id, raw_user_meta_data)
values (gen_random_uuid(), 'ana@prueba.test', 'authenticated', 'authenticated',
        '00000000-0000-0000-0000-000000000000', '{"nombre": "Ana Pérez"}');

select is(
  (select p.nombre from public.perfiles p join auth.users u on u.id = p.id
    where u.email = 'ana@prueba.test'),
  'Ana Pérez',
  'el perfil toma el nombre de raw_user_meta_data'
);

select is(
  (select count(*) from auth.users u where not exists (select 1 from public.perfiles p where p.id = u.id)),
  0::bigint,
  'ningún usuario sin perfil'
);

-- 2. El dueño de A da de alta a vendedor_a en la sede A1.
select pruebas.actuar_como(pg_temp.fx('a_dueno'));

insert into fx (clave, id)
values ('m_vendedor_a',
        public.asignar_membresia(pg_temp.fx('vendedor_a'), 'vendedor', array[pg_temp.fx('a1')]));

select isnt(pg_temp.fx('m_vendedor_a'), null, 'asignar_membresia devuelve el id de la membresía');

select results_eq(
  format($$select empresa_id, usuario_id, rol, activa from public.membresias where id = %L$$,
         pg_temp.fx('m_vendedor_a')),
  format($$values (%L::uuid, %L::uuid, 'vendedor'::text, true)$$,
         pg_temp.fx('a_empresa'), pg_temp.fx('vendedor_a')),
  'la membresía queda en la empresa del dueño, con el rol pedido y activa'
);

select results_eq(
  format($$select sede_id from public.membresia_sedes where membresia_id = %L$$, pg_temp.fx('m_vendedor_a')),
  array[pg_temp.fx('a1')],
  'la membresía queda asignada solo a A1'
);

select is(
  (select count(*) from public.perfiles where id = pg_temp.fx('vendedor_a')),
  1::bigint,
  'el dueño de A ve el perfil de su vendedor'
);

select ok(privado.puede_operar_en_sede(pg_temp.fx('a1')), 'el dueño de A opera en A1');
select ok(privado.puede_operar_en_sede(pg_temp.fx('a2')), 'el dueño de A opera en A2 sin tenerla asignada');

-- 3. vendedor_a: es de A, opera solo en A1 y no se cambia a sí mismo.
reset role;
select pruebas.actuar_como(pg_temp.fx('vendedor_a'));

select is(privado.empresa_actual(), pg_temp.fx('a_empresa'), 'empresa_actual() de vendedor_a es A');
select is(privado.rol_actual(), 'vendedor', 'rol_actual() de vendedor_a es vendedor');
select ok(privado.puede_operar_en_sede(pg_temp.fx('a1')), 'vendedor_a opera en A1');
select ok(not privado.puede_operar_en_sede(pg_temp.fx('a2')), 'vendedor_a no opera en A2, que no tiene asignada');
select ok(not privado.puede_operar_en_sede(pg_temp.fx('b1')), 'vendedor_a no opera en B1');

select throws_ok(
  $$update public.membresias set rol = 'dueno'$$,
  '42501', null,
  'vendedor_a no se sube el rol por la API'
);

select throws_ok(
  format($$insert into public.membresia_sedes (empresa_id, membresia_id, sede_id) values (%L, %L, %L)$$,
         pg_temp.fx('a_empresa'), pg_temp.fx('m_vendedor_a'), pg_temp.fx('a2')),
  '42501', null,
  'vendedor_a no se asigna sedes por la API'
);

select throws_ok(
  format($$select public.asignar_membresia(%L, 'vendedor', array[%L]::uuid[])$$,
         pg_temp.fx('nuevo'), pg_temp.fx('a1')),
  'P0001', 'rol_no_permitido',
  'un vendedor no da de alta usuarios'
);

select throws_ok(
  format($$select public.actualizar_membresia(%L, 'admin_sede', array[%L, %L]::uuid[], true)$$,
         pg_temp.fx('m_vendedor_a'), pg_temp.fx('a1'), pg_temp.fx('a2')),
  'P0001', 'rol_no_permitido',
  'un vendedor no cambia su propia membresía'
);

-- 4. Dueño de A: validaciones de asignar_membresia.
reset role;
select pruebas.actuar_como(pg_temp.fx('a_dueno'));

select throws_ok(
  format($$select public.asignar_membresia(%L, 'vendedor', array[%L]::uuid[])$$,
         pg_temp.fx('nuevo'), pg_temp.fx('b1')),
  'P0001', 'sede_no_valida',
  'no se asigna una sede de otra empresa'
);

select throws_ok(
  format($$select public.asignar_membresia(%L, 'vendedor', array[%L, null]::uuid[])$$,
         pg_temp.fx('nuevo'), pg_temp.fx('a1')),
  'P0001', 'sede_no_valida',
  'una sede null no es válida'
);

select throws_ok(
  format($$select public.asignar_membresia(%L, 'dueno', array[%L]::uuid[])$$,
         pg_temp.fx('nuevo'), pg_temp.fx('a1')),
  'P0001', 'rol_no_valido',
  'no se crean dueños por asignar_membresia'
);

select throws_ok(
  format($$select public.asignar_membresia(%L, 'gerente', array[%L]::uuid[])$$,
         pg_temp.fx('nuevo'), pg_temp.fx('a1')),
  'P0001', 'rol_no_valido',
  'un rol que no existe no es válido'
);

select throws_ok(
  format($$select public.asignar_membresia(%L, 'vendedor', array[%L]::uuid[])$$,
         pg_temp.fx('vendedor_a'), pg_temp.fx('a1')),
  'P0001', 'usuario_ya_tiene_empresa',
  'un usuario con membresía no recibe otra'
);

select throws_ok(
  format($$select public.asignar_membresia(%L, 'vendedor', array[%L]::uuid[])$$,
         pg_temp.fx('b_dueno'), pg_temp.fx('a1')),
  'P0001', 'usuario_ya_tiene_empresa',
  'el dueño de A no se lleva al dueño de B'
);

select throws_ok(
  format($$select public.asignar_membresia(%L, 'vendedor', array[%L]::uuid[])$$,
         gen_random_uuid(), pg_temp.fx('a1')),
  'P0001', 'usuario_no_existe',
  'no se asigna un usuario que no existe'
);

select is(
  (select count(*) from public.membresias where usuario_id = pg_temp.fx('nuevo')),
  0::bigint,
  'los intentos fallidos no dejan membresía de nuevo'
);

-- 5. Dueño de A: validaciones de actualizar_membresia.
select throws_ok(
  format($$select public.actualizar_membresia(%L, 'vendedor', array[%L]::uuid[], true)$$,
         pg_temp.fx('a_mia'), pg_temp.fx('a1')),
  'P0001', 'no_puede_cambiarse_a_si_mismo',
  'el dueño no se cambia su propia membresía'
);

select throws_ok(
  format($$select public.actualizar_membresia(%L, 'dueno', array[%L]::uuid[], true)$$,
         pg_temp.fx('m_vendedor_a'), pg_temp.fx('a1')),
  'P0001', 'rol_no_valido',
  'no se asciende a nadie a dueño'
);

select throws_ok(
  format($$select public.actualizar_membresia(%L, 'vendedor', array[%L]::uuid[], true)$$,
         pg_temp.fx('m_vendedor_a'), pg_temp.fx('b1')),
  'P0001', 'sede_no_valida',
  'actualizar_membresia no asigna sedes de otra empresa'
);

-- 6. Dueño de B no toca membresías de A.
reset role;
select pruebas.actuar_como(pg_temp.fx('b_dueno'));

select throws_ok(
  format($$select public.actualizar_membresia(%L, 'vendedor', array[%L]::uuid[], false)$$,
         pg_temp.fx('m_vendedor_a'), pg_temp.fx('b1')),
  'P0001', 'membresia_no_valida',
  'el dueño de B no cambia la membresía de un vendedor de A'
);

-- 7. Dueño de A cambia las sedes de vendedor_a: se reemplazan.
reset role;
select pruebas.actuar_como(pg_temp.fx('a_dueno'));

select lives_ok(
  format($$select public.actualizar_membresia(%L, 'admin_sede', array[%L]::uuid[], true)$$,
         pg_temp.fx('m_vendedor_a'), pg_temp.fx('a2')),
  'el dueño de A cambia rol y sedes de vendedor_a'
);

reset role;
select pruebas.actuar_como(pg_temp.fx('vendedor_a'));

select is(privado.rol_actual(), 'admin_sede', 'vendedor_a ahora es admin_sede');
select ok(not privado.puede_operar_en_sede(pg_temp.fx('a1')), 'vendedor_a ya no opera en A1');
select ok(privado.puede_operar_en_sede(pg_temp.fx('a2')), 'vendedor_a ahora opera en A2');

-- 8. Dueño de A desactiva a vendedor_a: queda sin empresa y no ve nada.
reset role;
select pruebas.actuar_como(pg_temp.fx('a_dueno'));

select lives_ok(
  format($$select public.actualizar_membresia(%L, 'vendedor', array[%L]::uuid[], false)$$,
         pg_temp.fx('m_vendedor_a'), pg_temp.fx('a1')),
  'el dueño de A desactiva a vendedor_a'
);

reset role;
select pruebas.actuar_como(pg_temp.fx('vendedor_a'));

select is(privado.empresa_actual(), null, 'membresía inactiva: empresa_actual() es null');
select is(privado.rol_actual(), null, 'membresía inactiva: rol_actual() es null');
select ok(not privado.puede_operar_en_sede(pg_temp.fx('a1')), 'membresía inactiva: no opera en A1');
select is((select count(*) from public.sedes), 0::bigint, 'membresía inactiva: no ve sedes');

-- 9. Usuario sin empresa: todo da null o false, sin error.
reset role;
select pruebas.actuar_como(pg_temp.fx('sin_empresa'));

select is(privado.rol_actual(), null, 'sin empresa: rol_actual() es null');
select ok(not privado.puede_operar_en_sede(pg_temp.fx('a1')), 'sin empresa: no opera en A1');
select ok(not privado.puede_operar_en_sede(gen_random_uuid()), 'sin empresa: no opera en una sede que no existe');
select is(
  (select count(*) from public.perfiles where id <> pg_temp.fx('sin_empresa')),
  0::bigint,
  'sin empresa: no ve perfiles de otros'
);

-- 9b. Perfil sin nombre en los metadatos: queda '' y no copia el correo.
reset role;
insert into fx (clave, id) values ('sin_nombre', pruebas.crear_usuario('sin_nombre@prueba.test'));
select is(
  (select nombre from public.perfiles where id = pg_temp.fx('sin_nombre')),
  '',
  'perfil sin nombre en metadatos queda vacío, no copia el correo'
);

-- 9c. Consulta: solo lee, no opera en ninguna sede aunque la tenga asignada.
reset role;
insert into fx (clave, id) values ('consulta_a', pruebas.crear_usuario('consulta_a@prueba.test'));
select pruebas.actuar_como(pg_temp.fx('a_dueno'));
select lives_ok(
  format($$select public.asignar_membresia(%L, 'consulta', array[%L]::uuid[])$$,
         pg_temp.fx('consulta_a'), pg_temp.fx('a1')),
  'el dueño de A da de alta a un usuario de consulta en A1'
);

reset role;
select pruebas.actuar_como(pg_temp.fx('consulta_a'));
select is(privado.rol_actual(), 'consulta', 'consulta_a tiene rol consulta');
select ok(not privado.puede_operar_en_sede(pg_temp.fx('a1')),
  'consulta no opera en A1 aunque la tenga asignada');
select is((select count(*) from public.sedes), 2::bigint, 'consulta sí lee las sedes de su empresa');

-- 10. Anónimo: no ejecuta las funciones.
reset role;
select pruebas.actuar_como_anonimo();

select throws_ok(
  format($$select public.asignar_membresia(%L, 'vendedor', array[%L]::uuid[])$$,
         pg_temp.fx('nuevo'), pg_temp.fx('a1')),
  '42501', null,
  'el anónimo no ejecuta asignar_membresia'
);

select * from finish();
rollback;
