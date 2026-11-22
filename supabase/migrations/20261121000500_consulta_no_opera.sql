-- El rol 'consulta' solo lee: no vende ni abre caja, aunque tenga una sede asignada
-- (docs/diseno/plan-mvp.md). puede_operar_en_sede pasa a exigir un rol que opere.
create or replace function privado.puede_operar_en_sede(p_sede_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.membresias m
      join public.empresas e
        on e.id = m.empresa_id
      join public.sedes s
        on s.empresa_id = m.empresa_id
       and s.id = p_sede_id
     where m.usuario_id = (select auth.uid())
       and m.activa
       and e.activa
       and s.activa
       and m.rol <> 'consulta'
       and (m.rol = 'dueno'
            or exists (select 1
                         from public.membresia_sedes ms
                        where ms.empresa_id = m.empresa_id
                          and ms.membresia_id = m.id
                          and ms.sede_id = s.id))
  );
$$;

revoke execute on function privado.puede_operar_en_sede(uuid) from public, anon;
grant execute on function privado.puede_operar_en_sede(uuid) to authenticated;
