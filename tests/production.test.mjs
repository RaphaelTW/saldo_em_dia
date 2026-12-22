import { migrate, mailbox } from "./support.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { readFileSync, readdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
test("Pacote de produção, CSP, senha e persistência com D1 efêmero", async () => {
  const dir = resolve("dist/server");
  const modules = [
    "index.js",
    ...readdirSync(dir, { recursive: true }).filter((s) => s !== "index.js" && s.endsWith(".js")),
  ].map((s) => ({ type: "ESModule", path: resolve(dir, s) }));
  const mail = mailbox(),
    email = "pessoa@example.invalid";
  const mf = new Miniflare({
    modules,
    modulesRoot: dir,
    compatibilityDate: "2026-05-15",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: ["DB"],
    outboundService: (req) => mail.receive(req),
    bindings: {
      TRUST_SITES_IDENTITY: "1",
      MAIL_ADMIN_EMAIL: "example@example.invalid",
      LUME_DATA_KEY: randomBytes(32).toString("base64"),
    },
  });
  try {
    const db = await mf.getD1Database("DB");
    await migrate(db);
    const origin = "https://lume.local",
      url = origin + "/api/lume";
    const headers = {
      "oai-authenticated-user-id": "local-example",
      "oai-authenticated-user-email": "example@example.invalid",
      origin: origin,
      "content-type": "application/json",
      "x-lume": "1",
    };
    const home = await mf.dispatchFetch(origin + "/", { headers });
    assert.equal(home.status, 200);
    const html = await home.text();
    const nonce = home.headers.get("content-security-policy")?.match(/nonce-([^']+)/)?.[1];
    assert.ok(nonce);
    const scripts = html.match(/<script\b[^>]*>/g);
    assert.ok(scripts?.length > 0);
    const loose = scripts.filter(
      (x) => !x.includes(nonce) && !x.includes("src=") && !x.includes("application/json"),
    );
    assert.equal(loose.length, 0, "Scripts sem nonce " + loose.map((t) => t.slice(0, 60)).join(","));
    assert.ok(html.includes("Saldo em Dia") && html.includes("Acesse sua conta"));
    assert.ok(!html.includes("Supermercado") && !html.includes("Despesas do mês"));
    const login = await mf.dispatchFetch(origin + "/login", { headers });
    assert.equal(login.status, 200);
    const screen = await login.text();
    assert.ok(screen.includes("Saldo em Dia") && screen.includes("Acesse sua conta"));
    assert.ok(!screen.includes("Supermercado"));
    const unauth = await mf.dispatchFetch(url);
    assert.equal(unauth.status, 401);
    assert.equal((await unauth.json()).state, "anonymous");
    const init = await mf.dispatchFetch(url, { headers });
    assert.equal(init.status, 200);
    assert.equal((await init.json()).state, "new");
    const password = "A#b1" + randomBytes(16).toString("hex");
    const post = (body) => mf.dispatchFetch(url, { method: "POST", body: JSON.stringify(body), headers });
    const settings = { action: "setupMail", from: "remetente@example.invalid", key: "local-dummy-key" };
    assert.equal((await post({ action: "register", email, password })).status, 503);
    assert.equal((await (await mf.dispatchFetch(url, { headers })).json()).state, "new");
    headers["oai-authenticated-user-email"] = "outro@example.invalid";
    assert.equal((await post(settings)).status, 403);
    headers["oai-authenticated-user-email"] = "example@example.invalid";
    mail.reject = true;
    assert.equal((await post(settings)).status, 503);
    mail.reject = false;
    const configured = await post(settings);
    assert.equal(configured.status, 200);
    assert.equal((await configured.text()).includes(settings.key), false);
    assert.ok(
      !(await db.prepare("select encrypted from mail_settings").first()).encrypted.includes(settings.key),
    );
    assert.equal(mail.sent[0].email, "example@example.invalid");
    const registration = await post({ action: "register", email, password });
    assert.equal((await registration.json()).state, "pending");
    assert.equal(registration.headers.get("set-cookie"), null);
    assert.equal((await post({ action: "login", email, password })).status, 403);
    assert.equal(mail.sent.at(-1).email, email);
    const activate = await post({ action: "activate", code: mail.sent.at(-1).code });
    assert.equal((await activate.json()).state, "locked");
    assert.equal((await post(settings)).status, 403);
    const res = await post({ action: "login", email, password });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).state, "open");
    headers.cookie = res.headers.get("set-cookie").split(";")[0];
    const status = await mf.dispatchFetch(url + "?view=login", { headers });
    const loginView = await status.json();
    assert.equal(loginView.state, "locked");
    assert.equal(loginView.canResume, true);
    assert.equal("ledger" in loginView, false);
    const write = await post({
      action: "change",
      change: {
        op: "save",
        entry: {
          name: "Luz fictícia",
          category: "Moradia",
          date: "2027-01-01",
          paid: false,
          split: 2,
          cents: 2070,
        },
      },
      revision: 0,
    });
    assert.equal(write.status, 200);
    assert.equal((await write.json()).revision, 1);
    const read = await mf.dispatchFetch(url, { headers });
    assert.equal((await read.json()).ledger.entries[0].cents, 2070);
    const save = (change, revision) => post({ action: "change", change, revision });
    const bill = {
      name: "Fatura fictícia",
      category: "Compras",
      date: "2026-12-10",
      split: 1,
      paid: false,
      cents: null,
    };
    const repeated = await save({ op: "save", entry: bill, recurrence: { mode: "variable" } }, 1);
    assert.equal(repeated.status, 200);
    const secondMonth = (await repeated.json()).ledger.entries.find((e) => e.date === "2027-01-10");
    assert.equal(secondMonth.cents, null);
    assert.equal((await save({ op: "pay", id: secondMonth.id, paid: true }, 2)).status, 400);
    const priced = await save(
      { op: "save", id: secondMonth.id, entry: { ...bill, date: secondMonth.date, cents: 3091 } },
      2,
    );
    assert.equal(priced.status, 200);
    assert.equal((await save({ op: "pay", id: secondMonth.id, paid: true }, 3)).status, 200);
    const privateLogin = await mf.dispatchFetch(origin + "/login", { headers });
    assert.ok(!(await privateLogin.text()).includes("Luz fictícia"));
    assert.equal((await post({ action: "logout" })).status, 200);
    assert.equal((await (await mf.dispatchFetch(url, { headers })).json()).state, "locked");
    const reopened = await (await post({ action: "login", email, password })).json();
    assert.equal(reopened.state, "open");
    const invoices = reopened.ledger.entries.filter((e) => e.series === secondMonth.series);
    assert.equal(invoices.length, 13);
    assert.equal(invoices.filter((e) => e.cents === null).length, 12);
    assert.equal(invoices.find((e) => e.paid).cents, 3091);
    assert.equal(reopened.ledger.plans[0].cents, null);
    headers.cookie = (await post({ action: "login", email, password })).headers
      .get("set-cookie")
      .split(";")[0];
    for (const status of [403, 403, 429]) {
      const invalid = await post({ action: "login", email, password: "senha incorreta" });
      assert.equal(invalid.status, status);
    }
    const lock = await (await mf.dispatchFetch(url, { headers })).json();
    assert.equal(lock.state, "blocked");
    assert.equal(lock.recoverable, true);
    assert.equal((await post({ action: "requestEmail", email: "outro@example.invalid" })).status, 200);
    assert.equal(mail.sent.at(-1).email, email);
    const changed = "B#2a" + randomBytes(12).toString("hex");
    const reset = await post({
      action: "reset",
      method: "email",
      code: mail.sent.at(-1).code,
      password: changed,
    });
    assert.equal(reset.status, 200);
    assert.equal((await reset.json()).unlocked, true);
    assert.equal((await (await mf.dispatchFetch(url, { headers })).json()).state, "locked");
    assert.equal((await post({ action: "login", email, password })).status, 403);
    const finalLogin = await (await post({ action: "login", email, password: changed })).json();
    assert.equal(finalLogin.ledger.entries.length, reopened.ledger.entries.length);
  } finally {
    await mf.dispose();
  }
});

test("Sem um provedor de identidade de confiança, a API não aceita os cabeçalhos do cliente", async () => {
  const dir = resolve("dist/server");
  const modules = [
    "index.js",
    ...readdirSync(dir, { recursive: true }).filter((s) => s !== "index.js" && s.endsWith(".js")),
  ].map((s) => ({ type: "ESModule", path: resolve(dir, s) }));
  const mf = new Miniflare({
    modules,
    modulesRoot: dir,
    compatibilityDate: "2026-05-15",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: ["DB"],
    bindings: { LUME_DATA_KEY: randomBytes(32).toString("base64") },
  });
  try {
    const result = await mf.dispatchFetch("https://saldo.local/api/lume", {
      headers: {
        "oai-authenticated-user-id": "example-local",
        "oai-authenticated-user-email": "example@example.invalid",
      },
    });
    assert.equal(result.status, 401);
    assert.equal((await result.json()).state, "anonymous");
  } finally {
    await mf.dispose();
  }
});
