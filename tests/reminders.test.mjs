import test from "node:test";
import assert from "node:assert/strict";
import {dueSoon,saoPauloDay} from "../lib/reminders.ts";
test("Lembretes só consideram pendências de hoje ou amanhã e respeitam a data de São Paulo",()=>{
 assert.equal(saoPauloDay(new Date("2027-01-01T01:00:00Z")),"2026-12-31");
 assert.equal(dueSoon({months:[],entries:[{paid:false,date:"2027-01-01"}]},"2026-12-31"),true);
 assert.equal(dueSoon({months:[],entries:[{paid:true,date:"2027-01-01"},{paid:false,date:"2027-01-02"}]},"2026-12-31"),false);
});
