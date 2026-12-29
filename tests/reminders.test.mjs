import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import {reminderCode,saoPauloDay} from "../lib/reminders.ts";

const day="2026-12-31";
const code=(...entries)=>reminderCode({months:[],entries},day);
const bill=(date,paid=false)=>({date,paid});
test("Lembretes distinguem contas de hoje, amanhã e vencidas, respeitando a data de São Paulo",()=>{
 assert.equal(saoPauloDay(new Date("2027-01-01T01:00:00Z")),day);
 assert.equal(code(bill(day)),"saldo-due-v2:1");
 assert.equal(code(bill("2026-12-30")),"saldo-due-v2:2");
 assert.equal(code(bill("2027-01-01")),"saldo-due-v2:4");
 assert.equal(code(bill(day),bill("2026-11-30"),bill("2027-01-01")),"saldo-due-v2:7");
 assert.equal(code(bill(day),bill(day)),"saldo-due-v2:1");
 assert.equal(code(bill(day,true),bill("2026-12-30",true),bill("2027-01-01",true),bill("2027-01-02")),"");
 assert.equal(code(),"");
});
test("O PWA apresenta apenas mensagens genéricas e mantém a recuperação de acesso",async()=>{
 const handlers={},notifications=[];
 runInNewContext(readFileSync(new URL("../public/sw.js",import.meta.url),"utf8"),{self:{
  addEventListener:(name,fn)=>handlers[name]=fn,
  registration:{showNotification:async(title,options)=>notifications.push({title,...options})}
 }});
 async function push(code){let promise;handlers.push({data:{text:()=>code},waitUntil:p=>promise=p});await promise;}
 await push("saldo-due-v2:7");
 assert.match(notifications[0].body,/vencem hoje/);
 assert.match(notifications[0].body,/vencidas ainda não marcadas como pagas/);
 assert.match(notifications[0].body,/vencem amanhã/);
 assert.equal(notifications[0].tag,"saldo-due");
 await push("saldo-due-v2:0"); await push("saldo-due-v2:8");
 assert.equal(notifications.length,1);
 await push("saldo-due-v1");assert.equal(notifications[1].tag,"saldo-due");
 await push("123456");assert.equal(notifications[2].tag,"lume-recovery");
});
