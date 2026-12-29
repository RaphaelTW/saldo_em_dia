import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { handle } from "../lib/server.ts";
import { URI } from "otpauth";
const origin = "https://app.example.invalid";
const email = "cadastro@example.invalid";
const password = "Ficticia!8#" + randomBytes(9).toString("hex");
const next = "Outra!8#" + randomBytes(10).toString("hex");
const wrong = (n) => (n === "000000" ? "000001" : "000000");
function harness(viaLink = false, social = {}) {
  const data = new Map(),
    mails = [],
    key = randomBytes(32).toString("base64");
  const links=new Map();
  const db = {
    async socialLink(id){return links.get(id)||null;},
    async socialLinks(owner){return [...links.values()].filter(l=>l.owner===owner);},
    async addSocialLink(link){if(links.has(link.identity)||[...links.values()].some(l=>l.owner===link.owner&&l.provider===link.provider))return false;links.set(link.identity,link);return true;},
    async setSocialLink(owner,version,account,provider,link){
      const row=data.get(owner);if(!row||row.version!==version)return false;
      const prev=[...links.values()].find(l=>l.owner===owner&&l.provider===provider);
      if(link&&(links.has(link.identity)&&links.get(link.identity).owner!==owner||prev&&prev.identity!==link.identity))return false;
      if(!link&&!prev)return false;
      if(link)links.set(link.identity,link);else links.delete(prev.identity);
      data.set(owner,{...row,version:version+1,account});return true;
    },
    async key() {
      return key;
    },
    async load(id, book) {
      let a = data.get(id);
      return a ? { ...a, book: book ? a.book : undefined } : null;
    },
    async put(row) {
      const old = data.get(row.owner);
      if ((old?.version || 0) !== row.version) return false;
      data.set(row.owner, { ...old, ...row, version: row.version + 1 });
      return true;
    },
    async remove(id,version) {
      if(data.get(id)?.version!==version)return false;
      return data.delete(id);
    },
    async limit() {
      return true;
    },
  };
  const mail = {
    viaLink,
    async send(to, kind, value, verifier) {
      mails.push({ to, kind, value, verifier });
    },
    async exchange(code, verifier) {
      return mails.find((m) => m.verifier === verifier && code === "ficticio")?.to || "";
    },
  };
  function browser(initial = "") {
    let cookie = initial;
    const api = async (action, fields = {}, extra = {}) => {
      const req = new Request(origin + "/api/lume", {
        method: action ? "POST" : "GET",
        headers: { "x-lume": "1", "content-type": "application/json", origin, cookie, ...extra },
        ...(action ? { body: JSON.stringify({ action, ...fields }) } : {}),
      });
      const res = await handle(req, { db, mail, origin, ...social });
      const header = res.headers.get("set-cookie");
      if (header) {
        assert.match(header, /Secure; HttpOnly; SameSite=Strict/);
        const saved=new Map(cookie.split("; ").filter(Boolean).map(v=>[v.split("=")[0],v]));
        for(const h of res.headers.getSetCookie()){const v=h.split(";")[0];saved.set(v.split("=")[0],v);}
        cookie=[...saved.values()].join("; ");
      }
      return { status: res.status, ...(await res.json()) };
    };
    api.cookie = () => cookie;
    return api;
  }
  const api = browser();
  const signup = async (user = email, target = api) => {
    const r = await target("register", { email: user, password });
    assert.equal(r.state, "pending");
    const v = await target("activate", { code: mails.at(-1).value });
    assert.equal(v.activated, true);
    return v.backup;
  };
  const login = async (user = email, target = api) => {
    const r = await target("login", { email: user, password });
    assert.equal(r.state, "open");
    return r;
  };
  const lock = async () => {
    const bad = () => api("login", { email, password: "senha errada" });
    const attempts = await Promise.all([bad(), bad(), bad()]);
    assert.deepEqual(attempts.map((x) => x.status).sort(), [403, 403, 429]);
    return attempts.find((x) => x.status === 429);
  };
  return { api, db, mail, browser, mails, data, signup, login, lock };
}
test("Acesso público exige e-mail confirmado e bloqueia solicitações de outra origem", async () => {
  const { api, browser, mails } = harness();
  assert.equal((await api()).state, "new");
  assert.equal((await api("register", { email, password }, { origin: "https://outro.invalid" })).status, 403);
  assert.equal((await api("register", { email, password: "abc" })).status, 400);
  assert.equal((await api("register", { email, password })).state, "pending");
  const code = mails.at(-1).value;
  assert.equal((await api("login", { email, password })).status, 403);
  assert.equal((await browser()("activate", { code })).status, 401);
  assert.equal((await api("activate", { code })).activated, true);
  assert.equal((await api("activate", { code })).status, 401);
});
test("Um link do Supabase exige o navegador de origem e só fornece o código uma vez", async () => {
  const { api, browser } = harness(true);
  await api("register", { email, password });
  assert.equal((await browser()("exchange", { code: "ficticio" })).status, 401);
  assert.equal((await api("exchange", { code: "inválido" })).status, 403);
  const r = await api("exchange", { code: "ficticio" });
  assert.match(r.verification, /^\d{6}$/);
  assert.equal((await api("exchange", { code: "ficticio" })).status, 403);
  assert.equal((await api("activate", { code: r.verification })).activated, true);
});
test("Contas isoladas, revisão de gravação, cifragem e encerramento da sessão", async () => {
  const { api, browser, signup, login, data } = harness();
  await signup();
  const { revision } = await login();
  const entry = {
    name: "Conta fictícia",
    category: "Outros",
    cents: 210,
    paid: false,
    date: "2026-12-09",
    split: 1,
  };
  const save = { revision, change: { op: "save", entry } };
  assert.equal((await api("change", save)).revision, revision + 1);
  assert.equal((await api("change", save)).status, 409);
  const other = browser(),
    u = "segunda@example.invalid";
  await signup(u, other);
  assert.equal((await login(u, other)).ledger.entries.length, 0);
  assert.equal((await api()).ledger.entries.length, 1);
  const stored = JSON.stringify(Array.from(data.values()));
  for (const v of [email, password, entry.name]) assert.ok(!stored.includes(v));
  const copy = browser(api.cookie());
  await api("logout");
  assert.equal((await copy()).state, "new");
  assert.equal((await browser()("change", save)).status, 401);
});
test("Três senhas incorretas bloqueiam, o código e a nova senha liberam sem restaurar sessões", async () => {
  const { api, signup, login, browser, lock, mails } = harness();
  await signup();
  await login();
  const old = browser(api.cookie());
  const blocked = await lock();
  assert.equal(blocked.lockReason, "login");
  assert.equal((await api()).blocked, blocked.blocked);
  assert.equal((await old()).status, 429);
  assert.equal((await api("login", { email, password })).status, 429);
  assert.equal((await api("requestEmail")).sent, true);
  assert.equal(mails.at(-1).to, email);
  const fields = { method: "email", code: mails.at(-1).value, password: next };
  assert.equal((await api("reset", fields)).unlocked, true);
  assert.equal((await api("reset", fields)).status, 401);
  assert.equal((await old()).state, "new");
  assert.equal((await api("login", { email, password })).status, 403);
  assert.equal((await api("login", { email, password: next })).state, "open");
});
test("Dois envios simultâneos do código errado somam uma única extensão de 10 minutos", async () => {
  const { api, signup, lock, mails } = harness();
  await signup();
  const { blocked } = await lock();
  await api("requestEmail");
  const attempt = () => api("reset", { method: "email", password: next, code: wrong(mails.at(-1).value) });
  await Promise.all([attempt(), attempt()]);
  const r = await api();
  assert.equal(r.blocked, blocked + 600000);
  assert.equal(r.recoverable, false);
  assert.equal((await api("requestEmail")).status, 429);
});
test("Três erros no cadastro suspendem o código, e um login não confirmado não abre os dados", async () => {
  const { api, mails } = harness();
  await api("register", { email, password });
  for (const status of [403, 403, 429])
    assert.equal((await api("activate", { code: wrong(mails.at(-1).value) })).status, status);
  assert.equal((await api()).lockReason, "code");
});
test("E-mail, reserva e autenticador respeitam as finalidades dos códigos", async () => {
  const { api, signup, login } = harness();
  const backup = await signup();
  await login();
  const otp = URI.parse((await api("startAuthenticator", {password})).uri);
  assert.equal((await api("confirmAuthenticator", { code: otp.generate() })).totp, true);
  await api("logout");
  assert.equal((await api("reset", { email, code: backup, password: next, method: "backup" })).changed, true);
  assert.equal((await api("reset", { email, code: backup, password, method: "backup" })).status, 403);
});

