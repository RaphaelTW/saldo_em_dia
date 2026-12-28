-- Vínculos explícitos: somente o servidor pode ler ou gravar.
create table public.saldo_social_links (
  identity text primary key check (identity ~ '^[0-9a-f]{64}$'),
  provider text not null check (provider in ('google','discord','github')),
  email_hash text not null check (email_hash ~ '^[0-9a-f]{64}$'),
  owner text not null references public.saldo_accounts(owner) on delete cascade,
  created_at timestamptz not null default now(),
  unique(owner, provider)
);
alter table public.saldo_social_links enable row level security;
revoke all on public.saldo_social_links from public, anon, authenticated, service_role;
grant select, insert on public.saldo_social_links to service_role;

-- A auditoria diária já existente passa a cobrir a tabela de vínculos.
create or replace function saldo_private.check_permissions() returns void
language plpgsql security invoker set search_path = ''
as $$
declare r text;
begin
 if not (select relrowsecurity from pg_catalog.pg_class where oid='public.saldo_accounts'::regclass)
 or not (select relrowsecurity from pg_catalog.pg_class where oid='saldo_private.buckets'::regclass)
 or not (select relrowsecurity from pg_catalog.pg_class where oid='public.saldo_social_links'::regclass) then
   raise exception 'Saldo: RLS não está ativo';
 end if;
 foreach r in array array['anon','authenticated'] loop
  if pg_catalog.has_table_privilege(r,'public.saldo_accounts','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  or pg_catalog.has_table_privilege(r,'public.saldo_social_links','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  or pg_catalog.has_schema_privilege(r,'saldo_private','USAGE,CREATE')
  or pg_catalog.has_function_privilege(r,'public.saldo_key()','EXECUTE')
  or pg_catalog.has_function_privilege(r,'public.saldo_limit(text,integer,integer)','EXECUTE')
  or pg_catalog.has_function_privilege(r,'public.saldo_delete_account(text,bigint,text)','EXECUTE') then
   raise exception 'Saldo: permissão pública inesperada';
  end if;
 end loop;
end;
$$;
revoke all on function saldo_private.check_permissions() from public,anon,authenticated;
select saldo_private.check_permissions();
