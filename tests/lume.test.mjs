import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import {
  share,
  withCurrentMonth,
  applyOp,
  empty,
  parseMoney,
  sum,
  stats,
  moveDate,
  strong,
} from "../lib/ledger.ts";
import { example } from "../lib/demo.ts";
import { jsonData, csv, xlsx } from "../lib/export.ts";
const entry = {
  name: "Lançamento fictício",
  paid: true,
  category: "Outros",
  cents: 10321,
  split: 2,
  date: "2026-12-31",
};
test("Calendário, divisão ao centavo, edição, pagamento, cópias e exclusão", () => {
  let l = empty();
  assert.equal(l.months.length, 13);
  assert.equal(l.months[12], "2027-12");
  l = applyOp(l, { op: "save", entry });
  assert.equal(sum(l.entries), 5161);
  const id = l.entries[0].id;
  l = applyOp(l, { op: "duplicate", id, n: 3 });
  assert.deepEqual(
    l.entries.map((x) => x.date),
    ["2026-12-31", "2027-01-31", "2027-02-28", "2027-03-31"],
  );
  assert.equal(moveDate("2028-01-31", 1), "2028-02-29");
  assert.equal(stats(l.entries).pending, 3 * 5161);
  assert.throws(() => applyOp(l, { op: "duplicate", id, n: 3 }));
  l = applyOp(l, { op: "save", id, entry: { ...entry, split: 1 } });
  assert.equal(sum(l.entries), 10321 + 3 * 5161);
  l = applyOp(l, { op: "pay", id, paid: false });
  assert.equal(stats(l.entries).paid, 0);
  l = applyOp(l, { op: "delete", id });
  assert.equal(l.entries.length, 3);
  l = applyOp(l, { op: "addMonth", month: "2028-04" });
  assert.equal(l.months.at(-1), "2028-04");
  const all = applyOp(example(), { op: "copy", month: "2026-12", n: 12 });
  assert.equal(all.entries.length, 130);
  assert.equal(all.entries.filter((x) => x.paid && x.date.startsWith("2027")).length, 0);
});
test("Validações, dinheiro e exportação segura", () => {
  for (const v of ["1.230,05", "1230.05", "R$ 1.230,05"]) assert.equal(parseMoney(v), 123005);
  assert.equal(parseMoney("-10"), 0);
  assert.equal(parseMoney("0,09"), 9);
  for (const v of [
    "Curta1.a",
    "somenteletras",
    "Maiusculas00000",
    "forcade123456!",
    "FORCADE123456!",
    "Frasecomprida!",
    "Á".repeat(38) + "teste1!",
  ])
    assert.equal(strong(v), false);
  assert.equal(strong("Exemplo-1234"), true);
  for (const bad of [
    { split: 0 },
    { date: "2027-02-29" },
    { cents: -1 },
    { paid: 1 },
    { cents: 1.2 },
    { category: "ERRADA" },
  ])
    assert.throws(() => applyOp(empty(), { op: "save", entry: { ...entry, ...bad } }));
  const ex = example().entries;
  ex.push({ ...ex[0], name: "=1+1" });
  assert.ok(csv(ex).includes("'=1+1"));
  assert.equal(xlsx(ex)[0], 80);
  if (process.env.TEST_XLSX) writeFileSync(process.env.TEST_XLSX, xlsx(ex));
});
const bill = { ...entry, name: "Cartão de crédito", date: "2026-12-10", paid: false, cents: null, split: 1 };
const variable = { mode: "variable" },
  fixed = { mode: "fixed" };
