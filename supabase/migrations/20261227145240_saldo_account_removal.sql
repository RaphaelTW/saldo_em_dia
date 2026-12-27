-- Remove somente a conta autenticada e a identidade usada para entregar códigos.
-- A versão evita excluir uma conta alterada entre a verificação e a confirmação.
create or replace function public.saldo_delete_account(p_owner text, p_version bigint, p_email text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if p_owner is null or p_owner !~ '^[0-9a-f]{64}$' or p_version is null or p_version < 1 or
     p_email is null or length(p_email) not between 3 and 254 then
    return false;
  end if;
  delete from public.saldo_accounts where owner = p_owner and version = p_version;
  if not found then return false; end if;
  -- Projeto dedicado: esta identidade é usada apenas para confirmar o e-mail.
  -- Se houver falha aqui, a transação inteira é revertida.
  delete from auth.users where lower(email) = lower(p_email);
  return true;
end;
$$;
revoke all on function public.saldo_delete_account(text,bigint,text) from public,anon,authenticated;
grant execute on function public.saldo_delete_account(text,bigint,text) to service_role;
