import test from "node:test";
import assert from "node:assert/strict";
import { themes, nextTheme, themeClasses, themeLabels, initialTheme } from "../lib/theme.ts";
test("A aparência alterna entre três temas e inclui o modo escuro do Puppertino", () => {
  assert.deepEqual(themes.map(nextTheme), ["dark", "contrast", "light"]);
  assert.match(themeClasses("contrast"), /p-dark-mode dark contrast/);
  assert.equal(themeLabels.contrast, "Alto contraste");
  assert.equal(initialTheme(), "light");
});

test("A cápsula animada do Puppertino mantém fundo amarelo e texto preto no alto contraste", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /\.contrast \.p-segmented\s*\{[^}]*--p-segmented-touch-pill: #ffe600/);
  assert.match(css, /\.contrast \.p-segment input:checked \+ span \{[^}]*color: #000/);
});
