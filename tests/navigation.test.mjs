import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Navigation, views } from "../app/navigation.tsx";

const render = (mini) =>
  renderToStaticMarkup(createElement(Navigation, { view: 2, mini, accountTitle: "Minha conta", open: true }));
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
  assert.match(html, /aria-controls="menu-celular"/);
  assert.match(html, /<dialog id="menu-celular"/);
  assert.equal(html.match(/aria-current="page"/g).length, 2);
  assert.equal(html.match(/aria-label="Categorias"[^>]*aria-current="page"/g).length, 2);
  for (const [label] of views) assert.equal(html.split('aria-label="' + label + '"').length, 3);
});
