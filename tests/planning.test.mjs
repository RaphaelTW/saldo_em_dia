import test from "node:test";
import assert from "node:assert/strict";
import {reserveEstimate} from "../lib/planning.ts";
test("Reserva estima a própria parte das despesas e identifica contas sem valor",()=>{
  const ledger={months:["2026-12","2027-01"],entries:[{date:"2026-12-01",cents:10000,split:2},{date:"2026-12-02",cents:null,split:1},{date:"2027-01-01",cents:90000,split:1}]};
  assert.deepEqual(reserveEstimate(ledger,"2026-12",6),{monthly:5000,missing:1,target:30000});
  assert.equal(reserveEstimate(ledger,"2027-02",6).target,null);
  assert.equal(reserveEstimate(ledger,"2026-12",0).target,null);
});
