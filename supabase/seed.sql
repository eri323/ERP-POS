-- Ayudas para los tests pgTAP. Solo existen en local (el seed no corre en producción).
create schema if not exists pruebas;

create or replace function pruebas.crear_usuario(p_email text)
returns uuid
language plpgsql
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role, instance_id)
  values (v_id, p_email, 'authenticated', 'authenticated',
          '00000000-0000-0000-0000-000000000000');
  return v_id;
end;
$$;

create or replace function pruebas.actuar_como(p_usuario uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
end;
$$;

create or replace function pruebas.actuar_como_anonimo()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Empresa con una sede tienda y su dueño (perfil por el trigger, membresía 'dueno'), dada de alta con
-- public.crear_empresa, como lo hace la plataforma. Queda en prueba desde hoy.
create or replace function pruebas.crear_empresa_de_prueba(p_nombre text)
returns table (empresa_id uuid, dueno_id uuid, sede_id uuid)
language plpgsql
as $$
declare
  v_empresa uuid;
  v_dueno   uuid;
  v_sede    uuid;
begin
  v_dueno := pruebas.crear_usuario(
    'dueno.' || replace(gen_random_uuid()::text, '-', '') || '@prueba.test');

  -- El perfil lo crea el trigger de auth.users; aquí solo se le pone un nombre legible.
  update public.perfiles set nombre = 'Dueño ' || p_nombre where id = v_dueno;

  v_empresa := public.crear_empresa(v_dueno, p_nombre, null, null, p_nombre || ' principal');

  select s.id into strict v_sede from public.sedes s where s.empresa_id = v_empresa;

  return query select v_empresa, v_dueno, v_sede;
end;
$$;

grant usage on schema pruebas to authenticated, anon;
grant execute on all functions in schema pruebas to authenticated, anon;
