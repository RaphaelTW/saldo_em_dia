import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Dashboard from "../app/dashboard.tsx";
import { ReleaseList, VersionLink } from "../app/versions.tsx";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const { version } = JSON.parse(read("package.json"));
const releases = JSON.parse(read("app/releases.json"));
const render = (component) => renderToStaticMarkup(createElement(component));

test("O login e o botão do painel apontam para o mesmo histórico e mostram a versão atual", () => {
  for (const html of [render(Dashboard), render(VersionLink)]) {
    assert.ok(html.includes('href="#novidades"'));
    assert.ok(html.includes("v" + version));
    assert.ok(html.includes("Ver novidades"));
    assert.equal(html.match(/class="versionLink"/g).length, 1);
  }
});
test("Todas as versões estão no histórico, com uma única versão aberta", () => {
  const markup = render(ReleaseList);
  assert.equal(markup.match(/<details/g).length, releases.length);
  assert.equal(markup.match(/open=""/g).length, 1);
  assert.equal(version, releases[0].version);
  assert.ok(markup.includes("Atual"));
  for (const entry of releases) {
    assert.ok(markup.includes("v" + entry.version));
    assert.ok(markup.includes(entry.date));
    assert.ok(markup.includes(entry.title));
    assert.ok(read("CHANGELOG.md").includes("/releases/tag/v" + entry.version));
  }
});
test("O histórico do aplicativo está sincronizado com o pacote e o texto do GitHub", () => {
  execFileSync(process.execPath, ["scripts/versions.mjs", "check"]);
});

test("A versão da área pessoal fica no rodapé e não no título da página", () => {
  assert.match(read("app/footer.tsx"), /<VersionLink \/>/);
  assert.doesNotMatch(read("app/dashboard.tsx"), /<VersionLink/);
});

test("No login a versão é apresentada no rodapé, não no cabeçalho", () => {
  const html=render(Dashboard);
  const header=html.split("<header")[1].split("</header>")[0];
  const footer=html.split("<footer")[1].split("</footer>")[0];
  assert.doesNotMatch(header,/class="versionLink"/);
  assert.match(footer,/class="versionLink"/);
});

test("Changelog aparece por último, como link textual com a versão, junto aos demais atalhos", () => {
  const footer=render(Dashboard).split("<footer")[1].split("</footer>")[0];
  assert.ok(footer.indexOf("Sobre") < footer.indexOf("Privacidade e termos"));
  assert.ok(footer.indexOf("Privacidade e termos") < footer.indexOf("Cookies"));
  assert.ok(footer.indexOf("Cookies") < footer.indexOf("Changelog · v"+version));
  assert.ok(footer.indexOf("Apoiar") < footer.indexOf("Changelog · v"+version));
  const link=render(VersionLink);
  assert.doesNotMatch(link, /<svg/);
  assert.match(link, /Changelog · v/);
});
