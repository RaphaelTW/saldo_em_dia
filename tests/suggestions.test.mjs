import test from "node:test";
import assert from "node:assert/strict";
import {empty,applyOp} from "../lib/ledger.ts";
import {suggestEntries} from "../lib/suggestions.ts";
test("Sugestões locais toleram acentos, respeitam o tipo e não alteram o livro",()=>{
 let l=empty();
 for(const [name,category,date] of [["Sabesp","Água e esgoto","2026-12-10"],["Sabesp","Água e esgoto","2027-01-10"],["Sabesp","Outros","2027-02-10"]]){
  l=applyOp(l,{op:"save",entry:{name,category,date,cents:100,split:1,paid:false}});
 }
 l=applyOp(l,{op:"saveIncome",income:{name:"Salário",date:"2026-12-10",cents:100,received:true}});
 const before=JSON.stringify(l);
 assert.deepEqual(suggestEntries(l,"sab","expense")[0],{name:"Sabesp",category:"Água e esgoto"});
 assert.equal(suggestEntries(l,"salario","income")[0].name,"Salário");
 assert.equal(suggestEntries(l,"sa","expense").some(s=>s.name==="Salário"),false);
 assert.deepEqual(suggestEntries(l,"s","expense"),[]);
 assert.equal(JSON.stringify(l),before);
 assert.deepEqual(suggestEntries(empty(),"sab","expense"),[]);
});
