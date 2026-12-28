import {createHash} from "node:crypto";
import {emailAddress} from "./mail.ts";
export type Provider="google"|"discord"|"github";
export type GoogleSettings={url:string;key:string};
let cache:{url:string;expires:number;providers:Provider[]}|undefined;
export async function providersFor(config:GoogleSettings):Promise<Provider[]>{
 if(cache?.url===config.url&&cache.expires>Date.now())return cache.providers;
 const providers:Provider[]=["google"];
 try{
  const r=await fetch(config.url+"/auth/v1/settings",{headers:{apikey:config.key},redirect:"error",signal:AbortSignal.timeout(2000)});
  if(!r.ok)throw Error();
  const {external}=await r.json();
  for(const p of ["discord","github"] as const)if(external?.[p]===true)providers.push(p);
 }catch{ return providers; }
 cache={url:config.url,expires:Date.now()+60000,providers};
 return providers;
}
export function googleAuthorize(config:GoogleSettings,origin:string,verifier:string,provider:Provider="google"){
 const url=new URL("/auth/v1/authorize",config.url);
 url.search=new URLSearchParams({provider,redirect_to:origin+"/oauth",code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"s256"}).toString();
 if(provider==="google")url.searchParams.set("prompt","select_account");
 else url.searchParams.set("scopes",provider==="discord"?"identify email":"user:email");
 return url.toString();
}
export function verifiedGoogleEmail(user:any):string{
 const email=emailAddress(user?.email);
 if(!/^[^@]+@(?:gmail\.com|googlemail\.com)$/.test(email)||!user?.email_confirmed_at)return "";
 const identity=Array.isArray(user.identities)&&user.identities.find((i:any)=>i.provider==="google"&&emailAddress(i.identity_data?.email)===email&&i.identity_data?.email_verified===true);
 return identity?email:"";
}
async function profile(url:string,token:string){
 const r=await fetch(url,{headers:{Authorization:"Bearer "+token,"User-Agent":"Saldo-em-Dia"},redirect:"error",signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error();
 return r.json();
}
export async function verifiedSocialEmail(auth:any,provider:Provider){
 if(provider==="google")return verifiedGoogleEmail(auth.user);
 const user=auth.user,token=auth.provider_token,email=emailAddress(user?.email);
 if(!email||!user?.email_confirmed_at||!token||!Array.isArray(user.identities))return "";
 const identity=user.identities.find((i:any)=>i.provider===provider&&emailAddress(i.identity_data?.email)===email);
 const subject=identity?.id;
 if(!subject)return "";
 // Confirmar a identidade atual diretamente no provedor, inclusive o e-mail principal.
 if(provider==="discord"){
  const me=await profile("https://discord.com/api/v10/users/@me",token);
  return me.id===subject&&me.verified===true&&emailAddress(me.email)===email?email:"";
 }
 if(provider!=="github")return "";
 const me=await profile("https://api.github.com/user",token);
 if(String(me.id)!==subject)return "";
 const emails=await profile("https://api.github.com/user/emails",token);
 return Array.isArray(emails)&&emails.some(e=>e.primary===true&&e.verified===true&&emailAddress(e.email)===email)?email:"";
}
export async function exchangeSocial(config:GoogleSettings,code:string,verifier:string,provider:Provider){
 if(!/^[A-Za-z0-9_-]{16,200}$/.test(code))return "";
 const res=await fetch(config.url+"/auth/v1/token?grant_type=pkce",{method:"POST",headers:{apikey:config.key,"content-type":"application/json"},body:JSON.stringify({auth_code:code,code_verifier:verifier}),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok)return "";
 const auth=await res.json();
 try{return await verifiedSocialEmail(auth,provider);}
 finally{if(auth.access_token)await fetch(config.url+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:config.key,authorization:"Bearer "+auth.access_token},redirect:"error",signal:AbortSignal.timeout(3500)}).catch(()=>{});}
}

export type GithubClient = {id:string; secret:string};
export function githubAuthorize(client:GithubClient,origin:string,verifier:string,state:string){
 const url=new URL("https://github.com/login/oauth/authorize");
 url.search=new URLSearchParams({
  client_id:client.id,redirect_uri:origin+"/oauth",scope:"user:email",state,
  code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256",
 }).toString();
 return url.toString();
}

export async function exchangeGithub(client:GithubClient,origin:string,code:string,verifier:string,expected:string,returned:unknown){
 if(!expected||returned!==expected||!/^[-_A-Za-z0-9]{16,200}$/.test(code))return "";
 const res=await fetch("https://github.com/login/oauth/access_token",{
  method:"POST",headers:{Accept:"application/json","User-Agent":"Saldo-em-Dia"},
  body:new URLSearchParams({client_id:client.id,client_secret:client.secret,code,redirect_uri:origin+"/oauth",code_verifier:verifier}),
  redirect:"error",signal:AbortSignal.timeout(10000)
 });
 if(!res.ok)return "";
 const token=await res.json();
 if(typeof token.access_token!=="string"||!token.access_token||token.token_type?.toLowerCase()!=="bearer")return "";
 // Um endereço secundário jamais seleciona uma conta financeira.
 const emails=await profile("https://api.github.com/user/emails",token.access_token);
 if(!Array.isArray(emails))return "";
 const primary=emails.filter(e=>e?.primary===true);
 return primary.length===1&&primary[0].verified===true?emailAddress(primary[0].email):"";
}
