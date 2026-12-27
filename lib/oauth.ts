import {createHash} from "node:crypto";
import {emailAddress} from "./mail.ts";
export type GoogleSettings={url:string;key:string};
export function googleAuthorize(config:GoogleSettings,origin:string,verifier:string){
 const url=new URL("/auth/v1/authorize",config.url);
 url.search=new URLSearchParams({provider:"google",redirect_to:origin+"/oauth",code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"s256",prompt:"select_account"}).toString();
 return url.toString();
}
export function verifiedGoogleEmail(user:any):string{
 const email=emailAddress(user?.email);
 // Somente Gmail: o Google é a autoridade do domínio, inclusive ao vincular conta anterior.
 if(!/^[^@]+@(?:gmail\.com|googlemail\.com)$/.test(email)||!user?.email_confirmed_at)return "";
 const identity=Array.isArray(user.identities)&&user.identities.find((i:any)=>i.provider==="google"&&emailAddress(i.identity_data?.email)===email&&i.identity_data?.email_verified===true);
 return identity?email:"";
}
export async function exchangeGoogle(config:GoogleSettings,code:string,verifier:string){
 if(!/^[A-Za-z0-9_-]{16,200}$/.test(code))return "";
 const res=await fetch(config.url+"/auth/v1/token?grant_type=pkce",{method:"POST",headers:{apikey:config.key,"content-type":"application/json"},body:JSON.stringify({auth_code:code,code_verifier:verifier}),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok)return "";
 const auth=await res.json();
 const email=verifiedGoogleEmail(auth.user);
 if(auth.access_token)await fetch(config.url+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:config.key,authorization:"Bearer "+auth.access_token},redirect:"error",signal:AbortSignal.timeout(3500)}).catch(()=>{});
 return email;
}
