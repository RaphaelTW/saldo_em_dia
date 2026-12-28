import test from "node:test";
import assert from "node:assert/strict";
import { accessHistoryPage, ACCESS_PAGE_SIZE } from "../lib/security.ts";

const entries = Array.from({length:45}, (_,i)=>({at:45-i,event:"login",device:"Dispositivo "+(i+1)}));
test("histórico de acessos pagina os 45 registros sem omitir, duplicar ou reordenar",()=>{
  assert.equal(ACCESS_PAGE_SIZE,10);
  const pages=Array.from({length:5},(_,i)=>accessHistoryPage(entries,i+1));
  assert.deepEqual(pages.flatMap(p=>p.items),entries);
  assert.deepEqual(pages.map(p=>[p.first,p.last]),[[1,10],[11,20],[21,30],[31,40],[41,45]]);
  assert.equal(pages[4].pageCount,5);
});
test("histórico limita a página ao atualizar ou reduzir registros e trata lista vazia",()=>{
  assert.equal(accessHistoryPage(entries,99).page,5);
  assert.equal(accessHistoryPage(entries,-2).page,1);
  assert.equal(accessHistoryPage(entries,NaN).page,1);
  assert.deepEqual(accessHistoryPage([],4),{page:1,pageCount:1,items:[],first:0,last:0,total:0});
  assert.equal(accessHistoryPage(entries.slice(0,12),5).page,2);
});
