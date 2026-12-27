import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { AuthSkeleton, WorkspaceSkeleton } from "../app/skeleton.tsx";
test("Carregamento do acesso informa a espera sem campos interativos", () => {
  const html = renderToStaticMarkup(createElement(AuthSkeleton, {}));
  assert.match(html, /role="status" aria-busy="true"/);
  assert.match(html, /Verificando seu acesso/);
  assert.doesNotMatch(html, /<input|<button|R\$/);
});
test("Todas as telas têm uma prévia neutra, sem valores ou despesas", () => {
  for (let view=0; view<5; view++) {
    const html = renderToStaticMarkup(createElement(WorkspaceSkeleton, {view}));
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /skeletonRow/);
    assert.doesNotMatch(html, /R\$|<button|<input/);
  }
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /prefers-reduced-motion: no-preference[\s\S]*?animation: skeletonBreath/);
});