test("Cadastro e recuperação indicam exatamente qual regra da senha falta", async () => {
  const { api, mails, signup } = harness();
  const weak = "semmaiuscula123!";
  const expected = "Falta uma letra maiúscula na senha.";
  const result = await api("register", { email, password: weak });
  assert.equal(result.error, expected);
  assert.equal(result.feedback, true);
  assert.equal(mails.length, 0);
  await signup();
  await api("requestEmail", { email });
  const code = mails.at(-1).value;
  assert.equal((await api("reset", { code, method: "email", password: weak })).error, expected);
  assert.equal((await api("reset", { code, method: "email", password: next })).changed, true);
});
test("Erros do serviço de envio não revelam detalhes internos nem confirmam sucesso", async (t) => {
  const { delivery } = await import("../lib/delivery.ts");
  for (const [status, code, hint] of [
    [403, "email_address_not_authorized", /quem compartilhou/],
    [422, "email_address_invalid", /Confira o e-mail/],
    [429, "over_email_send_rate_limit", /Espere um pouco/],
    [500, "unexpected_failure", /mais tarde/],
  ]) {
    const { api, mail } = harness(true);
    const provider = delivery(origin, "ficticio", origin, "", "");
    t.mock.method(globalThis, "fetch", async () =>
      Response.json({ code, message: "Supabase erro interno SMTP" }, { status }),
    );
    mail.send = provider.send;
    const result = await api("register", { email, password });
    assert.match(result.error, hint);
    assert.doesNotMatch(result.error, /Supabase|SMTP|equipe|por hora|bytes|interno/);
    assert.equal(result.feedback, true);
    assert.equal(result.sent, undefined);
    t.mock.restoreAll();
  }
});
test("Um reenvio que falha preserva o código anterior e o intervalo entre pedidos", async (t) => {
  const { api, mail, mails } = harness();
  const time = Date.now();
  t.mock.method(Date, "now", () => time);
  await api("register", { email, password });
  const code = mails.at(-1).value;
  Date.now.mock.mockImplementation(() => time + 61000);
  mail.send = async () => {
    throw new Error("SMTP");
  };
  assert.equal((await api("resendActivation")).status, 503);
  assert.equal((await api("resendActivation")).status, 429);
  assert.equal((await api("activate", { code })).activated, true);
});

