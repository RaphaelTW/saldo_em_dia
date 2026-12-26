import test from "node:test";
import assert from "node:assert/strict";
import { themes, nextTheme, themeClasses, themeLabels, initialTheme } from "../lib/theme.ts";
test("A aparência alterna entre três temas e inclui o modo escuro do Puppertino", () => {
  assert.deepEqual(themes.map(nextTheme), ["dark", "contrast", "light"]);
  assert.match(themeClasses("contrast"), /p-dark-mode dark contrast/);
  assert.equal(themeLabels.contrast, "Alto contraste");
  assert.equal(initialTheme(), "light");
});
