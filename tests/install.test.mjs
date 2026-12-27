import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InstallButton } from "../app/install.tsx";
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("Manifesto instalável tem identidade, ícones e modo independente", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.id, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  for (const size of ["192x192", "512x512"]) assert.ok(manifest.icons.some(i => i.sizes === size));
  assert.match(read("index.html"), /rel="manifest"/);
  assert.match(read("app/main.tsx"), /serviceWorker.register\("\/sw.js"\)/);
});
test("Instalação não solicita permissões nem guarda despesas offline", () => {
  const sw = read("public/sw.js");
  assert.doesNotMatch(sw, /caches\.|indexedDB|localStorage/);
  assert.match(sw, /event.request.mode !== "navigate"/);
  assert.match(sw, /Cache-Control.*no-store/);
  assert.match(sw, /addEventListener\("push"/);
  assert.doesNotMatch(read("app/install.tsx"), /requestPermission/);
  assert.match(renderToStaticMarkup(createElement(InstallButton, {})), /Instalar aplicativo/);
});