test("2FA exige desafio vinculado ao navegador, rejeita reutilização e encerra outras sessões", async (t) => {
  const { api, signup, login, browser } = harness();
  const backup = await signup();
  await login();
  const other = browser();
  await login(email, other);
  const auth = URI.parse((await api("startAuthenticator", {password})).uri);
  assert.equal((await api("confirmAuthenticator", {code:auth.generate()})).mfaEnabled, true);
  assert.equal((await other()).state, "new");
  await api("logout");
  assert.equal((await api("login", {email,password})).state, "mfa");
  assert.equal((await api()).state, "mfa");
  assert.equal((await browser()("verifyMfa",{code:auth.generate()})).status, 401);
  assert.equal((await browser(api.cookie())("change",{change:{op:"addMonth",month:"2028-01"},revision:0})).status,401);
  assert.equal((await api("verifyMfa",{code:auth.generate()})).status,403);
  const nextTime = Date.now()+31000;
  t.mock.method(Date,"now",()=>nextTime);
  assert.equal((await api("verifyMfa",{code:auth.generate({timestamp:nextTime})})).state,"open");
  assert.equal((await browser(api.cookie())("verifyMfa",{code:auth.generate({timestamp:nextTime})})).status,401);
  await api("logout");
  assert.equal((await api("login",{email,password})).state,"mfa");
  const recovery = await api("verifyMfa",{code:backup,method:"backup"});
  assert.equal(recovery.state,"open");
  assert.match(recovery.backup,/^\d{6}$/);
  await api("logout");
  assert.equal((await api("login",{email,password})).state,"mfa");
  assert.equal((await api("verifyMfa",{code:backup,method:"backup"})).status,403);
});

