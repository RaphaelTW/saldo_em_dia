import test from "node:test";
import assert from "node:assert/strict";
import {empty,applyOp,backupArchive,parseBackup} from "../lib/ledger.ts";
import {idleDeadline,idleMs} from "../lib/inactivity.ts";
const entry={date:"2026-12-10",name:"Conta fictícia",cents:1000,category:"Moradia",split:1,paid:false};
test("Lixeira preserva despesa e receita, restaura como lançamento avulso e integra o backup",()=>{
 let l=applyOp(empty(),{op:"save",entry,recurrence:{mode:"fixed"}});
 l=applyOp(l,{op:"delete",id:l.entries[0].id,following:true});assert.equal(l.entries.length,0);assert.equal(l.trash.length,13);
 const a=parseBackup(JSON.parse(JSON.stringify(backupArchive(l))));assert.equal(a.ledger.trash.length,13);
 l=applyOp(a.ledger,{op:"restoreTrash",id:a.ledger.trash[0].id});assert.equal(l.entries.length,1);assert.equal(l.entries[0].monthly,undefined);assert.equal(l.trash.length,12);
 l=applyOp(l,{op:"purgeTrash",id:l.trash[0].id});assert.equal(l.trash.length,11);
 l=applyOp(l,{op:"saveIncome",income:{name:"Receita fictícia",date:"2026-12-10",cents:1000,received:true}});
 l=applyOp(l,{op:"deleteIncome",id:l.incomes[0].id});const income=l.trash.find(x=>x.kind==="income");assert.ok(income);
 l=applyOp(l,{op:"restoreTrash",id:income.id});assert.equal(l.incomes[0].cents,1000);
});
test("Sessões expiram por inatividade ou pelo limite absoluto, o que vier antes",()=>{
 assert.equal(idleDeadline({started:1000,ends:10*idleMs}),1000+idleMs);
 assert.equal(idleDeadline({started:1000,lastActive:2000,ends:10*idleMs}),2000+idleMs);
 assert.equal(idleDeadline({lastActive:1000,ends:2000}),2000);
});
