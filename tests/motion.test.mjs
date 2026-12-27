import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("Anima a mudança de tela sem remontar o acesso, filtros ou preferências", () => {
  const dashboard = read("app/dashboard.tsx");
  const css = read("app/globals.css");
  assert.match(dashboard, /className="viewContent" key=\{view\}/);
  assert.doesNotMatch(dashboard, /className="viewContent" key=\{[^}]*month/);
  assert.match(css, /prefers-reduced-motion: no-preference[\s\S]*?\.viewContent \{ animation: viewReveal/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s*\.viewContent, \.feedback.toast, \.modal\[open\] \{ animation: none/);
  assert.doesNotMatch(css, /\.lockedCard[^{}]*\{[^{}]*animation:\s*viewReveal/);
});
