// Adaptador para a migração do aplicativo financeiro, sem publicidade.
// A origem pública de marketing NUNCA deve usar este Worker.
import { securityHeaders } from "./security-headers.js";
const UPSTREAM="https://mxpmtmcqoysefgczsblb.supabase.co/functions/v1/saldo-em-dia";
const SPA=new Set(["/","/index.html","/login","/confirmar","/oauth"]);
const STATIC=new Set(["/conheca.html","/privacidade.html","/robots.txt","/sitemap.xml","/sw.js","/manifest.webmanifest","/favicon.svg","/icon-192.png","/icon-512.png","/donation-pix.svg","/discord-mark.svg","/facebook-mark.svg","/github-mark.svg","/google-mark.png","/linkedin-mark.svg","/login-waves.svg","/login-waves-frost.svg"]);
const ALLOW_HEADERS=["cookie","content-type","content-length","origin","x-lume","x-lume-backup","x-lume-import","user-agent"];
function secure(response,privateRoute=true){
 const headers=new Headers(response.headers);
 for(const [key,value] of Object.entries(securityHeaders))headers.set(key,value);
 if(privateRoute){headers.set("X-Robots-Tag","noindex, nofollow");headers.set("Cache-Control","private, no-store");}
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
function error(status){return secure(new Response(JSON.stringify({error:"Não foi possível concluir agora."}),{status,headers:{"Content-Type":"application/json; charset=utf-8"}}));}
export async function handle(request,env,upstreamFetch=fetch){
 const url=new URL(request.url);
 if(url.pathname==="/api/lume"){
  // Falha fechada em previews e antes da atualização coordenada do SALDO_ORIGIN no Supabase.
  if(env.APP_ORIGIN!==url.origin||url.protocol!=="https:")return error(503);
  if(!["GET","POST"].includes(request.method))return error(405);
  if(request.method==="POST"&&(request.headers.get("origin")!==url.origin||request.headers.get("x-lume")!=="1"))return error(403);
  const headers=new Headers();
  for(const name of ALLOW_HEADERS){const value=request.headers.get(name);if(value!==null)headers.set(name,value);}
  // Somente o IP fornecido pela própria borda; não encaminhar x-forwarded-for do cliente.
  const ip=request.headers.get("cf-connecting-ip");if(ip)headers.set("x-real-ip",ip);
  const target=new URL(UPSTREAM);target.search=url.search;
  try{
   const result=await upstreamFetch(target,{method:request.method,headers,body:request.method==="POST"?request.body:undefined,redirect:"manual",cache:"no-store"});
   if(result.status>=300&&result.status<400)return error(502);
   return secure(result);
  }catch{return error(502);}
 }
 if(!["GET","HEAD"].includes(request.method))return error(405);
 const path=SPA.has(url.pathname)?"/":STATIC.has(url.pathname)?url.pathname.replace(/\.html$/,""):url.pathname.startsWith("/assets/")?url.pathname:"";
 if(!path)return secure(new Response("Página não encontrada",{status:404}));
 const response=await env.ASSETS.fetch(new Request(new URL(path,url.origin),{method:request.method}));
 return secure(response,env.APP_ORIGIN!==url.origin||!["/conheca.html","/robots.txt","/sitemap.xml","/favicon.svg","/icon-192.png","/icon-512.png"].includes(url.pathname)&&!url.pathname.startsWith("/assets/"));
}
export default {fetch:(request,env)=>handle(request,env)};
