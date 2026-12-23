import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Summary, initialFilter, filterRows } from "../app/panels.tsx";
import { example } from "../lib/demo.ts";
import { stats } from "../lib/ledger.ts";

const items = example().entries.filter((e) => e.date.startsWith("2026-12"));
items.push({ ...items[0], id: "aberta", name: "A preencher", paid: false, cents: null });

test("O resumo oferece atalhos independentes do controle de privacidade", () => {
  const view = renderToStaticMarkup(createElement(Summary, { items, hidden: true, show: () => "••••••" }));
  for (const label of [
    "Mostrar valores",
    "Ver todas as despesas do mês",
    "Ver despesas pagas",
    "Ver despesas pendentes",
  ]) {
    assert.ok(view.includes('aria-label="' + label + '"'));
  }
  assert.ok(view.includes("1 valor a preencher"));
  assert.ok(!view.includes("R$"));
});
test("Contagens e valores dos atalhos coincidem com o mês, inclusive com despesas sem valor", () => {
  const rows = (status) => filterRows(items, { ...initialFilter, status });
  const { len, total, paid, pending, amount, missing } = stats(items);
  assert.equal(rows("").length, len);
  assert.equal(stats(rows("")).total, total);
  assert.equal(rows("paid").length, paid);
  assert.equal(stats(rows("paid")).total, amount);
  assert.equal(rows("pending").length, len - paid);
  assert.equal(stats(rows("pending")).total, pending);
  assert.equal(rows("missing").length, missing);
  assert.ok(rows("pending").includes(rows("missing")[0]));
});
