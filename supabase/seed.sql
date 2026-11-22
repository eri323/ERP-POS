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

-- Empresa con una sede tienda y su dueño (con perfil y membresía 'dueno').
-- Inserta directo, como postgres. La Task 3 la cambia para que use crear_empresa.
create or replace function pruebas.crear_empresa_de_prueba(p_nombre text)
returns table (empresa_id uuid, dueno_id uuid, sede_id uuid)
language plpgsql
as $$
declare
  v_empresa uuid;
  v_dueno   uuid;
  v_sede    uuid;
begin
  insert into public.empresas (nombre) values (p_nombre) returning id into v_empresa;

  insert into public.sedes (empresa_id, nombre, tipo, direccion)
  values (v_empresa, p_nombre || ' principal', 'tienda', 'Calle 1')
  returning id into v_sede;

  v_dueno := pruebas.crear_usuario(
    'dueno.' || replace(v_empresa::text, '-', '') || '@prueba.test');

  insert into public.perfiles (id, nombre) values (v_dueno, 'Dueño ' || p_nombre);

  insert into public.membresias (empresa_id, usuario_id, rol)
  values (v_empresa, v_dueno, 'dueno');

  return query select v_empresa, v_dueno, v_sede;
end;
$$;

grant usage on schema pruebas to authenticated, anon;
grant execute on all functions in schema pruebas to authenticated, anon;
