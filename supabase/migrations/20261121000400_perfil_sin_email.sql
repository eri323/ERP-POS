-- El perfil sin nombre queda con '' y no copia el correo: el correo no se muestra al resto de la
-- empresa (perfiles es legible por los compañeros). Redefine la función de 20261121000300.
create or replace function privado.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), ''));
  return new;
end;
$$;

revoke execute on function privado.crear_perfil_de_usuario() from public, anon, authenticated;
