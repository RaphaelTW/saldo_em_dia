import { migrate, mailbox } from "./support.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createECDH } from "node:crypto";
import { writeFileSync } from "node:fs";
import { Miniflare } from "miniflare";
import { build } from "esbuild";
import { TOTP, URI } from "otpauth";
import { unzipSync, strFromU8 } from "fflate";
import {
  share,
  withCurrentMonth,
  applyOp,
  empty,
  parseMoney,
  sum,
  stats,
  moveDate,
  strong,
} from "../lib/ledger.ts";
import { example } from "../lib/demo.ts";
import { jsonData, csv, xlsx } from "../lib/export.ts";
const entry = {
  name: "Lançamento fictício",
  paid: true,
  category: "Outros",
  cents: 10321,
  split: 2,
  date: "2026-12-31",
};
test("Calendário, divisão ao centavo, edição, pagamento, cópias e exclusão", () => {
  let l = empty();
  assert.equal(l.months.length, 13);
  assert.equal(l.months[12], "2027-12");
  l = applyOp(l, { op: "save", entry });
  assert.equal(sum(l.entries), 5161);
  const id = l.entries[0].id;
  l = applyOp(l, { op: "duplicate", id, n: 3 });
  assert.deepEqual(
    l.entries.map((x) => x.date),
    ["2026-12-31", "2027-01-31", "2027-02-28", "2027-03-31"],
  );
  assert.equal(moveDate("2028-01-31", 1), "2028-02-29");
  assert.equal(stats(l.entries).pending, 3 * 5161);
  assert.throws(() => applyOp(l, { op: "duplicate", id, n: 3 }));
  l = applyOp(l, { op: "save", id, entry: { ...entry, split: 1 } });
  assert.equal(sum(l.entries), 10321 + 3 * 5161);
  l = applyOp(l, { op: "pay", id, paid: false });
  assert.equal(stats(l.entries).paid, 0);
  l = applyOp(l, { op: "delete", id });
  assert.equal(l.entries.length, 3);
  l = applyOp(l, { op: "addMonth", month: "2028-04" });
  assert.equal(l.months.at(-1), "2028-04");
  const all = applyOp(example(), { op: "copy", month: "2026-12", n: 12 });
  assert.equal(all.entries.length, 130);
  assert.equal(all.entries.filter((x) => x.paid && x.date.startsWith("2027")).length, 0);
});
test("Validações, dinheiro e exportação segura", () => {
  for (const v of ["1.230,05", "1230.05", "R$ 1.230,05"]) assert.equal(parseMoney(v), 123005);
  assert.equal(parseMoney("-10"), 0);
  assert.equal(parseMoney("0,09"), 9);
  for (const v of [
    "Curta1.a",
    "somenteletras",
    "Maiusculas00000",
    "forcade123456!",
    "FORCADE123456!",
    "Frasecomprida!",
    "Á".repeat(38) + "teste1!",
  ])
    assert.equal(strong(v), false);
  assert.equal(strong("Exemplo-1234"), true);
  for (const bad of [
    { split: 0 },
    { date: "2027-02-29" },
    { cents: -1 },
    { paid: 1 },
    { cents: 1.2 },
    { category: "ERRADA" },
  ])
    assert.throws(() => applyOp(empty(), { op: "save", entry: { ...entry, ...bad } }));
  const ex = example().entries;
  ex.push({ ...ex[0], name: "=1+1" });
  assert.ok(csv(ex).includes("'=1+1"));
  assert.equal(xlsx(ex)[0], 80);
  if (process.env.TEST_XLSX) writeFileSync(process.env.TEST_XLSX, xlsx(ex));
});
test("Worker e D1 em memória — acesso, sessão, armazenamento, bloqueio, recuperação e notificações simuladas", async (t) => {
  const keys = createECDH("prime256v1");
  keys.generateKeys();
  let push = 0;
  const bundled = await build({
    stdin: {
      contents: `import {handle} from './lib/server.ts';
    export default {fetch(request,env){return handle(request,request.headers.get("test-user"),env)}}`,
      resolveDir: process.cwd(),
    },
    platform: "node",
    target: "es2022",
    bundle: true,
    write: false,
    format: "esm",
    external: ["node:*", "crypto"],
    alias: { crypto: "node:crypto" },
  });
  const mail = mailbox(),
    email = "pessoa@example.invalid";
  const mf = new Miniflare({
    modules: true,
    script: bundled.outputFiles[0].text,
    compatibilityDate: "2026-05-15",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: ["DB"],
    bindings: {
      MAIL_FROM: "remetente@example.invalid",
      BREVO_API_KEY: "local-dummy-key",
      LUME_DATA_KEY: randomBytes(32).toString("base64"),
      LUME_VAPID_PUBLIC: keys.getPublicKey().toString("base64url"),
      LUME_VAPID_PRIVATE: keys.getPrivateKey().toString("base64url"),
    },
    outboundService: async (req) => {
      if (req.url.startsWith("https://api.brevo.com/")) return mail.receive(req);
      assert.equal(req.url, "https://fcm.googleapis.com/fake");
      assert.equal((await req.arrayBuffer()).byteLength, 4096);
      push++;
      return new Response("ok", { status: 201 });
    },
  });
  try {
    const db = await mf.getD1Database("DB");
    await migrate(db);
    let ck = "";
    const origin = "https://lume.test";
    const api = async (data, user = "a", cookie = ck, from = origin) => {
      const res = await mf.dispatchFetch(origin + "/api/lume", {
        method: data ? "POST" : "GET",
        headers: {
          ...(user ? { "test-user": user } : {}),
          cookie,
          origin: from,
          "content-type": "application/json",
          "x-lume": "1",
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      assert.ok(res.headers.get("cache-control").includes("no-store"));
      const json = await res.json();
      if (!mail.reject)
        assert.notEqual(res.status, 503, JSON.stringify({ error: json.error, action: data?.action }));
      return { ...json, status: res.status, cookie: res.headers.get("set-cookie") };
    };
    assert.equal((await api(null, "")).status, 401);
    assert.equal((await api()).state, "new");
    const password = "A!9q" + randomBytes(16).toString("hex");
    const next = "B?9a" + randomBytes(16).toString("hex");
    assert.equal((await api({ action: "register", password: "weak" })).status, 400);
    assert.equal((await api({ action: "register", password }, "a", "", "https://other.test")).status, 403);
    assert.equal((await api({ action: "register", email, password: "fraca" })).status, 400);
    assert.equal((await api({ action: "register", email: "invalido", password })).status, 400);
    assert.equal((await api({ action: "register", password })).status, 400);
    const pending = await api({ action: "register", email: " PESSOA@example.invalid ", password });
    assert.equal(pending.state, "pending");
    assert.equal(pending.cookie, null);
    assert.equal(pending.backup, undefined);
    assert.equal(pending.ledger, undefined);
    assert.equal(mail.sent[0].email, email);
    assert.ok(!JSON.stringify(pending).includes(email));
    assert.ok(!(await db.prepare("select email from accounts").first()).email.includes(email));
    assert.equal((await api()).state, "pending");
    for (const action of [
      "login",
      "change",
      "reset",
      "requestEmail",
      "renewBackup",
      "requestCode",
      "linkEmail",
      "confirmAuthenticator",
    ]) {
      const denied = await api({ action, email, password, code: mail.sent[0].code, method: "email" });
      assert.equal(denied.status, 403);
      assert.equal(denied.ledger, undefined);
    }
    assert.equal((await api({ action: "resendActivation" })).status, 429);
    const confirmed = await api({ action: "activate", code: mail.sent[0].code });
    assert.equal(confirmed.state, "locked");
    assert.equal(confirmed.emailVerified, true);
    assert.equal(confirmed.ledger, undefined);
    assert.equal((await api({ action: "activate", code: mail.sent[0].code })).status, 401);
    assert.equal((await api({ action: "login", email: "outra@example.invalid", password })).status, 403);
    const first = await api({ action: "login", email, password });
    assert.equal(first.state, "open");
    assert.match(confirmed.backup, /^\d{6}$/);
    assert.equal(first.ledger.entries.length, 0);
    assert.match(first.cookie, /Secure; HttpOnly; SameSite=Strict/);
    ck = first.cookie.split(";")[0];
    const raw = () => db.prepare("select * from accounts where owner='a'").first();
    assert.match((await raw()).password, /^\$2[aby]\$11\$/);
    assert.notEqual((await raw()).backup, confirmed.backup);
    assert.equal((await api()).state, "open");
    assert.equal((await api(null, "b")).state, "new");
    assert.equal(
      (await api({ action: "change", change: { op: "save", entry }, revision: 0 }, "a", "")).status,
      401,
    );
    const add = { action: "change", change: { op: "save", entry }, revision: 0 };
    assert.equal((await api(add)).revision, 1);
    assert.equal((await api(add)).status, 409);
    assert.ok(!(await raw()).ledger.includes(entry.name));
    assert.equal((await api()).ledger.entries[0].name, entry.name);
    const sub = {
      endpoint: "https://fcm.googleapis.com/fake",
      keys: {
        auth: randomBytes(16).toString("base64url"),
        p256dh: keys.getPublicKey().toString("base64url"),
      },
    };
    assert.equal(
      (await api({ action: "push", subscription: { ...sub, endpoint: "https://example.org" } })).status,
      400,
    );
    assert.ok((await api({ action: "push", subscription: sub })).push);
    assert.ok((await api({ action: "requestCode" })).sent);
    assert.equal(push, 1);
    assert.equal((await api({ action: "requestCode" })).status, 429);
    const wrong = { action: "login", email, password: next };
    assert.equal((await api(wrong)).attempts, 2);
    assert.equal((await api(wrong)).attempts, 1);
    const start = Date.now();
    assert.equal((await api(wrong)).state, "blocked");
    assert.ok((await raw()).blocked >= start + 599000);
    assert.equal((await api({ action: "login", email, password })).status, 429);
    assert.equal((await api()).state, "blocked");
    const expire = async () => db.prepare("UPDATE accounts SET blocked=0").run();
    await expire();
    assert.equal((await api()).state, "locked");
    const loginBlock = async () => {
      // Clique em Entrar com senha incorreta três vezes.
      for (const count of [2, 1]) assert.equal((await api(wrong)).attempts, count);
      const locked = await api(wrong);
      assert.equal(locked.status, 429);
      assert.equal(locked.lockReason, "login");
      assert.equal(locked.recoverable, true);
      assert.equal(locked.ledger, undefined);
      assert.ok(locked.blocked - locked.serverTime > 598000);
      assert.equal((await api()).blocked, locked.blocked);
      return locked;
    };
    const changePass = (code, value = next) => ({ action: "reset", method: "email", password: value, code });
    const requestUnlock = async () => {
      const delivery = await api({ action: "requestEmail", email: "outra@example.invalid" });
      assert.equal(delivery.sent, true);
      assert.equal(mail.sent.at(-1).email, email);
      assert.equal((await api()).codeAvailable, true);
      return mail.sent.at(-1).code;
    };
    const afterMinute = () => db.prepare("UPDATE accounts SET email_sent=0 WHERE owner='a'").run();
    await t.test(
      "Código de recuperação incorreto soma 10 minutos ao prazo anterior uma única vez",
      async () => {
        const lock = await loginBlock();
        assert.equal(
          (await api({ action: "reset", method: "backup", code: confirmed.backup, password: next })).status,
          429,
        );
        assert.equal((await api({ action: "requestCode" })).status, 429);
        assert.equal((await api(changePass("000000"))).status, 403);
        assert.equal((await raw()).blocked, lock.blocked);
        // Simula três minutos transcorridos, sem esperar no teste.
        await db.prepare("UPDATE accounts SET blocked=blocked-180000 WHERE owner='a'").run();
        const current = (await raw()).blocked;
        const code = await requestUnlock();
        assert.equal((await raw()).blocked, current);
        const bad = changePass(code === "000000" ? "111111" : "000000");
        const both = await Promise.all([api(bad), api(bad)]);
        for (const r of both) {
          assert.equal(r.blocked, current + 600000);
          assert.equal(r.status, 429);
          assert.equal(r.recoverable, false);
          assert.equal(r.lockReason, "extended");
        }
        assert.equal((await api(changePass(code))).status, 429);
        assert.equal((await api({ action: "requestEmail" })).status, 429);
        assert.equal((await api({ action: "login", email, password })).blocked, current + 600000);
        assert.equal((await raw()).email_challenge, null);
        await expire();
        await afterMinute();
        assert.equal((await api({ action: "login", email, password })).state, "open");
      },
    );
    await t.test(
      "A senha nova com código correto remove o bloqueio, revoga sessões e preserva os lançamentos",
      async () => {
        const lock = await loginBlock();
        const stale = await requestUnlock();
        await db.prepare("UPDATE accounts SET email_expires=0 WHERE owner='a'").run();
        assert.equal((await api(changePass(stale))).status, 403);
        assert.equal((await api()).blocked, lock.blocked);
        await afterMinute();
        const code = await requestUnlock();
        assert.equal((await api(changePass(code, "curta"))).status, 400);
        assert.equal((await api(changePass(code, password))).status, 400);
        assert.equal((await api()).state, "blocked");
        const ok = await api(changePass(code));
        assert.equal(ok.unlocked, true);
        assert.equal(ok.state, "locked");
        assert.equal(ok.ledger, undefined);
        const row = await raw();
        assert.equal(row.blocked, 0);
        assert.equal(row.lock_reason, null);
        assert.equal(row.failures + row.code_failures, 0);
        assert.equal(row.email_challenge, null);
        assert.equal((await api()).state, "locked");
        assert.equal((await api(changePass(code))).status, 403);
        assert.equal((await api({ action: "login", email, password })).attempts, 2);
        const reopened = await api({ action: "login", email, password: next });
        assert.equal(reopened.ledger.entries[0].name, entry.name);
        assert.equal(
          (await api({ action: "reset", method: "backup", password, code: ok.backup })).status,
          200,
        );
        await afterMinute();
      },
    );

    const savedBackup = await api({ action: "login", email, password });
    ck = savedBackup.cookie.split(";")[0];
    const renewed = await api({ action: "renewBackup" });
    const wrongCode = {
      action: "reset",
      code: renewed.backup === "000123" ? "123456" : "000123",
      password: next,
      method: "backup",
    };
    assert.equal((await api(wrongCode)).attempts, 2);
    assert.equal((await api(wrongCode)).attempts, 1);
    assert.equal((await api(wrongCode)).state, "blocked");
    assert.ok((await raw()).blocked > Date.now() + 598000);
    await expire();
    const reset = await api({ ...wrongCode, code: renewed.backup });
    assert.equal(reset.state, "locked");
    assert.match(reset.backup, /^\d{6}$/);
    assert.equal((await api({ action: "login", email, password })).status, 403);
    const second = await api({ action: "login", email, password: next });
    ck = second.cookie.split(";")[0];
    assert.equal(second.ledger.entries.length, 1);
    const setup = await api({ action: "startAuthenticator" });
    const totp = URI.parse(setup.uri);
    assert.ok(totp instanceof TOTP);
    const code = totp.generate();
    assert.ok((await api({ action: "confirmAuthenticator", code })).totp);
    assert.equal((await api({ action: "reset", password, method: "totp", code })).status, 403);
    const change = await api({
      action: "reset",
      password,
      method: "totp",
      code: totp.generate({ timestamp: Date.now() + 30000 }),
    });
    assert.equal(change.status, 200);
    assert.equal((await api()).state, "locked");
    const third = await api({ action: "login", email, password });
    ck = third.cookie.split(";")[0];
    assert.equal((await api({ action: "logout" })).state, "locked");
    assert.equal((await api()).state, "locked");

    await t.test("E-mail indisponível, reenvio, correção, expiração e bloqueio da ativação", async () => {
      const candidate = "b",
        alt = "pessoa2@example.invalid";
      const call = (data) => api(data, candidate, "");
      const read = () => db.prepare("SELECT * FROM accounts WHERE owner='b'").first();
      const afterMinute = () => db.prepare("UPDATE accounts SET email_sent=0 WHERE owner='b'").run();
      mail.reject = true;
      const failed = await call({ action: "register", email, password });
      assert.equal(failed.status, 503);
      assert.equal(failed.state, "pending");
      assert.ok(!failed.error.includes("internal provider"));
      assert.equal((await read()).email_challenge, null);
      assert.equal((await call({ action: "resendActivation" })).status, 429);
      mail.reject = false;
      await afterMinute();
      const resend = { action: "resendActivation", email: alt };
      const attempts = await Promise.all([call(resend), call(resend)]);
      assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 429]);
      assert.equal(mail.sent.at(-1).email, alt);
      const activate = { action: "activate", code: mail.sent.at(-1).code };
      assert.notEqual((await read()).email_challenge, activate.code);
      assert.equal((await read()).email_verified_at, null);
      await db.prepare("UPDATE accounts SET email_expires=0 WHERE owner='b'").run();
      assert.equal((await call(activate)).attempts, 2);
      await afterMinute();
      assert.equal((await call(resend)).sent, true);
      const wrong = mail.sent.at(-1).code === "123456" ? "123455" : "123456";
      assert.equal((await call({ ...activate, code: wrong })).attempts, 1);
      const lock = await call({ ...activate, code: wrong });
      assert.equal(lock.state, "blocked");
      assert.ok(lock.blocked > Date.now() + 598000);
      assert.equal((await read()).email_challenge, null);
      assert.equal((await call(resend)).status, 429);
      assert.equal((await call({ ...activate, code: mail.sent.at(-1).code })).status, 429);
      await expire();
      await afterMinute();
      await call(resend);
      assert.equal((await call({ ...activate, code: mail.sent.at(-1).code })).state, "locked");
      assert.equal((await call({ action: "login", password, email: alt })).state, "open");
    });

    await t.test(
      "Recuperação entrega apenas ao e-mail confirmado e o código só pode ser usado uma vez",
      async () => {
        const send = { action: "requestEmail", email: "outro@example.invalid" };
        const details = await api(send);
        assert.ok(details.sent);
        assert.equal(details.code, undefined);
        assert.equal(mail.sent.at(-1).email, email);
        assert.ok(mail.sent.at(-1).subject.includes("senha"));
        assert.equal((await api(send)).status, 429);
        const reset = { action: "reset", method: "email", password: next, code: mail.sent.at(-1).code };
        const firstCode = reset.code;
        assert.equal((await api({ ...reset, method: "push" })).status, 403);
        await db.prepare("UPDATE accounts SET email_sent=0 WHERE owner='a'").run();
        await api(send);
        reset.code = mail.sent.at(-1).code;
        if (reset.code !== firstCode) assert.equal((await api({ ...reset, code: firstCode })).status, 403);
        const sessions = await Promise.all([api(reset), api(reset)]);
        assert.equal(sessions.filter((x) => x.status === 200).length, 1);
        assert.equal((await raw()).email_challenge, null);
        assert.equal((await api(reset)).status, 403);
        assert.equal((await api({ action: "login", password: next, email })).ledger.entries.length, 1);
        await db.prepare("UPDATE accounts SET email_sent=0 WHERE owner='a'").run();
        await api(send);
        const incorrect = mail.sent.at(-1).code === "456789" ? "456790" : "456789";
        for (const n of [2, 1]) assert.equal((await api({ ...reset, code: incorrect })).attempts, n);
        assert.equal((await api({ ...reset, code: incorrect })).state, "blocked");
        assert.equal((await api(send)).status, 429);
        assert.equal((await raw()).email_challenge, null);
        await expire();
      },
    );

    await t.test(
      "Conta anterior preserva seus dados e vincula e-mail só com sessão, senha e confirmação",
      async () => {
        await db
          .prepare("UPDATE accounts SET email=NULL,email_verified_at=NULL,email_sent=0 WHERE owner='a'")
          .run();
        const link = { action: "linkEmail", email, password: next };
        assert.equal((await api({ action: "requestEmail" })).status, 403);
        assert.equal((await api(link, "a", "")).status, 401);
        const old = await api({ action: "login", password: next });
        assert.equal(old.state, "open");
        ck = old.cookie.split(";")[0];
        assert.equal((await api({ ...link, password })).status, 403);
        assert.equal((await api(link)).sent, true);
        assert.equal((await raw()).email, null);
        const confirm = { action: "confirmLink", email, code: mail.sent.at(-1).code };
        assert.equal((await api({ ...confirm, email: "outra@example.invalid" })).status, 403);
        assert.equal((await api(confirm)).emailVerified, true);
        assert.equal((await api(link)).status, 409);
        assert.equal((await api()).ledger.entries[0].name, entry.name);
        assert.equal((await api({ action: "login", password: next })).status, 403);
        assert.equal((await api({ action: "login", password: next, email })).state, "open");
      },
    );
  } finally {
    await mf.dispose();
  }
});

const bill = { ...entry, name: "Cartão de crédito", date: "2026-12-10", paid: false, cents: null, split: 1 };
const variable = { mode: "variable" },
  fixed = { mode: "fixed" };
const item = (l, m) => l.entries.find((e) => e.date.startsWith(m));
test("Fatura no dia 10, preenchimento individual, pagamento e novos meses", () => {
  let l = applyOp(empty(), { op: "save", entry: bill, recurrence: variable });
  assert.equal(l.entries.length, 13);
  assert.ok(l.entries.every((e) => e.date.endsWith("-10") && !e.paid && e.cents === null));
  const jan = item(l, "2027-01");
  assert.equal(share(jan), null);
  assert.throws(() => applyOp(l, { op: "pay", id: jan.id, paid: true }), /Informe o valor/);
  assert.throws(() => applyOp(l, { op: "save", entry: bill }));
  assert.throws(() => applyOp(l, { op: "save", entry: bill, recurrence: fixed }));
  for (const invalid of [{ paid: true }, { cents: 0 }, { cents: -10 }, { cents: 1, split: 2 }]) {
    assert.throws(() => applyOp(l, { op: "save", entry: { ...bill, ...invalid }, recurrence: variable }));
  }
  l = applyOp(l, { op: "save", id: jan.id, entry: { ...bill, date: jan.date, cents: 17213 } });
  assert.equal(stats(l.entries).pending, 17213);
  l = applyOp(l, { op: "pay", id: jan.id, paid: true });
  assert.equal(stats(l.entries).amount, 17213);
  assert.equal(stats(l.entries).missing, 12);
  assert.equal(item(l, "2027-02").cents, null);
  const future = withCurrentMonth(l, "2028-05");
  assert.equal(future.entries.length, 18);
  assert.deepEqual(future, withCurrentMonth(l, "2028-05"));
  assert.equal(item(future, "2028-01").cents, null);
  assert.equal(withCurrentMonth(future, "2028-05").entries.length, 18);
  l = applyOp(l, { op: "addMonth", month: "2028-02" });
  assert.equal(item(l, "2028-02").date, "2028-02-10");
  assert.throws(() => applyOp(l, { op: "copy", month: "2027-01", n: 1 }));
});
test("Valor preenchido na origem não passa para as outras faturas ou para a planilha", () => {
  const l = applyOp(empty(), {
    op: "save",
    entry: { ...bill, cents: 12599, split: 2, paid: true },
    recurrence: { ...variable, until: "2027-02" },
  });
  assert.equal(l.entries.length, 3);
  assert.equal(sum(l.entries), 6300);
  assert.equal(stats(l.entries).missing, 2);
  const row = item(l, "2027-01");
  assert.equal(row.split, 2);
  assert.equal(row.cents, null);
  assert.ok(!row.paid);
  assert.match(csv([row]), /;"";"2";"";"A preencher";/);
  const xml = strFromU8(unzipSync(xlsx([row]))["xl/worksheets/sheet1.xml"]);
  assert.ok(xml.includes('<c r="D2"/>') && xml.includes('<c r="F2"/>'));
  assert.match(xml, /A preencher/);
  const exported = JSON.parse(jsonData(l.entries, l.months)).despesas;
  assert.equal(exported[0].minhaParte, 63);
  assert.equal(exported[1].minhaParte, null);
  assert.equal(exported[1].valorIntegral, null);
  assert.ok(exported[1].recorrencia.includes("variável"));
});
test("Valor fixo, último dia do mês, troca de regra e interrupção preservam exceções", () => {
  let l = applyOp(empty(), { op: "save", entry, recurrence: fixed });
  assert.equal(item(l, "2027-02").date, "2027-02-28");
  assert.equal(item(l, "2027-03").date, "2027-03-31");
  assert.equal(stats(l.entries).amount, 5161);
  assert.equal(stats(l.entries).pending, 5161 * 12);
  l = applyOp(l, { op: "pay", id: item(l, "2027-04").id, paid: true });
  l = applyOp(l, {
    op: "save",
    id: item(l, "2027-05").id,
    entry: { ...entry, date: "2027-05-31", cents: 23340, paid: false },
  });
  l = applyOp(l, {
    op: "save",
    id: item(l, "2027-02").id,
    entry: { ...entry, date: "2027-02-28", cents: 11900, paid: false },
    recurrence: fixed,
  });
  assert.equal(item(l, "2027-01").cents, entry.cents);
  assert.equal(item(l, "2027-03").date, "2027-03-31");
  assert.equal(item(l, "2027-03").cents, 11900);
  assert.equal(item(l, "2027-04").cents, entry.cents);
  assert.ok(item(l, "2027-04").paid);
  assert.equal(item(l, "2027-05").cents, 23340);
  assert.equal(item(withCurrentMonth(l, "2028-02"), "2028-02").date, "2028-02-29");
  l = applyOp(l, { op: "delete", id: item(l, "2027-03").id, following: true });
  assert.equal(l.entries.length, 5);
  assert.ok(item(l, "2027-04").paid);
  assert.equal(item(l, "2027-05").cents, 23340);
  assert.equal(item(l, "2027-05").monthly, undefined);
  assert.equal(item(withCurrentMonth(l, "2028-02"), "2028-02"), undefined);
});
test("Exclusões individuais sobrevivem à edição da série e à cópia do mês", () => {
  let l = applyOp(empty(), { op: "save", entry: bill, recurrence: variable });
  l = applyOp(l, { op: "delete", id: item(l, "2027-01").id });
  l = applyOp(l, { op: "save", id: item(l, "2026-12").id, entry: bill, recurrence: variable });
  assert.equal(item(l, "2027-01"), undefined);
  l = applyOp(l, { op: "save", entry });
  l = applyOp(l, { op: "copy", month: "2026-12", n: 14 });
  assert.equal(l.entries.filter((e) => e.date.startsWith("2027-01")).length, 1);
  assert.equal(l.entries.filter((e) => e.date.startsWith("2027-02")).length, 2);
  assert.equal(l.entries.filter((e) => e.date.startsWith("2028-02")).length, 2);
  assert.equal(new Set(l.entries.map((e) => e.id)).size, l.entries.length);
});
test("Conversão de uma conta avulsa e limites de término", () => {
  let l = applyOp(empty(), { op: "save", entry });
  const id = l.entries[0].id;
  for (const until of ["2026-11", "2026-12", "2030-01", "2027-13"]) {
    assert.throws(() => applyOp(l, { op: "save", id, entry, recurrence: { ...fixed, until } }));
  }
  l = applyOp(l, { op: "save", id, entry, recurrence: { ...fixed, until: "2028-02" } });
  assert.equal(l.entries.length, 15);
  assert.equal(item(l, "2028-02").date, "2028-02-29");
  l = applyOp(l, { op: "addMonth", month: "2028-03" });
  assert.equal(item(l, "2028-03"), undefined);
});
