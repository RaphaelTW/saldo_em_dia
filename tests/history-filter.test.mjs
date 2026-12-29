import { test } from "node:test";
import assert from "node:assert/strict";
import { filterHistory, historyRangeError } from "../lib/history.ts";
import { accessHistoryPage } from "../lib/security.ts";
const events=[
 {at:Date.parse("2026-12-30T02:59:59Z"),id:"fim"},
 {at:Date.parse("2026-12-29T03:00:00Z"),id:"inicio"},
 {at:Date.parse("2026-12-29T02:59:59Z"),id:"ontem"},
 {at:Date.parse("2026-12-30T03:00:00Z"),id:"amanha"},
];
test("Históricos mostram exclusivamente hoje em São Paulo com limites inclusivos",()=>{
 assert.deepEqual(filterHistory(events,{start:"2026-12-29",end:"2026-12-29"}).map(e=>e.id),["fim","inicio"]);
 assert.deepEqual(filterHistory(events,{start:"2026-12-28",end:"2026-12-29"}).map(e=>e.id),["fim","inicio","ontem"]);
 assert.deepEqual(filterHistory(events,{start:"2026-12-01",end:"2026-12-02"}),[]);
});
test("Valida período e pagina os resultados filtrados igualmente nos dois históricos",()=>{
 assert.match(historyRangeError({start:"2026-12-30",end:"2026-12-29"},"2026-12-30"),/inicial/);
 assert.match(historyRangeError({start:"2026-12-29",end:"2026-12-30"},"2026-12-29"),/posterior a hoje/);
 assert.match(historyRangeError({start:"",end:"2026-12-29"},"2026-12-29"),/Selecione/);
 assert.equal(historyRangeError({start:"2026-12-28",end:"2026-12-29"},"2026-12-29"),"");
 assert.equal(accessHistoryPage(filterHistory(Array.from({length:23},(_,i)=>({...events[0],id:i})),{start:"2026-12-29",end:"2026-12-29"}),3).items.length,3);
});