test("Sessões expõem identificador público, não token, e revogação vale no servidor", async () => {
  const { api, signup, login, browser } = harness();
  await signup(); await login();
  const other = browser(); await login(email, other);
  const overview = await api("securityOverview");
  assert.equal(overview.sessions.length,2);
  assert.equal(overview.sessions.filter(s=>s.current).length,1);
  assert.ok(overview.sessions.every(s=>s.id && !s.token));
  assert.equal(overview.accessHistory.filter(e=>e.event==="login").length,2);
  assert.equal((await api("revokeSession",{id:overview.sessions.find(s=>s.current).id})).status,400);
  assert.equal((await api("revokeOthers")).sessions.length,1);
  assert.equal((await other()).state,"new");
  assert.equal((await api()).state,"open");
});

test("Backup e restauração só funcionam na conta autenticada; auditoria registra apenas alterações persistidas", async () => {
  const { api, browser, signup, login } = harness();
  const { backupArchive } = await import("../lib/ledger.ts");
  await signup(); const opened = await login();
  const invalid = await browser()("backupData"); assert.equal(invalid.status,401);
  const first = await api("change",{revision:opened.revision,change:{op:"save",entry:{date:"2026-12-10",name:"Conta fictícia",cents:10000,split:1,category:"Outros",paid:false}}});
  assert.equal(first.financialHistory[0].added,1);
  const r = await api("backupData"); assert.equal(r.ledger.entries.length,1);
  const archive=backupArchive(r.ledger);
  const second = await api("change",{revision:r.revision,change:{op:"delete",id:r.ledger.entries[0].id}});
  assert.equal(second.financialHistory[0].removed,1);
  const params={archive,revision:second.revision,password,confirmation:"RESTAURAR"};
  assert.equal((await api("restoreBackup",{...params,revision:r.revision})).status,409);
  assert.equal((await api("restoreBackup",{...params,archive:{...archive,version:99}})).status,400);
  const result=await api("restoreBackup",params);assert.equal(result.ledger.entries.length,1);assert.equal(result.financialHistory[0].action,"restore");
  assert.equal((await api("securityOverview")).financialHistory.length,3);
});

test("Exclusão exige confirmação e senha atuais, remove somente a própria conta e revoga todos os aparelhos",async()=>{
  const {api,browser,signup,login,data,mails}=harness();
  await signup();await login();
  const second=browser(),other=browser();
  await login(email,second);
  await signup("outra@example.invalid",other);await login("outra@example.invalid",other);
  assert.equal(data.size,2);
  assert.equal((await browser()("deleteAccount",{password,confirmation:"EXCLUIR"})).status,401);
  assert.equal((await api("deleteAccount",{password,confirmation:"SIM"})).status,400);
  assert.equal((await api("deleteAccount",{password,confirmation:"EXCLUIR"})).status,403);
  assert.equal((await api("requestDeletion",{password:"incorreta"})).status,403);
  const sent=await api("requestDeletion",{password});
  assert.equal(sent.sent,true);assert.equal(sent.verification,undefined);assert.equal(mails.at(-1).kind,"delete");
  const emailCode=mails.at(-1).value;
  assert.equal((await second("deleteAccount",{password,confirmation:"EXCLUIR",emailCode})).status,403);
  assert.equal((await api("deleteAccount",{password,confirmation:"EXCLUIR",emailCode:wrong(emailCode)})).status,403);
  assert.equal(data.size,2);
  const deleted=await api("deleteAccount",{password,confirmation:"EXCLUIR",emailCode});
  assert.equal(deleted.deleted,true);assert.equal(data.size,1);
  assert.notEqual((await second()).state,"open");
  assert.equal((await other()).state,"open");
});

