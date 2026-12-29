import {createHash} from "node:crypto";
import {emailAddress} from "./mail.ts";
export type Provider="google"|"discord"|"github"|"facebook"|"linkedin";
export type SocialIdentity={email:string;subject:string};
export type GoogleSettings={url:string;key:string};
let cache:{url:string;expires:number;providers:Provider[]}|undefined;
export async function providersFor(config:GoogleSettings):Promise<Provider[]>{
 if(cache?.url===config.url&&cache.expires>Date.now())return cache.providers;
 const providers:Provider[]=["google"];
 try{
  const r=await fetch(config.url+"/auth/v1/settings",{headers:{apikey:config.key},redirect:"error",signal:AbortSignal.timeout(2000)});
  if(!r.ok)throw Error();
  const {external}=await r.json();
  for(const p of ["discord","github","facebook"] as const)if(external?.[p]===true)providers.push(p);
  if(external?.linkedin_oidc===true)providers.push("linkedin");
 }catch{ return providers; }
 cache={url:config.url,expires:Date.now()+60000,providers};
 return providers;
}
export function googleAuthorize(config:GoogleSettings,origin:string,verifier:string,provider:Provider="google"){
 const url=new URL("/auth/v1/authorize",config.url);
 url.search=new URLSearchParams({provider:provider==="linkedin"?"linkedin_oidc":provider,redirect_to:origin+"/oauth",code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"s256"}).toString();
 if(provider==="google")url.searchParams.set("prompt","select_account");
 else url.searchParams.set("scopes",({discord:"identify email",github:"user:email",facebook:"email",linkedin:"openid profile email"} as const)[provider]);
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
export async function verifiedSocialIdentity(auth:any,provider:Provider):Promise<SocialIdentity|null>{
 const user=auth.user,token=auth.provider_token,email=emailAddress(user?.email);
 if(!email||!user?.email_confirmed_at||!Array.isArray(user.identities))return null;
 const identity=user.identities.find((i:any)=>i.provider===(provider==="linkedin"?"linkedin_oidc":provider)&&emailAddress(i.identity_data?.email)===email);
 const subject=String(identity?.provider_id??identity?.identity_data?.sub??identity?.id??"");
 if(!subject||subject.length>256)return null;
 if(provider==="google")return verifiedGoogleEmail(user)?{email,subject}:null;
 if(!token)return null;
 if(provider==="discord"){
  const me=await profile("https://discord.com/api/v10/users/@me",token);
  return String(me.id)===subject&&me.verified===true&&emailAddress(me.email)===email?{email,subject}:null;
 }
 if(provider==="linkedin"){
  const me=await profile("https://api.linkedin.com/v2/userinfo",token);
  return String(me.sub)===subject&&me.email_verified===true&&emailAddress(me.email)===email?{email,subject}:null;
 }
 if(provider==="facebook"){
  // A Graph API não oferece um indicador confiável de e-mail confirmado.
  // O servidor aceita esta identidade somente após um vínculo explícito.
  const me=await profile("https://graph.facebook.com/me?fields=id,email",token);
  return String(me.id)===subject&&emailAddress(me.email)===email?{email,subject}:null;
 }
 if(provider!=="github")return null;
 const me=await profile("https://api.github.com/user",token);
 if(String(me.id)!==subject)return null;
 const emails=await profile("https://api.github.com/user/emails",token);
 return Array.isArray(emails)&&emails.some(e=>e.primary===true&&e.verified===true&&emailAddress(e.email)===email)?{email,subject}:null;
}
export async function verifiedSocialEmail(auth:any,provider:Provider){
 return (await verifiedSocialIdentity(auth,provider))?.email||"";
}
export async function exchangeSocial(config:GoogleSettings,code:string,verifier:string,provider:Provider){
 if(!/^[A-Za-z0-9_-]{16,200}$/.test(code))return null;
 const res=await fetch(config.url+"/auth/v1/token?grant_type=pkce",{method:"POST",headers:{apikey:config.key,"content-type":"application/json"},body:JSON.stringify({auth_code:code,code_verifier:verifier}),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok)return null;
 const auth=await res.json();
 try{return await verifiedSocialIdentity(auth,provider);}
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

export async function exchangeGithubIdentity(client:GithubClient,origin:string,code:string,verifier:string,expected:string,returned:unknown){
 if(!expected||returned!==expected||!/^[-_A-Za-z0-9]{16,200}$/.test(code))return null;
 const res=await fetch("https://github.com/login/oauth/access_token",{
  method:"POST",headers:{Accept:"application/json","User-Agent":"Saldo-em-Dia"},
  body:new URLSearchParams({client_id:client.id,client_secret:client.secret,code,redirect_uri:origin+"/oauth",code_verifier:verifier}),
  redirect:"error",signal:AbortSignal.timeout(10000)
 });
 if(!res.ok)return null;
 const token=await res.json();
 if(typeof token.access_token!=="string"||!token.access_token||token.token_type?.toLowerCase()!=="bearer")return null;
 // Um endereço secundário jamais seleciona uma conta financeira.
 const emails=await profile("https://api.github.com/user/emails",token.access_token);
 if(!Array.isArray(emails))return null;
 const primary=emails.filter(e=>e?.primary===true);
 const email=primary.length===1&&primary[0].verified===true?emailAddress(primary[0].email):"";
 if(!email)return null;
 const me=await profile("https://api.github.com/user",token.access_token);
 const subject=String(me?.id??"");
 return /^\d{1,30}$/.test(subject)?{email,subject}:null;
}

export async function exchangeGithub(client:GithubClient,origin:string,code:string,verifier:string,expected:string,returned:unknown){
 return (await exchangeGithubIdentity(client,origin,code,verifier,expected,returned))?.email||"";
}
