alter table public.saldo_accounts add column if not exists reminder_enabled boolean not null default false;
create index if not exists saldo_reminders_opt_in on public.saldo_accounts(owner) where active and reminder_enabled;
create extension if not exists pg_cron;
create extension if not exists pg_net;
-- Verificação diária de privilégios: sem acesso público às contas, ao Vault ou aos RPCs.
create or replace function saldo_private.check_permissions() returns void
language plpgsql security invoker set search_path = ''
as $$
declare r text;
begin
 if not (select relrowsecurity from pg_catalog.pg_class where oid='public.saldo_accounts'::regclass)
 or not (select relrowsecurity from pg_catalog.pg_class where oid='saldo_private.buckets'::regclass) then
   raise exception 'Saldo: RLS não está ativo';
 end if;
 foreach r in array array['anon','authenticated'] loop
  if pg_catalog.has_table_privilege(r,'public.saldo_accounts','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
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
select cron.schedule('saldo-permission-audit','20 11 * * *',$$select saldo_private.check_permissions();$$);
-- 09:00 em São Paulo (12:00 UTC): apenas aparelhos com lembretes ativados.
-- O segredo enviado é um HMAC dedicado, não é a chave de criptografia nem a chave do banco.
select cron.schedule('saldo-due-reminders','0 12 * * *',$job$
  select net.http_post(
    url:='https://mxpmtmcqoysefgczsblb.supabase.co/functions/v1/saldo-em-dia?shard='||substr('0123456789abcdef',i,1),
    headers:=jsonb_build_object('Content-Type','application/json','x-saldo-reminder',
     (select encode(extensions.hmac(convert_to('saldo-reminders-v1','UTF8'),decode(decrypted_secret,'base64'),'sha256'),'hex')
      from vault.decrypted_secrets where name='saldo_key_v1')),
    body:='{}'::jsonb, timeout_milliseconds:=120000
  ) from generate_series(1,16) as i;
$job$);
