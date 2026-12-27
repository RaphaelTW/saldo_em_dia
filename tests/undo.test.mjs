import test from "node:test";
import assert from "node:assert/strict";
import { prepareDeletion, remainingSeconds, undoSeconds } from "../lib/undo.ts";
import { example } from "../lib/demo.ts";
import { applyOp, empty } from "../lib/ledger.ts";
const scope = { epoch: 1, revision: 7, demo: false, success: "Excluída." };

test("Excluir gera uma prévia e desfazer preserva o lançamento original", () => {
  const ledger = example(), original = structuredClone(ledger);
  const pending = prepareDeletion(ledger, {op:"delete",id:ledger.entries[0].id}, scope, 1000);
  assert.equal(pending.projected.entries.length, ledger.entries.length - 1);
  assert.deepEqual(ledger, original);
  assert.equal(pending.revision, 7);
  assert.equal(pending.expires, 1000 + undoSeconds * 1000);
  assert.equal(remainingSeconds(pending.expires, 1001), 15);
  assert.equal(remainingSeconds(pending.expires, pending.expires + 1), 0);
});
test("Desfazer é seguro mesmo ao encerrar uma recorrência", () => {
  const ledger = applyOp(empty(), {op:"save",entry:{date:"2026-12-10",name:"Luz",category:"Energia elétrica",cents:20000,split:1,paid:false},recurrence:{mode:"fixed"}});
  const before = structuredClone(ledger);
  const pending = prepareDeletion(ledger, {op:"delete",id:ledger.entries[0].id,following:true}, scope);
  assert.equal(pending.projected.entries.length, 0);
  assert.deepEqual(ledger, before);
  assert.ok(ledger.plans.length);
});
