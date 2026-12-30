import test from "node:test";
import assert from "node:assert/strict";
import {
  empty,
  applyOp,
  monthlyBalance,
  projection,
  backupArchive,
  parseBackup,
  financialEvent,
  breakdown,
  sum,
} from "../lib/ledger.ts";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  BalanceCard,
  CategoryTools,
  FinanceWorkspace,
} from "../app/finance.tsx";
import { financeSection } from "../lib/navigation.ts";
const expense = {
  name: "Compra fictícia",
  date: "2027-01-31",
  cents: 10001,
  split: 1,
  category: "Compras",
  paid: true,
};
test("Parcelas distribuem centavos exatos e respeitam fim do mês, sem duplicar ou virar recorrência", () => {
  let l = applyOp(empty(), { op: "installments", entry: expense, n: 3 });
  assert.deepEqual(
    l.entries.map((e) => e.date),
    ["2027-01-31", "2027-02-28", "2027-03-31"],
  );
  assert.equal(sum(l.entries), 10001);
  assert.deepEqual(
    l.entries.map((e) => e.paid),
    [true, false, false],
  );
  assert.deepEqual(
    l.entries.map((e) => e.installment.index),
    [1, 2, 3],
  );
  assert.throws(() =>
    applyOp(l, { op: "duplicate", id: l.entries[0].id, n: 4 }),
  );
  assert.throws(() =>
    applyOp(l, {
      op: "save",
      id: l.entries[0].id,
      entry: expense,
      recurrence: { mode: "fixed" },
    }),
  );
  const edited = applyOp(l, {
    op: "save",
    id: l.entries[0].id,
    entry: { ...expense, cents: 3335 },
  });
  assert.equal(edited.entries[0].installment.total, 3);
  assert.equal(edited.entries[1].cents, l.entries[1].cents);
});
test("Receitas, saldo previsto e realizado e projeção consideram recebimentos, parcelas e valores desconhecidos", () => {
  let l = applyOp(empty(), {
    op: "saveIncome",
    income: {
      name: "Salário fictício",
      date: "2027-01-31",
      cents: 300000,
      received: true,
    },
    repeat: 3,
  });
  l = applyOp(l, { op: "installments", entry: expense, n: 3 });
  assert.equal(l.incomes[1].date, "2027-02-28");
  assert.equal(l.incomes[1].received, false);
  assert.deepEqual(monthlyBalance(l, "2027-01"), {
    revenue: 300000,
    received: 300000,
    cost: 3334,
    paid: 3334,
    loanNet: 0,
    balance: 296666,
    cash: 296666,
    missing: 0,
  });
  assert.equal(projection(l, "2027-01")[0].balance, 296666);
  l = applyOp(l, {
    op: "save",
    entry: {
      ...expense,
      date: "2027-01-10",
      name: "Variável",
      cents: null,
      paid: false,
    },
    recurrence: { mode: "variable" },
  });
  assert.equal(projection(l, "2027-12")[0].missing, 1);
});
test("Categorias personalizadas, limites e metas preservam relações e entram no backup e auditoria", () => {
  let l = empty();
  l = applyOp(l, {
    op: "saveCategory",
    category: { name: "Pets", color: "#123456", icon: "tag" },
  });
  l = applyOp(l, { op: "save", entry: { ...expense, category: "Pets" } });
  l = applyOp(l, {
    op: "setBudget",
    month: "2027-01",
    category: "Pets",
    cents: 15000,
  });
  l = applyOp(l, {
    op: "saveGoal",
    goal: { name: "Reserva", target: 100000, saved: 23000 },
  });
  const before = l;
  l = applyOp(l, {
    op: "saveCategory",
    previous: "Pets",
    category: { name: "Animais", icon: "gift", color: "#abcdef" },
  });
  assert.equal(l.entries[0].category, "Animais");
  assert.equal(l.budgets[0].category, "Animais");
  assert.equal(breakdown(l.entries)[0].category, "Animais");
  assert.throws(() => applyOp(l, { op: "deleteCategory", name: "Animais" }));
  assert.throws(() =>
    applyOp(l, { op: "save", entry: { ...expense, category: "Desconhecida" } }),
  );
  assert.equal(financialEvent(before, l, "saveCategory", 1, 0).changed, 1);
  assert.deepEqual(
    parseBackup(backupArchive(l)).ledger,
    JSON.parse(JSON.stringify(l)),
  );
  assert.deepEqual(
    parseBackup({ ...backupArchive(empty()), version: 1 }).ledger,
    empty(),
  );
});
test("As telas de finanças mostram recursos e aceitam categorias, metas e calendário", () => {
  const ledger = applyOp(empty(), {
    op: "saveIncome",
    income: {
      name: "Receita fictícia",
      date: "2027-01-01",
      cents: 1000,
      received: false,
    },
  });
  const props = {
    ledger,
    month: "2027-01",
    show: String,
    submit: async () => true,
    busy: false,
    go: () => {},
    setTab: () => {},
    openExpense: () => {},
  };
  assert.match(
    renderToStaticMarkup(createElement(BalanceCard, props)),
    /Saldo previsto/,
  );
  assert.match(
    renderToStaticMarkup(createElement(CategoryTools, props)),
    /Orçamento mensal/,
  );
  for (const [tab, label] of [
    ["income", "Receita fictícia"],
    ["goals", "Metas financeiras"],
    ["projection", "Próximos 6 meses"],
    ["calendar", "01\/01\/2027"],
  ]) {
    assert.ok(
      renderToStaticMarkup(
        createElement(FinanceWorkspace, { ...props, tab }),
      ).includes(label),
    );
  }
  assert.equal(financeSection("?secao=calendar"), "calendar");
  assert.equal(financeSection("?secao=privado"), "reports");
});
test("Categorias de assinaturas e internet preservam os registros e os ícones antigos",()=>{
  let l=applyOp(empty(),{op:"save",entry:{...expense,category:"Assinaturas de música"},recurrence:{mode:"fixed"}});
  assert.equal(l.entries.filter(e=>e.date.startsWith("2027-02"))[0].category,"Assinaturas de música");
  assert.equal(parseBackup(backupArchive(l)).ledger.entries.length,l.entries.length);
  assert.equal(financeSection("?secao=subscriptions"),"subscriptions");
});
