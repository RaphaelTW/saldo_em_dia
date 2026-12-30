// Cloudflare Pages Advanced Mode. Nenhuma rota ou credencial do aplicativo financeiro é publicada aqui.
const COOKIE="__Host-saldo-publicidade";
// Uma mudança de finalidade ou fornecedores exige nova autorização. Rejeições anteriores são respeitadas.
const YES="allow-v2", NO="reject-v2";
const APP_FALLBACK="https://saldo-em-dia-raphaeltw.vercel.app";
const PRIVATE_CSP="default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const PUBLIC_HEADERS={
 "Content-Security-Policy":PRIVATE_CSP,
 "Cache-Control":"no-store",
 "X-Content-Type-Options":"nosniff",
 "Referrer-Policy":"same-origin",
 "X-Frame-Options":"DENY",
 "Permissions-Policy":"camera=(), microphone=(), geolocation=(), payment=()",
};
const PAGES=new Set(["/","/index.html","/termos.html","/privacidade.html","/cookies.html"]);
function origin(value){
 try{const u=new URL(value);return u.protocol==="https:"&&u.origin===value&&!u.username&&!u.password?u.origin:"";}catch{return "";}
}
function settings(url,env){
 const publicOrigin=origin(env.ADS_ORIGIN);
 const appOrigin=origin(env.APP_ORIGIN)||APP_FALLBACK;
 const publisher=/^pub-\d{16}$/.test(env.ADS_PUBLISHER_ID||"")?env.ADS_PUBLISHER_ID:"";
 const slot=/^\d{1,16}$/.test(env.ADS_SLOT_ID||"")?env.ADS_SLOT_ID:"";
 const privacyEmail=/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(env.PRIVACY_CONTACT_EMAIL||"")?env.PRIVACY_CONTACT_EMAIL:"";
 const separate=publicOrigin===url.origin&&new URL(publicOrigin).hostname!==new URL(appOrigin).hostname;
 return {appOrigin,publisher,slot,separate,privacyEmail,enabled:!!(separate&&publisher&&slot&&privacyEmail&&
  env.ADS_ENABLED==="true"&&env.ADS_APPROVED==="true"&&env.COMMERCIAL_HOSTING_CONFIRMED==="true"&&env.ADS_POLICY_REVIEWED==="true"&&
  origin(env.APP_ORIGIN)&&!new URL(appOrigin).hostname.endsWith(".vercel.app"))};
}
function preference(req){
 const values=(req.headers.get("cookie")||"").split(";").map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+"=")).map(v=>v.slice(COOKIE.length+1));
 if(values.length!==1)return "";
 if(values[0]===NO||values[0]==="reject-v1")return NO;
 return values[0]===YES?YES:"";
}
function response(body,status=200,headers={}){
 return new Response(body,{status,headers:{...PUBLIC_HEADERS,...headers}});
}
function consentForm(current,eligible){
 const active=current===YES;
 const status=active?"Autorizada":current===NO?"Rejeitada":"Não autorizada";
 const button=(choice,label)=>`<button name="choice" value="${choice}" type="submit">${label}</button>`;
 const explanation=`<p>Com sua autorização, o Google AdSense usa cookies e identificadores para anúncios não personalizados, medição, limite de frequência e prevenção de fraude. A escolha vale por até 180 dias neste navegador. Recusar não limita o acesso gratuito.</p>`;
 const form=(controls)=>`<form action="/preferencias-publicidade" method="post">${controls}</form>`;
 const accept=button("accept","Aceitar publicidade"),reject=button("reject","Rejeitar publicidade");
 const choices=active
  ?`<p>Você pode revogar a autorização agora, sem perder acesso ao aplicativo.</p>${form(button("reject","Revogar autorização"))}`
  :current===NO
    ?`<p>Sua rejeição é lembrada por até 180 dias neste navegador.</p>${eligible?`<details><summary>Alterar escolha</summary>${explanation}${form(accept+reject)}</details>`:""}`
    :eligible?explanation+form(accept+reject):"<p>Nenhum anúncio é carregado. O aplicativo continua gratuito.</p>";
 return `<section class="public-section public-preferences" id="publicidade" aria-labelledby="publicidade-titulo"><div class="public-consent">
  <h2 id="publicidade-titulo">Preferências de publicidade</h2>
  <p class="public-consent-status">Publicidade: <strong>${status}</strong>${!eligible?" · Indisponível neste momento":""}.</p>
  ${choices}
  <p class="public-consent-links"><a href="/cookies.html">Detalhes dos cookies</a> · <a href="/privacidade.html">Privacidade e seus direitos</a></p>
 </div></section>`;
}
function banner(cfg,nonce){
 return `<aside class="public-section public-ad" aria-label="Publicidade"><span class="ad-label">Publicidade</span>
 <ins class="adsbygoogle" style="display:block" data-ad-client="ca-${cfg.publisher}" data-ad-slot="${cfg.slot}" data-ad-format="horizontal" data-full-width-responsive="true"></ins>
 <script nonce="${nonce}">window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.requestNonPersonalizedAds=1;</script>
 <script nonce="${nonce}" async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${cfg.publisher}" crossorigin="anonymous"></script>
 <script nonce="${nonce}">(window.adsbygoogle=window.adsbygoogle||[]).push({});</script>
 </aside>`;
}
function adCsp(nonce){
 // A política recomendada pelo AdSense só é aplicada nesta página pública isolada, depois do consentimento.
 return `object-src 'none'; script-src 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https: http:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests`;
}
export async function handle(request,env){
 const url=new URL(request.url),cfg=settings(url,env),current=preference(request);
 const eligible=cfg.enabled&&request.cf?.country==="BR";
 if(url.pathname==="/preferencias-publicidade"){
  if(request.method!=="POST")return response("Método não permitido",405,{Allow:"POST"});
  if(request.headers.get("origin")!==url.origin)return response("Origem não autorizada",403);
  if(!eligible&&current!==YES)return response("Publicidade indisponível",403);
  if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get("content-type")||""))return response("Formato inválido",415);
  const declared=request.headers.get("content-length");if(declared&&Number(declared)>128)return response("Pedido muito grande",413);
  const reader=request.body?.getReader();let size=0;const chunks=[];
  if(!reader)return response("Escolha inválida",400);
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>128){await reader.cancel();return response("Pedido muito grande",413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const choice=new URLSearchParams(new TextDecoder().decode(bytes)).get("choice");
  if(!["accept","reject"].includes(choice)||(!eligible&&choice==="accept"))return response("Escolha inválida",400);
  return response(null,303,{Location:"/#publicidade","Set-Cookie":COOKIE+"="+(choice==="accept"?YES:NO)+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=15552000"});
 }
 if(request.method!=="GET"&&request.method!=="HEAD")return response("Método não permitido",405,{Allow:"GET, HEAD"});
 if(url.pathname==="/ads.txt"){
  // A verificação de propriedade pode anteceder aprovação, mas nunca usa um ID fictício.
  if(!cfg.separate||!cfg.publisher)return response("Não configurado",404,{"Content-Type":"text/plain; charset=utf-8"});
  return response(request.method==="HEAD"?null:`google.com, ${cfg.publisher}, DIRECT, f08c47fec0942fa0\n`,200,{"Content-Type":"text/plain; charset=utf-8"});
 }
 if(url.pathname==="/robots.txt"){
  const body=cfg.separate?"User-agent: *\nAllow: /\n":"User-agent: *\nDisallow: /\n";
  return response(request.method==="HEAD"?null:body,200,{"Content-Type":"text/plain; charset=utf-8"});
 }
 if(!PAGES.has(url.pathname))return response("Página não encontrada",404);
 const page=url.pathname==="/"?"index.html":url.pathname.slice(1);
 const asset=await env.ASSETS.fetch(new Request(new URL(page==="index.html"?"/":"/"+page.replace(/\.html$/,""),url.origin)));
 if(!asset.ok)return response("Página indisponível",503);
 let html=(await asset.text()).replaceAll("__APP_ORIGIN__",cfg.appOrigin).replaceAll("__PUBLIC_ORIGIN__",url.origin)
  .replaceAll("<!-- PRIVACY_CONTACT -->",cfg.privacyEmail?`<p>Canal privado para pedidos de titulares: <a href="mailto:${cfg.privacyEmail}">${cfg.privacyEmail}</a>.</p>`:"<p>O canal privado de atendimento será informado antes da ativação de publicidade. Não envie dados em espaços públicos.</p>");
 const home=page==="index.html";
 const ads=home&&eligible&&current===YES;
 // Nonce novo e não cacheável a cada resposta; não há timer de atualização.
 const nonce=crypto.randomUUID().replaceAll("-","");
 html=html.replace("<!-- PUBLIC_AD_SLOT -->",ads?banner(cfg,nonce):"")
  .replace("<!-- PUBLIC_AD_PREFERENCES -->",home?consentForm(current,eligible):"");
 return response(request.method==="HEAD"?null:html,200,{
  "Content-Type":"text/html; charset=utf-8",
  ...(ads?{"Content-Security-Policy":adCsp(nonce)}:{}),
  ...(!cfg.separate?{"X-Robots-Tag":"noindex, nofollow"}:{})
 });
}
export default {fetch:handle};
