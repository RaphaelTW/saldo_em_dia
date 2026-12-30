import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readdirSync,readFileSync} from "node:fs";
import {handle} from "../marketing/_worker.js";
const root=new URL("../",import.meta.url);
execFileSync(process.execPath,["scripts/marketing.mjs"],{cwd:root});
const files=readdirSync(new URL("dist-marketing/",root));
const portal="https://portal.example.test",app="https://app.example.test";
const cfg={ADS_ORIGIN:portal,APP_ORIGIN:app,ADS_PUBLISHER_ID:"pub-1111111111111111",ADS_SLOT_ID:"1234567890",PRIVACY_CONTACT_EMAIL:"privacidade@example.test",ADS_ENABLED:"true",ADS_APPROVED:"true",COMMERCIAL_HOSTING_CONFIRMED:"true",ADS_POLICY_REVIEWED:"true",
 ASSETS:{fetch:async request=>{let p=new URL(request.url).pathname;let file=p==="/"?"index.html":p.slice(1)+".html";return new Response(readFileSync(new URL("dist-marketing/"+file,root),"utf8"));}}};
const yes="__Host-saldo-publicidade=allow-v2",no="__Host-saldo-publicidade=reject-v2";
const request=(path="/",opts={},country="BR",base=portal)=>Object.assign(new Request(base+path,opts),{cf:{country}});
const adCode=/pagead2\.googlesyndication\.com/;
test("O portal não contém bundle, API, sessão, SW ou dados do aplicativo",()=>{
 assert.deepEqual(files.sort(),["_headers","_routes.json","_worker.js","cookies.html","favicon.svg","icon-192.png","icon-512.png","index.html","portal.css","privacidade.html","termos.html"].sort());
 const html=readFileSync(new URL("dist-marketing/index.html",root),"utf8");
 assert.doesNotMatch(html,/<script\b|\/api\/lume|\/sw\.js/);
 assert.match(html,/__APP_ORIGIN__\/login/);
});
test("Somente no portal aprovado no Brasil com consentimento há publicidade",async()=>{
 for(const [env,req] of [[cfg,request()],[cfg,request("/",{headers:{cookie:no}})],[cfg,request("/",{headers:{cookie:yes}},"US")],[cfg,request("/",{headers:{cookie:yes}},"")],[{...cfg,ADS_ENABLED:"false"},request("/",{headers:{cookie:yes}})],[{...cfg,ADS_APPROVED:"false"},request("/",{headers:{cookie:yes}})],[{...cfg,ADS_POLICY_REVIEWED:"false"},request("/",{headers:{cookie:yes}})],[{...cfg,APP_ORIGIN:portal+":8443"},request("/",{headers:{cookie:yes}})],[{...cfg,COMMERCIAL_HOSTING_CONFIRMED:"false"},request("/",{headers:{cookie:yes}})],[{...cfg,PRIVACY_CONTACT_EMAIL:""},request("/",{headers:{cookie:yes}})],[{...cfg,APP_ORIGIN:portal},request("/",{headers:{cookie:yes}})],[{...cfg,APP_ORIGIN:"https://app.vercel.app"},request("/",{headers:{cookie:yes}})],[cfg,request("/",{headers:{cookie:yes}},"BR","https://preview.example.test")],[{...cfg,ADS_PUBLISHER_ID:"pub-falso"},request("/",{headers:{cookie:yes}})]]){
  const r=await handle(req,env);assert.equal(r.status,200);assert.doesNotMatch(await r.text(),adCode);assert.match(r.headers.get("Content-Security-Policy"),/script-src 'none'/);
 }
 const r=await handle(request("/",{headers:{cookie:yes}}),cfg),html=await r.text();
 assert.match(html,adCode);assert.equal((html.match(/class="adsbygoogle"/g)||[]).length,1);
 assert.match(html,/requestNonPersonalizedAds=1/);assert.match(html,/data-full-width-responsive="true"/);assert.match(html,/data-ad-format="horizontal"/);
 assert.match(html,/name="choice" value="reject"/);assert.match(html,/Revogar autorização/);assert.doesNotMatch(html,/name="choice" value="accept"/);assert.doesNotMatch(html,/setInterval|setTimeout|http-equiv="refresh"/i);
 const nonce=r.headers.get("Content-Security-Policy").match(/'nonce-([^']+)'/)[1];
 assert.equal((html.match(new RegExp('nonce="'+nonce+'"','g'))||[]).length,3);
 assert.equal(r.headers.get("Cache-Control"),"no-store");
 const next=await handle(request("/",{headers:{cookie:yes}}),cfg);
 assert.notEqual(next.headers.get("Content-Security-Policy"),r.headers.get("Content-Security-Policy"));
});
test("Preferência independente, opt-in real, revogação e proteção contra POST externo",async()=>{
 function post(choice,origin=portal,cookie="",country="BR"){
  return request("/preferencias-publicidade",{method:"POST",headers:{"origin":origin,"content-type":"application/x-www-form-urlencoded","cookie":cookie},body:"choice="+choice},country);
 }
 assert.equal((await handle(post("accept","https://outside.example.test"),cfg)).status,403);
 assert.equal((await handle(post("accept",portal,"","CH"),cfg)).status,403);
 assert.equal((await handle(post("wrong"),cfg)).status,400);
 assert.equal((await handle(post("a".repeat(200)),cfg)).status,413);
 const accepted=await handle(post("accept"),cfg);
 assert.equal(accepted.status,303);assert.equal(accepted.headers.get("location"),"/#publicidade");
 assert.match(accepted.headers.get("set-cookie"),/__Host-saldo-publicidade=allow-v2; Path=\/; Secure; HttpOnly; SameSite=Strict/);
 const rejected=await handle(post("reject",portal,yes),cfg);
 assert.match(rejected.headers.get("set-cookie"),/reject-v2/);
 assert.equal((await handle(post("reject",portal,yes,"CH"),cfg)).status,303);
});
test("ads.txt usa exclusivamente ID real configurado e nunca publica na prévia",async()=>{
 const r=await handle(request("/ads.txt"),{...cfg,ADS_ENABLED:"false"});
 assert.equal(r.status,200);assert.equal(await r.text(),"google.com, pub-1111111111111111, DIRECT, f08c47fec0942fa0\n");
 assert.equal((await handle(request("/ads.txt"),{...cfg,ADS_PUBLISHER_ID:""})).status,404);
 assert.equal((await handle(request("/ads.txt",{},"BR","https://preview.example.test"),cfg)).status,404);
});
test("Políticas sem publicidade e caminhos financeiros devolvem 404",async()=>{
 for(const p of ["/termos.html","/privacidade.html","/cookies.html"]){
  const r=await handle(request(p,{headers:{cookie:yes}}),cfg);assert.equal(r.status,200);assert.doesNotMatch(await r.text(),adCode);
 }
 for(const p of ["/api/lume","/login","/confirmar","/oauth","/sw.js","/assets/main.js","/_worker.js"]){
  assert.equal((await handle(request(p,{headers:{cookie:yes}}),cfg)).status,404,p);
 }
});