const item = (l, m) => l.entries.find((e) => e.date.startsWith(m));
test("Fatura no dia 10, preenchimento individual, pagamento e novos meses", () => {
  let l = applyOp(empty(), { op: "save", entry: bill, recurrence: variable });
  assert.equal(l.entries.length, 13);
  assert.ok(l.entries.every((e) => e.date.endsWith("-10") && !e.paid && e.cents === null));
  const jan = item(l, "2027-01");
  assert.equal(share(jan), null);
  assert.throws(() => applyOp(l, { op: "pay", id: jan.id, paid: true }), /Informe o valor/);
  assert.throws(() => applyOp(l, { op: "save", entry: bill }));
  assert.throws(() => applyOp(l, { op: "save", entry: bill, recurrence: fixed }));
  for (const invalid of [{ paid: true }, { cents: 0 }, { cents: -10 }, { cents: 1, split: 2 }]) {
    assert.throws(() => applyOp(l, { op: "save", entry: { ...bill, ...invalid }, recurrence: variable }));
  }
  l = applyOp(l, { op: "save", id: jan.id, entry: { ...bill, date: jan.date, cents: 17213 } });
  assert.equal(stats(l.entries).pending, 17213);
  l = applyOp(l, { op: "pay", id: jan.id, paid: true });
  assert.equal(stats(l.entries).amount, 17213);
  assert.equal(stats(l.entries).missing, 12);
  assert.equal(item(l, "2027-02").cents, null);
  const future = withCurrentMonth(l, "2028-05");
  assert.equal(future.entries.length, 18);
  assert.deepEqual(future, withCurrentMonth(l, "2028-05"));
  assert.equal(item(future, "2028-01").cents, null);
  assert.equal(withCurrentMonth(future, "2028-05").entries.length, 18);
  l = applyOp(l, { op: "addMonth", month: "2028-02" });
  assert.equal(item(l, "2028-02").date, "2028-02-10");
  assert.throws(() => applyOp(l, { op: "copy", month: "2027-01", n: 1 }));
});
test("Valor preenchido na origem não passa para as outras faturas ou para a planilha", () => {
  const l = applyOp(empty(), {
    op: "save",
    entry: { ...bill, cents: 12599, split: 2, paid: true },
    recurrence: { ...variable, until: "2027-02" },
  });
  assert.equal(l.entries.length, 3);
  assert.equal(sum(l.entries), 6300);
  assert.equal(stats(l.entries).missing, 2);
  const row = item(l, "2027-01");
  assert.equal(row.split, 2);
  assert.equal(row.cents, null);
  assert.ok(!row.paid);
  assert.match(csv([row]), /;"";"2";"";"A preencher";/);
  const xml = strFromU8(unzipSync(xlsx([row]))["xl/worksheets/sheet1.xml"]);
  assert.ok(/<c r="D2" s="\d+"\/>/.test(xml) && /<c r="F2" s="\d+"\/>/.test(xml));
  assert.match(xml, /A preencher/);
  const exported = JSON.parse(jsonData(l.entries, l.months)).despesas;
  assert.equal(exported[0].minhaParte, 63);
  assert.equal(exported[1].minhaParte, null);
  assert.equal(exported[1].valorIntegral, null);
  assert.ok(exported[1].recorrencia.includes("variável"));
});
test("Valor fixo, último dia do mês, troca de regra e interrupção preservam exceções", () => {
  let l = applyOp(empty(), { op: "save", entry, recurrence: fixed });
  assert.equal(item(l, "2027-02").date, "2027-02-28");
  assert.equal(item(l, "2027-03").date, "2027-03-31");
  assert.equal(stats(l.entries).amount, 5161);
  assert.equal(stats(l.entries).pending, 5161 * 12);
  l = applyOp(l, { op: "pay", id: item(l, "2027-04").id, paid: true });
  l = applyOp(l, {
    op: "save",
    id: item(l, "2027-05").id,
    entry: { ...entry, date: "2027-05-31", cents: 23340, paid: false },
  });
  l = applyOp(l, {
    op: "save",
    id: item(l, "2027-02").id,
    entry: { ...entry, date: "2027-02-28", cents: 11900, paid: false },
    recurrence: fixed,
  });
  assert.equal(item(l, "2027-01").cents, entry.cents);
  assert.equal(item(l, "2027-03").date, "2027-03-31");
  assert.equal(item(l, "2027-03").cents, 11900);
  assert.equal(item(l, "2027-04").cents, entry.cents);
  assert.ok(item(l, "2027-04").paid);
  assert.equal(item(l, "2027-05").cents, 23340);
  assert.equal(item(withCurrentMonth(l, "2028-02"), "2028-02").date, "2028-02-29");
  l = applyOp(l, { op: "delete", id: item(l, "2027-03").id, following: true });
  assert.equal(l.entries.length, 5);
  assert.ok(item(l, "2027-04").paid);
  assert.equal(item(l, "2027-05").cents, 23340);
  assert.equal(item(l, "2027-05").monthly, undefined);
  assert.equal(item(withCurrentMonth(l, "2028-02"), "2028-02"), undefined);
});
test("Exclusões individuais sobrevivem à edição da série e à cópia do mês", () => {
  let l = applyOp(empty(), { op: "save", entry: bill, recurrence: variable });
  l = applyOp(l, { op: "delete", id: item(l, "2027-01").id });
  l = applyOp(l, { op: "save", id: item(l, "2026-12").id, entry: bill, recurrence: variable });
  assert.equal(item(l, "2027-01"), undefined);
  l = applyOp(l, { op: "save", entry });
  l = applyOp(l, { op: "copy", month: "2026-12", n: 14 });
  assert.equal(l.entries.filter((e) => e.date.startsWith("2027-01")).length, 1);
  assert.equal(l.entries.filter((e) => e.date.startsWith("2027-02")).length, 2);
  assert.equal(l.entries.filter((e) => e.date.startsWith("2028-02")).length, 2);
  assert.equal(new Set(l.entries.map((e) => e.id)).size, l.entries.length);
});
test("Conversão de uma conta avulsa e limites de término", () => {
  let l = applyOp(empty(), { op: "save", entry });
  const id = l.entries[0].id;
  for (const until of ["2026-11", "2026-12", "2030-01", "2027-13"]) {
    assert.throws(() => applyOp(l, { op: "save", id, entry, recurrence: { ...fixed, until } }));
  }
  l = applyOp(l, { op: "save", id, entry, recurrence: { ...fixed, until: "2028-02" } });
  assert.equal(l.entries.length, 15);
  assert.equal(item(l, "2028-02").date, "2028-02-29");
  l = applyOp(l, { op: "addMonth", month: "2028-03" });
  assert.equal(item(l, "2028-03"), undefined);
});

