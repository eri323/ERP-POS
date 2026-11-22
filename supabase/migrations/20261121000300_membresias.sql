-- Membresías: perfil automático por usuario, y alta y cambio de membresías solo por el dueño.
-- Ver docs/modelo-de-datos.md, secciones 0 y 3.

-- ---------------------------------------------------------------------------
-- 1. Perfil automático. Es la única vía por la que se crean perfiles.
-- ---------------------------------------------------------------------------
create function privado.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), new.email, ''));
  return new;
end;
$$;

revoke execute on function privado.crear_perfil_de_usuario() from public, anon, authenticated;

create trigger crear_perfil_de_usuario
  after insert on auth.users
  for each row execute function privado.crear_perfil_de_usuario();

-- ---------------------------------------------------------------------------
-- 2. Validaciones comunes (privadas: solo las llaman las funciones de abajo).
-- ---------------------------------------------------------------------------
-- Falla con rol_no_valido si el rol no es asignable. 'dueno' no se asigna por aquí: el dueño
-- solo nace en crear_empresa.
create function privado.validar_rol_asignable(p_rol text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_rol is null or p_rol not in ('admin_sede', 'vendedor', 'consulta') then
    raise exception using errcode = 'P0001', message = 'rol_no_valido';
  end if;
end;
$$;

-- Falla con sede_no_valida si alguna sede (o un null) no es de la empresa. Se valida antes de
-- insertar para no depender del error de la FK.
create function privado.validar_sedes_de_empresa(p_empresa_id uuid, p_sedes uuid[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (select 1
               from unnest(coalesce(p_sedes, '{}'::uuid[])) as x(sede_id)
              where not exists (select 1
                                  from public.sedes s
                                 where s.empresa_id = p_empresa_id
                                   and s.id = x.sede_id)) then
    raise exception using errcode = 'P0001', message = 'sede_no_valida';
  end if;
end;
$$;

revoke execute on function privado.validar_rol_asignable(text) from public, anon, authenticated;
revoke execute on function privado.validar_sedes_de_empresa(uuid, uuid[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Alta de un usuario en la empresa del dueño.
-- ---------------------------------------------------------------------------
create function public.asignar_membresia(p_usuario_id uuid, p_rol text, p_sedes uuid[])
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa   uuid := privado.empresa_actual();
  v_membresia uuid;
begin
  if v_empresa is null or privado.rol_actual() is distinct from 'dueno' then
    raise exception using errcode = 'P0001', message = 'rol_no_permitido';
  end if;

  perform privado.validar_rol_asignable(p_rol);

  if p_usuario_id is null or not exists (select 1 from auth.users u where u.id = p_usuario_id) then
    raise exception using errcode = 'P0001', message = 'usuario_no_existe';
  end if;

  if exists (select 1 from public.membresias m where m.usuario_id = p_usuario_id) then
    raise exception using errcode = 'P0001', message = 'usuario_ya_tiene_empresa';
  end if;

  perform privado.validar_sedes_de_empresa(v_empresa, p_sedes);

  insert into public.membresias (empresa_id, usuario_id, rol, creado_por)
  values (v_empresa, p_usuario_id, p_rol, (select auth.uid()))
  returning id into v_membresia;

  insert into public.membresia_sedes (empresa_id, membresia_id, sede_id, creado_por)
  select distinct v_empresa, v_membresia, x.sede_id, (select auth.uid())
    from unnest(coalesce(p_sedes, '{}'::uuid[])) as x(sede_id);

  return v_membresia;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Cambio de rol, sedes y activa de una membresía de la empresa del dueño. Las sedes se
--    reemplazan: membresia_sedes es una tabla de asignación, no un libro ni un documento.
-- ---------------------------------------------------------------------------
create function public.actualizar_membresia(
  p_membresia_id uuid,
  p_rol          text,
  p_sedes        uuid[],
  p_activa       boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_empresa uuid := privado.empresa_actual();
  v_usuario uuid;
begin
  if v_empresa is null or privado.rol_actual() is distinct from 'dueno' then
    raise exception using errcode = 'P0001', message = 'rol_no_permitido';
  end if;

  select m.usuario_id into v_usuario
    from public.membresias m
   where m.id = p_membresia_id
     and m.empresa_id = v_empresa
     for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'membresia_no_valida';
  end if;

  if v_usuario = (select auth.uid()) then
    raise exception using errcode = 'P0001', message = 'no_puede_cambiarse_a_si_mismo';
  end if;

  perform privado.validar_rol_asignable(p_rol);
  perform privado.validar_sedes_de_empresa(v_empresa, p_sedes);

  if p_activa is null then
    raise exception using errcode = 'P0001', message = 'datos_incompletos';
  end if;

  update public.membresias
     set rol = p_rol,
         activa = p_activa
   where id = p_membresia_id
     and empresa_id = v_empresa;

  delete from public.membresia_sedes ms
   where ms.empresa_id = v_empresa
     and ms.membresia_id = p_membresia_id;

  insert into public.membresia_sedes (empresa_id, membresia_id, sede_id, creado_por)
  select distinct v_empresa, p_membresia_id, x.sede_id, (select auth.uid())
    from unnest(coalesce(p_sedes, '{}'::uuid[])) as x(sede_id);
end;
$$;

revoke execute on function public.asignar_membresia(uuid, text, uuid[]) from public, anon;
revoke execute on function public.actualizar_membresia(uuid, text, uuid[], boolean) from public, anon;
grant execute on function public.asignar_membresia(uuid, text, uuid[]) to authenticated;
grant execute on function public.actualizar_membresia(uuid, text, uuid[], boolean) to authenticated;
