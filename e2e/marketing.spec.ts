import {test,expect} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {createServer,type Server} from "node:https";
import {tmpdir} from "node:os";
import {join} from "node:path";
import type {AddressInfo} from "node:net";
import {handle} from "../marketing/_worker.js";
// Local-only, self-signed TLS certificate: authentic browser Secure cookie behavior, no live service.
test.use({ignoreHTTPSErrors:true});
let base="",server:Server|undefined;
const app="https://app.example.test";
test.beforeAll(async({},info)=>{
 if(info.project.name!=="desktop")return;
 execFileSync(process.execPath,["scripts/marketing.mjs"]);
 const directory=mkdtempSync(join(tmpdir(),"saldo-marketing-tls-"));
 const key=join(directory,"key.pem"),cert=join(directory,"cert.pem");
 execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,"-days","1","-subj","/CN=localhost"],{stdio:"ignore"});
 server=createServer({key:readFileSync(key),cert:readFileSync(cert)},async(req,res)=>{
  try{
   const path=req.url||"/",url=new URL(path,base);
   if(["/portal.css","/icon-192.png","/icon-512.png","/favicon.svg"].includes(url.pathname)){
    res.writeHead(200,{"content-type":url.pathname.endsWith(".css")?"text/css":url.pathname.endsWith(".png")?"image/png":"image/svg+xml"});return res.end(readFileSync("dist-marketing"+url.pathname));
   }
   const parts=[];for await(const chunk of req)parts.push(chunk);
   const message=new Request(url,{method:req.method,headers:new Headers(req.headers as Record<string,string>),...(req.method==="POST"?{body:Buffer.concat(parts)}:{})});
   Object.assign(message,{cf:{country:"BR"}});
   const result=await handle(message,{
    ADS_ORIGIN:base,APP_ORIGIN:app,ADS_ENABLED:"true",ADS_APPROVED:"true",COMMERCIAL_HOSTING_CONFIRMED:"true",ADS_POLICY_REVIEWED:"true",
    ADS_PUBLISHER_ID:"pub-1111111111111111",ADS_SLOT_ID:"1234567890",PRIVACY_CONTACT_EMAIL:"privacidade@example.test",
    ASSETS:{fetch:async(request:Request)=>new Response(readFileSync("dist-marketing/"+(new URL(request.url).pathname==="/"?"index.html":new URL(request.url).pathname.slice(1)+".html"),"utf8"))}
   });
   res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());
  }catch{res.writeHead(500);res.end("Erro no servidor local de testes");}
 });
 rmSync(directory,{recursive:true,force:true});
 await new Promise<void>(resolve=>server!.listen(0,"127.0.0.1",resolve));
 base="https://127.0.0.1:"+(server!.address() as AddressInfo).port;
});
test.afterAll(async()=>{if(server)await new Promise<void>(resolve=>server!.close(()=>resolve()));});
for(const width of [360,768,1440]){
 test("Publicidade opcional e responsiva — "+width+" px",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="desktop","Viewports are set by this test.");
  await page.setViewportSize({width,height:900});
  let calls=0;
  await page.route("**/*",async route=>{
   const url=new URL(route.request().url());
   if(url.origin===base)return route.continue();
   if(url.hostname==="pagead2.googlesyndication.com"){
    calls++;
    // Never make requests to live AdSense or create actual impressions.
    return route.fulfill({contentType:"application/javascript",body:"document.querySelector('ins.adsbygoogle').setAttribute('data-ad-status','filled'); document.querySelector('ins.adsbygoogle').style.height='90px';"});
   }
   return route.abort();
  });
  await page.goto(base+"/");
  await expect(page.getByRole("link",{name:"Começar gratuitamente"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Rejeitar publicidade"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Aceitar publicidade"})).toBeVisible();
  const controls=await page.locator(".public-consent form").evaluate(el=>Array.from(el.querySelectorAll("button")).map(b=>({height:b.getBoundingClientRect().height,style:getComputedStyle(b).backgroundColor})));
  expect(controls.every(c=>c.height>=44)).toBe(true);
  expect(new Set(controls.map(c=>c.style)).size).toBe(1);
  await expect(page.getByRole("heading",{name:"Preferências de publicidade"})).toBeVisible();
  expect(calls).toBe(0);
  await expect(page.locator("ins.adsbygoogle")).toHaveCount(0);
  await page.getByRole("button",{name:"Aceitar publicidade"}).click();
  await expect(page.locator("ins.adsbygoogle")).toHaveCount(1);
  await expect(page.locator("ins.adsbygoogle")).toHaveAttribute("data-ad-status","filled");
  expect(calls).toBe(1);
  const overlap=await page.evaluate(()=>{
   const a=document.querySelector(".public-ad")!.getBoundingClientRect();
   const f=document.querySelector(".public-faq")!.getBoundingClientRect();
   const g=document.querySelector(".public-guide")!.getBoundingClientRect();
   return {inside:a.left>=0&&a.right<=innerWidth,nonOverlap:a.top>=g.bottom&&a.bottom<=f.top,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  expect(overlap).toEqual({inside:true,nonOverlap:true,overflow:false});
  await page.emulateMedia({colorScheme:"dark"});
  await expect(page.locator(".public-ad")).toBeVisible();
  await page.getByRole("button",{name:"Revogar autorização"}).click();
  await expect(page.locator("ins.adsbygoogle")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("ins.adsbygoogle")).toHaveCount(0);
  expect(calls).toBe(1);
  await expect(page.getByText("Sua rejeição é lembrada")).toBeVisible();
  await page.getByRole("link",{name:"Cookies",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Política de cookies"})).toBeVisible();
  await page.getByRole("link",{name:"Preferências de publicidade",exact:true}).click();
  await expect(page.getByText("Sua rejeição é lembrada")).toBeVisible();
  expect(calls).toBe(1);
  await expect(page.getByRole("link",{name:"Começar gratuitamente"})).toHaveAttribute("href",app+"/login");
 });
}