test("Contas essenciais e faturas têm categorias próprias, sem alterar as antigas", async () => {
  const { categories, applyOp, empty } = await import("../lib/ledger.ts");
  for (const category of ["Água e esgoto", "Energia elétrica", "Internet e telefonia", "Cartão de crédito", "Moradia", "Serviços"]) {
    assert.ok(categories.includes(category));
    const book = applyOp(empty(), { op: "save", entry: {
      name: "Conta de exemplo", category, date: "2026-12-10", cents: 1234, split: 1, paid: false
    } });
    assert.equal(book.entries[0].category, category);
  }
});

test("Excel usa tabela real, linhas listradas, filtros e tipos de célula editáveis", () => {
  const entries = [{ ...entry, id: "a", name: "Conta de exemplo" }, { ...entry, id: "b", name: "Outra conta" }];
  const files = unzipSync(xlsx(entries));
  const styles = strFromU8(files["xl/styles.xml"]);
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const table = strFromU8(files["xl/tables/table1.xml"]);
  assert.match(styles, /FF7045DA/);
  assert.match(styles, /FFF1F1F1/);
  assert.match(styles, /FFFFFFFF/);
  assert.match(styles, /FF000000/);
  assert.match(sheet, /<pane ySplit="1"/);
  assert.match(sheet, /<conditionalFormatting sqref="A2:H3"/);
  assert.match(sheet, /<c r="D2" s="6"><v>103.21<\/v>/);
  assert.match(sheet, /<c r="D3" s="3"><v>103.21<\/v>/);
  assert.match(table, /<autoFilter ref="A1:H3"/);
  assert.match(table, /showRowStripes="1"/);
});
