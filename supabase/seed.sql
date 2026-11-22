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

grant usage on schema pruebas to authenticated, anon;
grant execute on all functions in schema pruebas to authenticated, anon;
