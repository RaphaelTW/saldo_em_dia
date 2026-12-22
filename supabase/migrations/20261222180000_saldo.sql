-- Projeto dedicado. Somente a função de servidor tem acesso à API de dados.
create schema if not exists saldo_private;
revoke all on schema saldo_private from public, anon, authenticated;
create table public.saldo_accounts (
  owner text primary key check (owner ~ '^[0-9a-f]{64}$'),
  version bigint not null check (version > 0),
  account text not null check (length(account) between 20 and 32000),
  book text not null check (length(book) between 20 and 1900000),
  active boolean not null,
  updated_at timestamptz not null default now()
);
alter table public.saldo_accounts enable row level security;
revoke all on public.saldo_accounts from public,anon,authenticated,service_role;
grant select, insert, update on public.saldo_accounts to service_role;
create index saldo_pending_age on public.saldo_accounts(updated_at) where not active;

create table saldo_private.buckets (
  bucket text primary key,
  hits integer not null,
  deadline timestamptz not null
);
alter table saldo_private.buckets enable row level security;
revoke all on saldo_private.buckets from public,anon,authenticated;
create index saldo_bucket_deadline on saldo_private.buckets(deadline);

do $$
begin
  if not exists (select 1 from vault.secrets where name='saldo_key_v1') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'base64'),'saldo_key_v1');
  end if;
end;
$$;
create function public.saldo_key() returns text
language sql security definer stable set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name='saldo_key_v1' $$;
revoke all on function public.saldo_key() from public,anon,authenticated;
grant execute on function public.saldo_key() to service_role;

-- Contador atômico por origem anonimizada, destinatário e total diário.
create function public.saldo_limit(p_bucket text,p_seconds integer,p_limit integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  if length(p_bucket)>100 or p_seconds not between 1 and 86400 or p_limit not between 1 and 1000 then
    return false;
  end if;
  insert into saldo_private.buckets as b (bucket,hits,deadline)
    values (p_bucket,1,now()+make_interval(secs=>p_seconds))
  on conflict (bucket) do update
    set hits=case when b.deadline<=now() then 1 else least(b.hits+1,p_limit+1) end,
        deadline=case when b.deadline<=now() then excluded.deadline else b.deadline end
  returning hits into n;
  return n<=p_limit;
end;
$$;
revoke all on function public.saldo_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.saldo_limit(text,integer,integer) to service_role;
