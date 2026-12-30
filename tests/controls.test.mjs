import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Manage } from "../app/forms.tsx";
import { Switch, Tick, Select } from "../app/ui.tsx";
import { example } from "../lib/demo.ts";

const html = (component, props) => renderToStaticMarkup(createElement(component, props));
const ledger = example();
const form = (popup) => html(Manage, { ledger, month: "2026-12", filtered: ledger.entries, popup });

test("O interruptor usa a caixa nativa, com nome, estado e trilho do Puppertino", () => {
  for (const on of [true, false]) {
    const markup = html(Switch, { label: "Modo escuro", on, change() {} });
    assert.match(
      markup,
      /^<label class="p-switch p-switch-touch p-sys-purple"[^>]*><input type="checkbox" aria-label="Modo escuro"[^>]*\/><span><\/span><\/label>$/,
    );
    assert.equal(markup.includes("checked="), on);
    assert.ok(markup.includes('data-p-lens="clear"'));
  }
  const disabled = html(Tick, { label: "Já está paga", disabled: true, checked: false });
  assert.match(
    disabled,
    /<label class="p-checkbox checkRow"><input type="checkbox" disabled="".*<span><\/span>Já está paga/,
  );
  assert.match(html(Select, {}), /class="p-select p-select-touch"><select/);
});

test("O editor usa o teclado adequado e oferece escolhas exclusivas por recorrência", () => {
  const edit = form({ type: "edit", editPlan: true });
  assert.match(edit, /p-button p-button-touch p-button-default dateCapsule/);
  assert.match(edit, /p-field p-field-touch" inputMode="decimal"/);
  assert.match(edit, /p-segmented p-segmented-touch/);
  assert.equal(edit.match(/type="radio" name="recorrencia"/g).length, 2);
  assert.equal(edit.match(/name="recorrencia"[^>]*checked=""/g).length, 1);
  assert.match(form({ type: "month" }), /type="month" class="p-field p-field-touch"/);
  assert.match(form({ type: "copy" }), /type="number" inputMode="numeric"/);
});

test("A exportação apresenta quatro formatos e começa com Excel selecionado", () => {
  const view = form({ type: "export" });
  assert.equal(view.match(/class="p-radio"/g).length, 4);
  assert.equal(view.match(/name="formato"[^>]*checked=""/g).length, 1);
  assert.match(view, /name="formato"[^>]*value="xlsx"/);
});


import { FinanceTabs } from "../app/finance.tsx";
test("Relatórios oferecem oito botões Puppertino independentes, com uma seção atual",()=>{
  const markup=html(FinanceTabs,{tab:"calendar",setTab(){}});
  assert.equal((markup.match(/<button/g)||[]).length,9);
  assert.equal((markup.match(/aria-current="page"/g)||[]).length,1);
  assert.match(markup,/aria-current="page"[^>]*>Calendário<\/button>/);
  assert.match(markup,/p-button p-button-touch/);
  assert.doesNotMatch(markup,/p-segmented/);
});
