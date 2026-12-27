import test from "node:test";
import assert from "node:assert/strict";
import {searchLedger} from "../lib/search.ts";
test("busca global ignora acentos, filtra tipo e consulta todos os meses",()=>{
  const ledger={months:["2026-12","2027-01"],entries:[{id:"1",name:"Água",date:"2026-12-01",category:"Moradia",paid:true},{id:"2",name:"Água",date:"2027-01-01",category:"Moradia",paid:false}],incomes:[{id:"3",name:"Salário",date:"2027-01-03",received:true}]};
  assert.deepEqual(searchLedger(ledger,"agua").map(r=>r.item.id),["2","1"]);
  assert.equal(searchLedger(ledger,"moradia janeiro pendente")[0].item.id,"2");
  assert.equal(searchLedger(ledger,"salario 03/01/2027")[0].item.id,"3");
  assert.equal(searchLedger(ledger,"salario","expense").length,0);
  assert.equal(searchLedger(ledger,"   ").length,0);
});
