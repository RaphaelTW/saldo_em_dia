import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const temp=mkdtempSync(join(tmpdir(),"saldo-cloudflare-"));
const config=JSON.parse(readFileSync(new URL("../vercel.json",import.meta.url),"utf8"));
const security=Object.fromEntries(config.headers[0].headers.map(h=>[h.key,h.value]));
writeFileSync(join(temp,"security-headers.mjs"),"export const securityHeaders="+JSON.stringify(security));
writeFileSync(join(temp,"worker.mjs"),readFileSync(new URL("../hosting/cloudflare-app/_worker.js",import.meta.url),"utf8").replace("./security-headers.js","./security-headers.mjs"));
const {handle}=await import(pathToFileURL(join(temp,"worker.mjs")));
rmSync(temp,{recursive:true,force:true});
const app="https://app.example.test";
const env={APP_ORIGIN:app,ASSETS:{fetch:async req=>new Response("asset:"+new URL(req.url).pathname)}};
test("Proxy preserva origem, cookies e CSP e não passa segredos de jobs",async()=>{
 const req=new Request(app+"/api/lume?view=login",{method:"POST",headers:{origin:app,"x-lume":"1","content-type":"application/json",cookie:"__Host-saldo=teste","x-saldo-reminder":"indevido","cf-connecting-ip":"192.0.2.1"},body:'{"action":"test"}'});
 const fetcher=async(url,options)=>{
  assert.equal(url.hostname,"mxpmtmcqoysefgczsblb.supabase.co");
  assert.equal(url.search,"?view=login");assert.equal(options.headers.get("origin"),app);
  assert.equal(options.headers.get("cookie"),"__Host-saldo=teste");
  assert.equal(options.headers.get("x-saldo-reminder"),null);assert.equal(options.redirect,"manual");
  return new Response("{}",{headers:{"Set-Cookie":"__Host-saldo=novo; Path=/; Secure; HttpOnly; SameSite=Strict"}});
 };
 const r=await handle(req,env,fetcher);
 assert.equal(r.status,200);assert.match(r.headers.get("Set-Cookie"),/HttpOnly/);
 assert.equal(r.headers.get("Content-Security-Policy"),security["Content-Security-Policy"]);
 assert.equal(r.headers.get("Cache-Control"),"private, no-store");
});
test("Preview, POST externo e redirects falham fechados",async()=>{
 const forbidden=()=>{throw Error("Não deveria acessar a API");};
 assert.equal((await handle(new Request("https://preview.example.test/api/lume"),env,forbidden)).status,503);
 assert.equal((await handle(new Request(app+"/api/lume",{method:"POST",headers:{origin:"https://outside.example.test","x-lume":"1"}}),env,forbidden)).status,403);
 assert.equal((await handle(new Request(app+"/api/lume"),env,async()=>new Response(null,{status:302,headers:{location:"https://outside.example.test"}}))).status,502);
});
test("Rotas do aplicativo permanecem sem publicidade e com não indexação",async()=>{
 for(const p of ["/","/login","/confirmar","/oauth","/privacidade.html"]){
  const r=await handle(new Request(app+p),env);assert.equal(r.status,200);
  assert.equal(r.headers.get("Content-Security-Policy"),security["Content-Security-Policy"]);
  assert.equal(r.headers.get("X-Robots-Tag"),"noindex, nofollow");
 }
 assert.equal((await handle(new Request(app+"/ads.txt"),env)).status,404);
});