test("O servidor salva novas finanças com auditoria, bloqueia outras contas e restaura backup completo",async()=>{
  const {api,browser,signup,login}=harness();await signup();let result=await login();
  const {backupArchive}=await import("../lib/ledger.ts");
  const ops=[
    {op:"saveCategory",category:{name:"Pets",color:"#123456",icon:"tag"}},
    {op:"saveIncome",income:{name:"Receita fictícia",date:"2027-01-31",cents:50000,received:true},repeat:2},
    {op:"installments",entry:{name:"Compra fictícia",date:"2027-01-31",cents:10001,category:"Pets",paid:false,split:1},n:2},
    {op:"setBudget",month:"2027-01",category:"Pets",cents:40000},
    {op:"saveGoal",goal:{name:"Reserva",target:100000,saved:10000}}
  ];
  assert.equal((await browser()("change",{change:ops[0],revision:result.revision})).status,401);
  for(const op of ops){result=await api("change",{change:op,revision:result.revision});assert.equal(result.status,200);assert.equal(result.financialHistory[0].action,op.op);}
  const data=await api("backupData"), archive=backupArchive(data.ledger);assert.equal(archive.ledger.incomes.length,2);assert.equal(archive.ledger.entries.length,2);assert.equal(archive.version,2);
  const r=await api("restoreBackup",{archive,password,confirmation:"RESTAURAR",revision:data.revision});assert.equal(r.status,200);assert.deepEqual(r.ledger,data.ledger);
});

test("Exclusão por link não apaga dados, exige sessão de origem e pode ser cancelada",async()=>{
  const {api,browser,mails,data}=harness(true);
  await api("register",{email,password});
  const activate=await api("exchange",{code:"ficticio"});
  await api("activate",{code:activate.verification});await api("login",{email,password});
  const requested=await api("requestDeletion",{password});
  assert.equal(requested.sent,true);assert.equal((await api()).deletionExpires,requested.deletionExpires);
  assert.equal((await browser()("exchange",{code:"ficticio"})).status,401);
  const r=await api("exchange",{code:"ficticio"});
  assert.equal(r.purpose,"delete");assert.match(r.verification,/^\d{6}$/);assert.equal(data.size,1);
  assert.equal((await api("exchange",{code:"ficticio"})).status,403);
  assert.equal((await api("cancelDeletion")).deletionExpires,0);
  assert.equal((await api("deleteAccount",{password,confirmation:"EXCLUIR",emailCode:r.verification})).status,403);
  assert.equal(data.size,1);
});
test("Três códigos incorretos de exclusão bloqueiam a conta e preservam os dados",async()=>{
  const {api,mails,data,signup,login}=harness();
  await signup();await login();await api("requestDeletion",{password});
  const emailCode=wrong(mails.at(-1).value);
  const params={password,confirmation:"EXCLUIR",emailCode};
  assert.equal((await api("deleteAccount",params)).status,403);
  assert.equal((await api("deleteAccount",params)).status,403);
  const blocked=await api("deleteAccount",params);assert.equal(blocked.status,429);assert.equal(blocked.state,"blocked");assert.equal(data.size,1);
});

test("Sessão inativa expira no servidor mesmo quando o navegador consulta o painel",async t=>{
 const {api,signup,login}=harness();await signup();await login();
 const now=Date.now();t.mock.method(Date,"now",()=>now+14*60000);
 assert.equal((await api()).state,"open"); // consultas automáticas não prolongam a sessão
 t.mock.method(Date,"now",()=>now+16*60000);
 assert.equal((await api()).state,"new");
});