test("Portal mantém preferências acessíveis mesmo quando publicidade indisponível",async()=>{
 const disabled={...cfg,ADS_ENABLED:"false"};
 const html=await (await handle(request(),disabled)).text();
 assert.match(html,/id="publicidade"/);
 assert.match(html,/href="\/#publicidade"/);
 assert.match(html,/Indisponível neste momento/);
 assert.doesNotMatch(html,/name="choice" value="accept"|pagead2\.googlesyndication\.com/);
 const prior=await (await handle(request("/",{headers:{cookie:"__Host-saldo-publicidade=allow-v1"}}),cfg)).text();
 assert.doesNotMatch(prior,adCode);assert.match(prior,/Não autorizada/);
 const rejected=await (await handle(request("/",{headers:{cookie:"__Host-saldo-publicidade=reject-v1"}}),cfg)).text();
 assert.match(rejected,/Rejeitada/);assert.doesNotMatch(rejected,adCode);
 const duplicate=await (await handle(request("/",{headers:{cookie:yes+"; "+no}}),cfg)).text();
 assert.doesNotMatch(duplicate,adCode);
 const formerlyAllowed=await (await handle(request("/",{headers:{cookie:yes}}),disabled)).text();
 assert.match(formerlyAllowed,/Revogar autorização/);assert.doesNotMatch(formerlyAllowed,adCode);
});
