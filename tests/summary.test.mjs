import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Summary, initialFilter, filterRows, Donut, categorySummary } from "../app/panels.tsx";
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

test("O gráfico abre a mesma seleção de categoria e situação na tabela", () => {
  for (const status of ["", "paid", "pending"]) {
    const { groups, total, len, missing } = categorySummary(items, status);
    const filtered = filterRows(items, { ...initialFilter, status });
    assert.equal(total, stats(filtered).total);
    assert.equal(len, filtered.length);
    assert.equal(missing, filtered.filter((e) => e.cents === null).length);
    assert.equal(
      groups.reduce((n, g) => n + g.total, 0),
      total,
    );
    for (const g of groups) {
      const rows = filterRows(items, { ...initialFilter, status, category: g.category });
      assert.equal(g.total, stats(rows).total);
      assert.equal(g.len, rows.length);
    }
  }
  assert.equal(categorySummary([], "pending").groups.length, 0);
});

test("As abas do gráfico preservam a privacidade e despesas sem valor não viram zero", () => {
  const render = (entries) =>
    renderToStaticMarkup(createElement(Donut, { items: entries, show: () => "••••••", go() {} }));
  const view = render(items);
  assert.match(view, /Despesas no gráfico/);
  assert.equal(view.match(/type="radio"/g).length, 3);
  assert.equal(view.match(/checked=""/g).length, 1);
  assert.doesNotMatch(view, /R\$/);
  const blank = render(items.filter((e) => e.cents === null));
  assert.match(blank, /A preencher/);
  assert.doesNotMatch(blank, /NaN|Infinity/);
});