test("vínculo OAuth preserva o livro principal, exige senha e sessão, e não mistura contas existentes",async t=>{
 const social={google:{url:"https://link-test.example.invalid",key:"test-only"},github:{id:"fake",secret:"fake"}};
 const {api,browser,signup,login,data}=harness(false,social);
 const principal="principal@example.invalid",alternate="alternativo@example.invalid";
 let socialAddress=alternate,subject=123;
 t.mock.method(globalThis,"fetch",async url=>{
  url=String(url);
  if(url.endsWith("/auth/v1/settings"))return Response.json({external:{github:true}});
  if(url==="https://github.com/login/oauth/access_token")return Response.json({access_token:"fake",token_type:"bearer"});
  if(url==="https://api.github.com/user/emails")return Response.json([{email:socialAddress,verified:true,primary:true}]);
  if(url==="https://api.github.com/user")return Response.json({id:subject});
  throw Error("unexpected fetch");
 });
 await signup(principal);const initial=await login(principal);assert.ok(initial.providers.includes("github"));
 await api("change",{revision:initial.revision,change:{op:"save",entry:{name:"Conta teste",category:"Outros",cents:400,paid:false,date:"2026-12-09",split:1}}});
 const complete=(b,start)=>b("oauthComplete",{code:"fictitiouscode123456",state:new URL(start.oauthURL).searchParams.get("state")});
 const duplicate=browser();const initialSocial=await duplicate("oauthStart",{agreed:true,provider:"github"});
 assert.equal((await complete(duplicate,initialSocial)).ledger.entries.length,0);
 assert.equal((await browser()("linkStart",{provider:"github",password})).status,401);
 assert.equal((await api("linkStart",{provider:"github",password:"wrong"})).status,403);
 const start=await api("linkStart",{provider:"github",password});
 assert.ok(start.oauthURL);
 assert.equal((await complete(browser(),start)).status,403);
 assert.equal((await complete(api,start)).linked,true);
 assert.deepEqual((await api()).linkedProviders,["github"]);
 assert.equal((await api()).ledger.entries.length,1);
 assert.equal(data.size,2);
 const other=browser(),access=await other("oauthStart",{agreed:true,provider:"github"});
 const linked=await complete(other,access);
 assert.equal(linked.ledger.entries[0].name,"Conta teste");
 assert.equal((await duplicate()).ledger.entries.length,0);
 // Mesmo vínculo não aceita e-mail alterado no provedor sem confirmação.
 socialAddress="changed@example.invalid";
 assert.equal((await complete(other,await other("oauthStart",{agreed:true,provider:"github"}))).status,403);
 // Outra identidade com conta própria não pode ser vinculada/movida.
 subject=456;socialAddress="another@example.invalid";
 const separate=browser();await signup(socialAddress,separate);await login(socialAddress,separate);
 const second=await api("linkStart",{provider:"github",password});
 assert.equal((await complete(api,second)).status,409);
 assert.equal((await api()).ledger.entries.length,1);
});

test("Google e Discord confirmados com e-mail idêntico abrem o perfil existente",async t=>{
 const address="teste@gmail.com",google={url:"https://same-mail.example.invalid",key:"fake"};
 const {api,browser,signup,login}=harness(false,{google});
 let provider="google";
 t.mock.method(globalThis,"fetch",async url=>{
  url=String(url);
  if(url.endsWith("/auth/v1/settings"))return Response.json({external:{discord:true}});
  if(url.includes("/auth/v1/token"))return Response.json({provider_token:"fake",user:{email:address,email_confirmed_at:"2026",identities:[{id:"123",provider,identity_data:{email:address,email_verified:true}}]}});
  if(url==="https://discord.com/api/v10/users/@me")return Response.json({id:"123",email:address,verified:true});
  throw Error("unexpected fetch");
 });
 await signup(address);const initial=await login(address);
 await api("change",{revision:initial.revision,change:{op:"save",entry:{name:"Conta principal",category:"Outros",cents:400,paid:false,date:"2026-12-09",split:1}}});
 for(provider of ["google","discord"]){
  const visitor=browser();assert.ok((await visitor("oauthStart",{provider,agreed:true})).oauthURL);
  const result=await visitor("oauthComplete",{code:"fictitiouscode123456"});
  assert.equal(result.ledger.entries[0].name,"Conta principal");
 }
 assert.deepEqual((await api()).linkedProviders,["google","discord"]);
});

test("Desativar 2FA exige sessão, senha e código novo, encerra outras sessões e registra a alteração",async t=>{
 const {api,signup,login,browser}=harness();
 await signup();await login();
 const totp=URI.parse((await api("startAuthenticator",{password})).uri);
 const now=Date.now();
 assert.equal((await api("confirmAuthenticator",{code:totp.generate({timestamp:now})})).mfaEnabled,true);
 assert.equal((await browser()("disableMfa",{password,code:totp.generate()})).status,401);
 assert.equal((await api("disableMfa",{password,code:totp.generate({timestamp:now})})).status,403);
 const nextTime=now+31000;t.mock.method(Date,"now",()=>nextTime);
 const other=browser();assert.equal((await other("login",{email,password})).state,"mfa");
 const otherCode=totp.generate({timestamp:nextTime});
 assert.equal((await other("verifyMfa",{code:otherCode})).state,"open");
 const finalTime=nextTime+31000;t.mock.method(Date,"now",()=>finalTime);
 const valid=totp.generate({timestamp:finalTime});
 assert.equal((await api("disableMfa",{password:"errada",code:valid})).status,403);
 const result=await api("disableMfa",{password,code:valid});
 assert.equal(result.mfaEnabled,false);assert.equal(result.totp,false);
 assert.equal(result.sessions.length,1);assert.equal(result.accessHistory[0].event,"mfaDisabled");
 assert.equal((await other()).state,"new");
 assert.equal((await api()).mfaEnabled,false);
 await api("logout");await login();
});

