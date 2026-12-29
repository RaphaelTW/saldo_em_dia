import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const origin="https://saldo-em-dia-raphaeltw.vercel.app";
test("Somente a página pública é indicada aos buscadores",()=>{
 const html=read("conheca.html"), xml=read("public/sitemap.xml");
 assert.match(html,/<html lang="pt-BR">/);
 assert.match(html,/<meta name="robots" content="index,follow"/);
 assert.match(html,/<h1 id="principal">/);
 assert.ok(html.includes('<link rel="canonical" href="'+origin+'/conheca.html"'));
 assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),[origin+"/conheca.html"]);
 assert.ok(read("public/robots.txt").includes("Sitemap: "+origin+"/sitemap.xml"));
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema["@type"],"WebApplication");
 assert.equal(schema.offers.price,"0");
 assert.doesNotMatch(html,/<form|<script[^>]*src=|\/api\/lume/);
});
test("As rotas privadas preservam a regra de não indexação",()=>{
 const config=JSON.parse(read("vercel.json"));
 const rule=config.headers.find(h=>h.headers.some(v=>v.key==="X-Robots-Tag"));
 const pattern=new RegExp("^"+rule.source+"$");
 for(const path of ["/","/index.html","/login","/confirmar","/oauth","/api/lume","/conheca.html/extra"])assert.ok(pattern.test(path),path);
 for(const path of ["/conheca.html","/robots.txt","/sitemap.xml","/favicon.svg"])assert.ok(!pattern.test(path),path);
 assert.equal(rule.headers[0].value,"noindex, nofollow");
 assert.match(read("index.html"),/<meta name="robots" content="noindex,nofollow"/);
 assert.ok(config.headers[0].headers.some(v=>v.key==="Content-Security-Policy"));
});
