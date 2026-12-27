import test from "node:test";
import assert from "node:assert/strict";
import {applyOp,empty} from "../lib/ledger.ts";
import {budgetAlerts,newBudgetAlerts,comparePeriod,highestSpending,monthlyInsights,simulatePurchase} from "../lib/insights.ts";
const e={name:"Conta fictícia",date:"2027-01-01",cents:9000,split:1,category:"Compras",paid:false};
test("Alertas de limite são disparados ao cruzar 100%, sem duplicar alertas já atingidos",()=>{
 let l=applyOp(empty(),{op:"setBudget",month:"2027-01",category:"Compras",cents:10000});
 l=applyOp(l,{op:"save",entry:e});
 assert.equal(budgetAlerts(l,"2027-01")[0].level,"near");
 const next=applyOp(l,{op:"save",entry:{...e,name:"Outra",cents:1000}});
 assert.equal(newBudgetAlerts(l,next,"2027-01")[0].level,"limit");
 assert.deepEqual(newBudgetAlerts(next,next,"2027-01"),[]);
});
test("Indicadores e comparação usam despesas conhecidas e cobertura registrada",()=>{
 let l=applyOp(empty(),{op:"saveIncome",income:{name:"Receita",date:"2027-01-01",cents:10000,received:true}});
 l=applyOp(l,{op:"save",entry:e});
 l=applyOp(l,{op:"save",entry:{...e,date:"2027-02-01",cents:12000}});
 const jan=monthlyInsights(l,"2027-01");assert.equal(jan.incomeCoverage,.9);assert.equal(jan.level,"balanced");assert.equal(jan.pending,1);
 assert.equal(comparePeriod(l,"2027").months,2);
 assert.equal(highestSpending(l,"2027")[0].period,"2027-02");
 assert.equal(monthlyInsights(l,"2027-02").level,"attention");
 l=applyOp(l,{op:"save",entry:{...e,cents:null},recurrence:{mode:"variable"}});
 assert.equal(monthlyInsights(l,"2027-01").level,"partial");
});
test("Simulador distribui centavos exatos, conserva dados e marca saldos negativos",()=>{
 const l=applyOp(empty(),{op:"saveIncome",income:{name:"Receita",date:"2027-01-01",cents:5000,received:false},repeat:2});
 const before=JSON.stringify(l),r=simulatePurchase(l,"2027-01",10001,3);
 assert.deepEqual(r.map(x=>x.parcel),[3334,3334,3333]);assert.equal(r[0].after,1666);assert.equal(r[2].after,-3333);
 assert.equal(JSON.stringify(l),before);assert.deepEqual(simulatePurchase(l,"2199-12",5000,2),[]);
});