test("Desvincular exige senha, remove o acesso, preserva dados e exige vínculo explícito para voltar",async t=>{
 const google={url:"https://unlink-test.example.invalid",key:"fake"},address="unlink@gmail.com";
 const {api,browser,signup,login}=harness(false,{google});
 t.mock.method(globalThis,"fetch",async url=>{
  url=String(url);
  if(url.endsWith("/auth/v1/settings"))return Response.json({external:{google:true}});
  if(url.includes("/auth/v1/token"))return Response.json({provider_token:"fake",user:{email:address,email_confirmed_at:"2026",identities:[{id:"123",provider:"google",identity_data:{email:address,email_verified:true}}]}});
  throw Error("unexpected fetch");
 });
 await signup(address);const initial=await login(address);
 await api("change",{revision:initial.revision,change:{op:"save",entry:{name:"Conta teste",category:"Outros",cents:400,paid:false,date:"2026-12-09",split:1}}});
 const social=browser();
 await social("oauthStart",{provider:"google",agreed:true});
 assert.equal((await social("oauthComplete",{code:"fictitiouscode123456"})).ledger.entries.length,1);
 assert.deepEqual((await api()).linkedProviders,["google"]);
 assert.equal((await browser()("unlinkSocial",{provider:"google",password})).status,401);
 assert.equal((await api("unlinkSocial",{provider:"google",password:"errada"})).status,403);
 const r=await api("unlinkSocial",{provider:"google",password});
 assert.deepEqual(r.linkedProviders,[]);assert.equal(r.sessions.length,1);
 assert.equal(r.accessHistory[0].event,"socialUnlinked");assert.equal((await social()).state,"new");
 await social("oauthStart",{provider:"google",agreed:true});
 assert.equal((await social("oauthComplete",{code:"fictitiouscode123456"})).status,403);
 assert.equal((await api()).ledger.entries.length,1);
 assert.ok((await api("linkStart",{provider:"google",password})).oauthURL);
 assert.equal((await api("oauthComplete",{code:"fictitiouscode123456"})).linked,true);
 await social("oauthStart",{provider:"google",agreed:true});
 assert.equal((await social("oauthComplete",{code:"fictitiouscode123456"})).ledger.entries.length,1);
});

test("Facebook nunca associa automaticamente por e-mail, exige vínculo consciente na conta principal",async t=>{
 const google={url:"https://facebook-qa.example.invalid",key:"test"},address="facebook@example.invalid";
 const {api,browser,signup,login}=harness(false,{google});
 t.mock.method(globalThis,"fetch",async url=>{
  url=String(url);
  if(url.endsWith("/auth/v1/settings"))return Response.json({external:{facebook:true}});
  if(url.includes("/auth/v1/token"))return Response.json({provider_token:"test",user:{email:address,email_confirmed_at:"2026",identities:[{id:"123",provider:"facebook",identity_data:{email:address}}]}});
  if(url==="https://graph.facebook.com/me?fields=id,email")return Response.json({id:"123",email:address});
  throw Error("unexpected");
 });
 const social=browser();
 const access=async()=>{await social("oauthStart",{provider:"facebook",agreed:true});return social("oauthComplete",{code:"fictitiouscode123456"});};
 assert.equal((await access()).status,403);
 await signup(address);await login(address);assert.equal((await access()).status,403);
 assert.ok((await api("linkStart",{provider:"facebook",password})).oauthURL);
 assert.equal((await api("oauthComplete",{code:"fictitiouscode123456"})).linked,true);
 assert.equal((await access()).state,"open");
 assert.equal((await api("unlinkSocial",{provider:"facebook",password})).status,200);
 assert.equal((await access()).status,403);
});
