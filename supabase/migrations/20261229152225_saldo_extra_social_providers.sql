alter table public.saldo_social_links drop constraint saldo_social_links_provider_check;
alter table public.saldo_social_links add constraint saldo_social_links_provider_check check (provider in ('google','discord','github','facebook','linkedin'));
create or replace function public.saldo_set_social_link(
 p_owner text,p_version bigint,p_account text,p_provider text,p_identity text,p_email_hash text
) returns boolean language plpgsql security invoker set search_path = ''
as $$
begin
 if p_owner is null or p_owner !~ '^[0-9a-f]{64}$' or p_version is null or p_version<1
 or p_account is null or length(p_account) not between 20 and 32000
 or p_provider is null or p_provider not in ('google','discord','github','facebook','linkedin')
 or ((p_identity is null) <> (p_email_hash is null))
 or (p_identity is not null and (p_identity !~ '^[0-9a-f]{64}$' or p_email_hash !~ '^[0-9a-f]{64}$')) then
  return false;
 end if;
 update public.saldo_accounts set account=p_account,version=version+1,updated_at=now()
 where owner=p_owner and version=p_version and active;
 if not found then return false; end if;
 if p_identity is null then
  delete from public.saldo_social_links where owner=p_owner and provider=p_provider;
  if not found then raise exception 'vínculo não encontrado' using errcode='P0002'; end if;
 else
  insert into public.saldo_social_links(identity,provider,email_hash,owner)
  values(p_identity,p_provider,p_email_hash,p_owner)
  on conflict(identity) do nothing;
  if not found and not exists(select 1 from public.saldo_social_links where identity=p_identity and owner=p_owner and provider=p_provider and email_hash=p_email_hash) then
   raise exception 'vínculo incompatível' using errcode='P0002';
  end if;
 end if;
 return true;
exception when unique_violation or no_data_found then return false;
end;
$$;
revoke all on function public.saldo_set_social_link(text,bigint,text,text,text,text) from public,anon,authenticated;
grant execute on function public.saldo_set_social_link(text,bigint,text,text,text,text) to service_role;
select saldo_private.check_permissions();
