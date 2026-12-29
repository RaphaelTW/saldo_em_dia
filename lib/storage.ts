import type { Provider } from "./oauth.ts";
// O navegador nunca recebe as credenciais do PostgREST nem a chave do Vault.
export type Row = { owner: string; version: number; account: string; book?: string; active: boolean; reminder_enabled?:boolean };
export type SocialLink = {provider:Provider; identity:string; email_hash:string; owner:string};
export interface Storage {
  socialLink(identity:string):Promise<SocialLink|null>;
  socialLinks(owner:string):Promise<SocialLink[]>;
  addSocialLink(link:SocialLink):Promise<boolean>;
  setSocialLink(owner:string,version:number,account:string,provider:Provider,link:SocialLink|null):Promise<boolean>;
  key(): Promise<string>;
  limit(bucket: string, seconds: number, cap: number): Promise<boolean>;
  load(owner: string, book: boolean): Promise<Row | null>;
  put(row: Row): Promise<boolean>;
  remove(owner:string, version:number, email:string):Promise<boolean>;
  reminderRows?(shard:string,after:string):Promise<Row[]>;
}
export function postgres(url: string, secret: string): Storage {
  const headers = {
    apikey: secret,
    ...(secret.startsWith("eyJ") ? { authorization: "Bearer " + secret } : {}),
    "content-type": "application/json",
  };
  async function api(path: string, method = "GET", body?: object) {
    const resp = await fetch(url + "/rest/v1/" + path, {
      method,
      headers: { ...headers, Prefer: "return=representation" },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(6500),
    });
    if (resp.status === 409 && method === "POST") return [];
    if (!resp.ok) throw new Error("Banco indisponível");
    return resp.json();
  }
  let key: string;
  return {
    async key() {
      if (!key) {
        const value = await api("rpc/saldo_key", "POST", {});
        if (typeof value !== "string" || value.length !== 44) throw new Error("Configuração ausente");
        key = value;
      }
      return key;
    },
    async limit(p_bucket, p_seconds, p_limit) {
      return (await api("rpc/saldo_limit", "POST", { p_bucket, p_seconds, p_limit })) === true;
    },
    async load(owner, book) {
      const results = await api(
        "saldo_accounts?owner=eq." +
          encodeURIComponent(owner) +
          "&select=owner,version,account,active" +
          (book ? ",book" : "") +
          "&limit=1",
      );
      return results[0] || null;
    },
    async socialLink(identity) {return (await api("saldo_social_links?identity=eq."+encodeURIComponent(identity)+"&limit=1"))[0]||null;},
    async socialLinks(owner) {return api("saldo_social_links?owner=eq."+encodeURIComponent(owner));},
    async addSocialLink(link) {return (await api("saldo_social_links","POST",link)).length===1;},
    async setSocialLink(p_owner,p_version,p_account,p_provider,link) {return (await api("rpc/saldo_set_social_link","POST",{p_owner,p_version,p_account,p_provider,p_identity:link?.identity??null,p_email_hash:link?.email_hash??null}))===true;},
    async reminderRows(shard,after) {return api("saldo_accounts?active=eq.true&reminder_enabled=eq.true&owner=like."+shard+"*&owner=gt."+encodeURIComponent(after)+"&select=owner,version,account,book,active&order=owner.asc&limit=100");},
    async remove(p_owner,p_version,p_email) {
      return (await api("rpc/saldo_delete_account","POST",{p_owner,p_version,p_email}))===true;
    },
    async put({ version, owner, ...data }) {
      const row = { ...data, version: version + 1, updated_at: new Date().toISOString() };
      const out =
        version === 0
          ? await api("saldo_accounts?select=version", "POST", { ...row, owner })
          : await api(
              "saldo_accounts?select=version&owner=eq." +
                encodeURIComponent(owner) +
                "&version=eq." +
                version,
              "PATCH",
              row,
            );
      return out.length === 1;
    },
  };
}
