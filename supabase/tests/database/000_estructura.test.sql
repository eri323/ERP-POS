begin;
select plan(4);

select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity),
  0::bigint,
  'ninguna tabla de public sin RLS'
);

select is(
  (select count(*)
     from information_schema.tables t
    where t.table_schema = 'public'
      and t.table_type = 'BASE TABLE'
      and t.table_name not in ('planes', 'empresas', 'perfiles')
      and not exists (
        select 1 from information_schema.columns c
         where c.table_schema = 'public'
           and c.table_name = t.table_name
           and c.column_name = 'empresa_id'
           and c.is_nullable = 'NO')),
  0::bigint,
  'toda tabla de empresa tiene empresa_id NOT NULL'
);

select is(
  (select count(*)
     from information_schema.role_table_grants
    where table_schema = 'public'
      and grantee in ('anon', 'authenticated')
      and privilege_type in ('DELETE', 'TRUNCATE')),
  0::bigint,
  'nadie borra desde la API'
);

select is(
  (select count(*)
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
      and (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        or has_any_column_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, REFERENCES'))),
  0::bigint,
  'anon no tiene ningún privilegio sobre las tablas de public'
);

select * from finish();
rollback;
