import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { passwordProblem, applyOp, empty, changeProblems } from "../lib/ledger.ts";
import { AccessForm, request, friendlyError } from "../app/access.tsx";
import { Note } from "../app/ui.tsx";

test("Avisos de senha mostram só o que falta e explicam o excesso sem termos técnicos", () => {
  for (const [value, message] of [
    ["abcde123456!", "Falta uma letra maiúscula na senha."],
    ["ABCDE123456!", "Falta uma letra minúscula na senha."],
    ["Abcdefghijk!", "Falta um número na senha."],
    ["Abcdefghijk1", "Falta um símbolo especial (como ! ou #) na senha."],
    ["Abcdefghij1!", ""],
    ["Ábcdefghij1!", ""],
    ["Abcdefghi1!", "Falta 1 caractere para chegar a 12."],
    ["a".repeat(12), "Inclua uma letra maiúscula, um número e um símbolo especial (como ! ou #) na senha."],
  ])
    assert.equal(passwordProblem(value), message);
  assert.match(passwordProblem("Az1!"), /Faltam 8 caracteres/);
  assert.equal(passwordProblem("Az1!" + "á".repeat(34)), "");
  const long = passwordProblem("Az1!" + "á".repeat(35));
  assert.match(long, /longa demais/);
  assert.doesNotMatch(long, /bytes|bcrypt|72/);
});
test("Instruções diferenciam código e link. Alertas são anunciados por leitores de tela", () => {
  const render = (viaLink) =>
    renderToStaticMarkup(createElement(AccessForm, { account: { state: "pending", viaLink } }));
  assert.match(render(true), /Confirm email address/);
  assert.match(render(true), /neste mesmo navegador/);
  assert.doesNotMatch(render(false), /link|Supabase/);
  assert.match(render(false), /código de seis dígitos do e-mail/);
  assert.match(renderToStaticMarkup(createElement(Note, { error: "Corrija" })), /role="alert"/);
  assert.match(renderToStaticMarkup(createElement(Note, { success: "Salvo" })), /role="status"/);
});
test("Respostas inesperadas e falhas de conexão têm aviso seguro em português", async (t) => {
  const raw = "Internal Server Error";
  const fetch = t.mock.method(globalThis, "fetch");
  for (const response of [
    new Response(raw, { status: 502 }),
    Response.json({ error: raw }, { status: 400 }),
    new Response(raw, { headers: { "content-type": "application/json" } }),
  ]) {
    fetch.mock.mockImplementation(async () => response);
    await assert.rejects(request(), /Não conseguimos concluir/);
  }
  fetch.mock.mockImplementation(async () => {
    throw new Error(raw);
  });
  await assert.rejects(request(), /Verifique sua conexão/);
  assert.ok(!friendlyError(new Error(raw)).includes(raw));
  fetch.mock.mockImplementation(async () =>
    Response.json({ error: "Confira o e-mail.", feedback: true }, { status: 400 }),
  );
  await assert.rejects(request("register"), /Confira o e-mail/);
});
test("Uma despesa inválida indica o campo a corrigir", () => {
  const entry = {
    date: "2026-12-23",
    name: "Exemplo",
    category: "Outros",
    paid: false,
    cents: 200,
    split: 1,
  };
  for (const [key, value] of [
    ["date", "2026-02-30"],
    ["split", 101],
    ["cents", 0],
    ["name", ""],
    ["category", "-"],
  ]) {
    assert.throws(() => applyOp(empty(), { op: "save", entry: { ...entry, [key]: value } }), {
      message: changeProblems[key],
    });
  }
});

test("O login mantém a recuperação junto à senha, o cadastro e a demonstração disponíveis", () => {
  const html = renderToStaticMarkup(createElement(AccessForm, { account: { state: "new" } }));
  assert.match(html, /class="stack signInForm"/);
  assert.match(html, /type="password".*forgotLink.*Esqueci minha senha/);
  assert.equal(html.split("Esqueci minha senha").length, 2);
  assert.match(html, /Criar conta/);
  assert.match(html, /Ver demonstração/);
  assert.ok(html.includes('autoComplete="current-password"'));
});

test("A entrada oferece pausa nas ondas e mantém os campos acessíveis", async () => {
  const { LockScreen } = await import("../app/access.tsx");
  const form = createElement(AccessForm, { account: { state: "new" } });
  const view = renderToStaticMarkup(createElement(LockScreen, {}, form));
  assert.equal(view.match(/class="waveArtwork"/g)?.length, 2);
  assert.match(view, /src="\/login-waves.svg"/);
  assert.match(view, /src="\/login-waves-frost.svg"/);
  assert.match(view, /aria-label="Pausar ondas"/);
  assert.match(view, /type="button" class="p-field-touch-clear" aria-label="Limpar e-mail"/);
  assert.match(view, /class="capsHint" role="status"/);
  assert.match(view, /type="email".*autoComplete="username"/);
  assert.match(view, /aria-busy="false"/);
});

test("O fundo de acesso usa vidro pré-desfocado e não anima antes de carregar", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const access = readFileSync(new URL("../app/access.tsx", import.meta.url), "utf8");
  const frost = readFileSync(new URL("../public/login-waves-frost.svg", import.meta.url), "utf8");
  assert.match(css, /\.lockScreen:not\(\[data-frost-ready="true"\]\) \.waveArtwork,/);
  assert.match(css, /\.lockScreen:has\(\.registerForm, \.resetForm\) \.waveArtwork\s*\{\s*animation-play-state: paused/);
  assert.match(css, /\.lockedCard\.panel\s*\{[^}]*backdrop-filter:\s*none/);
  assert.match(access, /Promise\.all\(images\.map\(decode\)\)\.then/);
  assert.match(frost, /feGaussianBlur/);
  assert.doesNotMatch(frost, /<animate/);
});
