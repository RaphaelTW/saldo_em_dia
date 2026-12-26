import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Navigation, views } from "../app/navigation.tsx";

const render = (mini) =>
  renderToStaticMarkup(createElement(Navigation, { view: 2, mini, appearance: "light", accountTitle: "Minha conta", open: true }));
test("O botão de abrir continua fora do menu fechado, que deixa de receber foco", () => {
  assert.match(
    render(true),
    /aria-label="Abrir menu" aria-controls="menu-lateral" aria-expanded="false".*<aside [^>]*inert=""/,
  );
  assert.match(render(false), /aria-label="Fechar menu" aria-controls="menu-lateral" aria-expanded="true"/);
  assert.doesNotMatch(render(false), /<aside [^>]*inert/);
});
test("Os atalhos do celular e o menu lateral apontam para a mesma página", () => {
  const html = render(false);
  assert.doesNotMatch(html, /menu-celular|mobileDrawer|<dialog/);
  assert.equal(html.match(/menuToggle/g)?.length, 1);
  assert.equal(html.match(/p-tab-bar__tab/g)?.length, 5);
  assert.match(html, /p-tab-bar p-tab-bar-fixed/);
  const header = html.split("<header")[1].split("</header>")[0];
  assert.doesNotMatch(header, /menuToggle|Abrir menu/);
  assert.match(header, /aria-label="Ajuda"/);
  assert.match(header, /aria-label="Minha conta"/);
  assert.equal(html.match(/aria-current="page"/g).length, 2);
  assert.equal(html.match(/aria-label="Categorias"[^>]*aria-current="page"/g).length, 2);
  for (const [label] of views) assert.equal(html.split('aria-label="' + label + '"').length, 3);
});

import { readWorkspace, workspaceURL } from "../lib/navigation.ts";
test("A URL restaura as cinco telas e o mês sem armazenar dados da conta", () => {
  for (let i = 0; i < views.length; i++) {
    const url = new URL(workspaceURL(i, "2027-04", false, "#novidades"), "https://example.test");
    assert.deepEqual(readWorkspace(url.search), { view: i, month: "2027-04", demo: false });
    assert.equal(url.hash, "#novidades");
    assert.equal(url.pathname, "/");
  }
  assert.deepEqual(readWorkspace("?tela=invalida&mes=2027-19"), { view: 0, month: "", demo: false });
  assert.equal(readWorkspace("?demonstracao=1").demo, true);
});
