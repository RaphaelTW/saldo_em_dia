import { emailAddress, maskEmail, sendMail, senderFrom, type Sender } from "./mail";
import { compare, hash } from "bcryptjs";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { Buffer } from "node:buffer";
import { TOTP, Secret } from "otpauth";
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { z } from "zod";
import { applyOp, withCurrentMonth, empty, strong, InputError, type Ledger, type Op } from "./ledger";

const MIN = 60000,
  DURATION = 10 * MIN,
  AGE = 8 * 60 * MIN,
  COST = 11;
const cookieName = "__Host-lume";
const channel = z.object({
  endpoint: z
    .string()
    .url()
    .max(3000)
    .refine((s) => {
      try {
        const u = new URL(s);
        return (
          u.protocol === "https:" &&
          !u.username &&
          !u.password &&
          !u.port &&
          /^(?:fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)$/.test(
            u.hostname,
          )
        );
      } catch {
        return false;
      }
    }),
  expirationTime: z.number().nullable().default(null),
  keys: z.object({
    p256dh: z.string().regex(/^[a-zA-Z0-9_-]{87}$/),
    auth: z.string().regex(/^[a-zA-Z0-9_-]{22}$/),
  }),
});
type Account = {
  owner: string;
  password: string;
  email: string | null;
  email_verified_at: number | null;
  email_challenge: string | null;
  email_expires: number;
  email_sent: number;
  backup: string;
  generation: number;
  blocked: number;
  failures: number;
  code_failures: number;
  lock_reason: "login" | "code" | "extended" | null;
  challenge: string | null;
  channel: string | null;
  expires: number;
  sent: number;
  revision: number;
  ledger: string;
  authenticator: string | null;
  last_step: number;
  pending: string | null;
  pending_until: number;
};
function json(out: object, status = 200, cookie?: string) {
  const headers = new Headers({
    "cache-control": "private, no-store, max-age=0",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    vary: "Cookie",
  });
  if (cookie !== undefined)
    headers.append(
      "set-cookie",
      cookieName +
        "=" +
        cookie +
        "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
        (cookie ? AGE / 1000 : 0),
    );
  return Response.json(out, { status, headers });
}
const problem = (error: string, status = 400) => json({ error }, status);
function blocked(row: Account, address: string) {
  const recoverable = row.lock_reason === "login" && !!row.email_verified_at && !!address;
  const now = Date.now();
  const response = json(
    {
      state: "blocked",
      blocked: row.blocked,
      serverTime: now,
      lockReason: row.lock_reason,
      recoverable,
      ...(recoverable
        ? {
            emailVerified: true,
            maskedEmail: maskEmail(address),
            codeAvailable: !!row.email_challenge && row.email_expires > now,
            resendAt: row.email_sent + MIN,
          }
        : {}),
      error:
        row.lock_reason === "extended"
          ? "Código incorreto. Foram acrescentados 10 minutos ao bloqueio."
          : "Acesso bloqueado por 10 minutos.",
    },
    429,
    "",
  );
  response.headers.set("Retry-After", String(Math.max(1, Math.ceil((row.blocked - now) / 1000))));
  return response;
}
const timeout = () => json({ state: "locked", error: "A sessão terminou. Entre novamente." }, 401, "");
const conflict = () =>
  problem("Houve uma alteração em outra tela. Atualize a página e tente novamente.", 409);
const six = () => {
  let v: number;
  do {
    v = randomBytes(4).readUInt32BE();
  } while (v >= 4294000000);
  return (v % 1000000).toString().padStart(6, "0");
};
const tokenHash = (s: string) => createHash("sha256").update(s).digest("hex");
const otp = (secret: string) =>
  new TOTP({
    issuer: "Saldo em Dia",
    label: "Finanças pessoais",
    period: 30,
    digits: 6,
    secret: Secret.fromBase32(secret),
  });
function secureStore(material: string, owner: string) {
  const master = Buffer.from(material, "base64");
  if (master.length !== 32) throw new Error("Missing storage binding");
  const key = (context: string) =>
    createHmac("sha256", master)
      .update(context + "|" + owner)
      .digest();
  const encKey = key("vault:v1");
  function seal(purpose: string, value: unknown) {
    const iv = randomBytes(12),
      c = createCipheriv("aes-256-gcm", encKey, iv);
    c.setAAD(Buffer.from(purpose));
    const buf = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), buf]).toString("base64");
  }
  function open<T>(purpose: string, value: string): T {
    const b = Buffer.from(value, "base64"),
      d = createDecipheriv("aes-256-gcm", encKey, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    d.setAAD(Buffer.from(purpose));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
  }
  function pin(purpose: string, value: string) {
    return createHmac("sha256", key("pin:" + purpose))
      .update(value)
      .digest("hex");
  }
  function check(expected: string | null, kind: string, value: string) {
    return !!expected && timingSafeEqual(Buffer.from(expected), Buffer.from(pin(kind, value)));
  }
  return { seal, open, pin, check };
}

export async function handle(
  req: Request,
  owner: string | null,
  env: Cloudflare.Env,
  identityEmail?: string,
) {
  try {
    if (!owner) return json({ state: "anonymous" }, 401);
    const post = req.method === "POST";
    if (!post && req.method !== "GET") return problem("Método inválido.", 405);
    if (
      post &&
      (req.headers.get("origin") !== new URL(req.url).origin ||
        !/^application\/json(?:;|$)/i.test(req.headers.get("content-type") || "") ||
        req.headers.get("x-lume") !== "1")
    )
      return problem("Origem inválida.", 403);
    if (Number(req.headers.get("content-length")) > 8192) return problem("Pedido muito grande.", 413);
    let data: Record<string, unknown> = {};
    if (post) {
      const s = await req.text();
      if (s.length > 8192) return problem("Pedido muito grande.", 413);
      try {
        data = JSON.parse(s);
      } catch {
        return problem("Pedido inválido.");
      }
      if (!data || typeof data.action !== "string") return problem("Ação inválida.");
    }
    const db = env.DB,
      now = Date.now(),
      { seal, open, pin, check } = secureStore(env.LUME_DATA_KEY, owner);
    const q = (sql: string, ...args: (string | number | null)[]) => db.prepare(sql).bind(...args);
    const cookie =
      req.headers
        .get("cookie")
        ?.split(/;\s*/)
        .find((v) => v.startsWith(cookieName + "="))
        ?.slice(cookieName.length + 1) || "";
    const tk = tokenHash(cookie),
      action = data.action,
      pass = typeof data.password === "string" ? data.password : "";
    const code = typeof data.code === "string" ? data.code : "";
    const invalid = () =>
      problem("Use pelo menos 12 caracteres, maiúscula, minúscula, número e símbolo. Máximo de 72 bytes.");
    const get = () => q("SELECT * FROM accounts WHERE owner=?", owner).first<Account>();
    const acc = await get();
    const address = acc?.email ? open<string>("email", acc.email) : "";
    // O bloqueio de senha abre somente o envio e a validação por e-mail.
    // O envio não muda o prazo nem cria uma sessão.
    const duringLock = !!acc && acc.blocked > now;
    if (
      duringLock &&
      !(
        acc.lock_reason === "login" &&
        acc.email_verified_at &&
        address &&
        (action === "requestEmail" || (action === "reset" && data.method === "email"))
      )
    )
      return blocked(acc, address);

    // O e-mail do gateway só identifica o administrador do remetente.
    // A conta financeira continua vinculada exclusivamente ao ID do visitante.
    const siteEmail = emailAddress(identityEmail);
    const direct = senderFrom(env.MAIL_FROM, env.BREVO_API_KEY);
    const admin = !direct && !!siteEmail && siteEmail === emailAddress(env.MAIL_ADMIN_EMAIL);
    const mailVault = () => secureStore(env.LUME_DATA_KEY, "mail:settings:v1");
    const getSender = async () => {
      if (direct) return direct;
      if (!env.MAIL_ADMIN_EMAIL) return null;
      const row = await db
        .prepare("SELECT encrypted FROM mail_settings WHERE id=1")
        .first<{ encrypted: string }>();
      return row ? mailVault().open<Sender>("sender", row.encrypted) : null;
    };
    const mailStatus = async () => ({
      mailReady:
        !!direct ||
        (!!env.MAIL_ADMIN_EMAIL && !!(await db.prepare("SELECT id FROM mail_settings WHERE id=1").first())),
      mailAdmin: admin,
    });
    const submittedEmail = emailAddress(data.email);
    const invalidEmail = () => problem("Informe um endereço de e-mail válido.");
    const unavailable = () =>
      problem("O envio de e-mails ainda não foi configurado. Fale com o responsável pelo site.", 503);
    const deliveryError =
      "Não foi possível enviar o e-mail. Confira o endereço e tente reenviar em um minuto.";
    const session =
      acc && cookie
        ? await q(
            "SELECT expires FROM sessions WHERE owner=? AND token=? AND generation=? AND expires>?",
            owner,
            tk,
            acc.generation,
            now,
          ).first<{ expires: number }>()
        : null;
    if (action === "setupMail") {
      if (!admin || (acc && !session && (!acc.email || acc.email_verified_at)))
        return problem("Apenas o proprietário pode configurar o envio.", 403);
      const sender = senderFrom(data.from, data.key);
      if (!sender) return problem("Informe o remetente e uma chave de API da Brevo válida.");
      try {
        await sendMail(sender, siteEmail, "setup");
      } catch {
        return problem(
          "A Brevo não confirmou o envio de teste. Confira a chave de API, o remetente e a permissão de envio.",
          503,
        );
      }
      await q(
        "INSERT INTO mail_settings(id,encrypted) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET encrypted=excluded.encrypted",
        mailVault().seal("sender", sender),
      ).run();
      return json({ mailAdmin: true, mailReady: true });
    }

    const emailPin = (kind: "activate" | "recover" | "link", to: string, value: string) =>
      pin("mail:" + kind, to + "|" + value);
    const deliver = async (
      sender: Sender,
      to: string,
      kind: "activate" | "recover",
      value: string,
      expected: string,
    ) => {
      try {
        await sendMail(sender, to, kind, value);
        return true;
      } catch {
        await q(
          "UPDATE accounts SET email_challenge=NULL,email_expires=0 WHERE owner=? AND email_challenge=?",
          owner,
          expected,
        ).run();
        return false;
      }
    };
    const pendingState = (email: string, sent: number, available: boolean) => ({
      codeAvailable: available,
      state: "pending",
      maskedEmail: maskEmail(email),
      resendAt: sent + MIN,
      mailAdmin: admin,
      mailReady: true,
    });
    if (!acc) {
      if (!post) return json({ state: "new", ...(await mailStatus()) });
      if (action === "login") return problem("Confira o e-mail e a senha ou crie sua conta.", 403);
      if (action !== "register") return problem("Crie seu acesso primeiro.", 403);
      if (!submittedEmail) return invalidEmail();
      if (!strong(pass)) return invalid();
      const sender = await getSender();
      if (!sender) return unavailable();
      const value = six(),
        challenge = emailPin("activate", submittedEmail, value);
      // Sem sessão, sem código de reserva e sem acesso até a confirmação.
      const result = await q(
        `INSERT OR IGNORE INTO accounts(owner,password,backup,ledger,created,email,email_challenge,email_expires,email_sent)
         VALUES(?,?,'',?,?,?,?,?,?)`,
        owner,
        await hash(pass, COST),
        seal("entries", empty()),
        now,
        seal("email", submittedEmail),
        challenge,
        now + DURATION,
        now,
      ).run();
      if (result.meta.changes !== 1) return conflict();
      const ok = await deliver(sender, submittedEmail, "activate", value, challenge);
      return json(
        { ...pendingState(submittedEmail, now, ok), ...(!ok ? { error: deliveryError } : {}) },
        ok ? 200 : 503,
      );
    }
    const a = acc,
      gen = a.generation;
    const active = !!a.email_verified_at;
    const methods = {
      push: !!a.channel,
      totp: !!a.authenticator,
      maskedEmail: active ? maskEmail(address) : undefined,
      emailVerified: active,
      codeAvailable: !!a.email_challenge && a.email_expires > now,
      resendAt: a.email_sent + MIN,
    };
    const readLedger = (row: Account) =>
      withCurrentMonth(
        open<Ledger>("entries", row.ledger),
        new Date(now).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7),
      );
    const privateData = async (row: Account, ends: number) => ({
      state: "open",
      revision: row.revision,
      ledger: readLedger(row),
      ends,
      ...methods,
      ...(await mailStatus()),
      publicKey: env.LUME_VAPID_PUBLIC,
    });
    async function updatedLock() {
      const current = await get();
      return current && current.blocked > Date.now() ? blocked(current, address) : conflict();
    }
    async function fail() {
      const passwordAttempt = action === "login" || action === "linkEmail";
      const field = passwordAttempt ? "failures" : "code_failures";
      const other = passwordAttempt ? "code_failures" : "failures";
      // Os nomes de coluna são constantes internas. Uma única atualização
      // contabiliza a tentativa mesmo em solicitações simultâneas.
      const result = await q(
        `UPDATE accounts SET
        ${field}=CASE WHEN ${field}>=2 THEN 0 ELSE ${field}+1 END,
        ${other}=CASE WHEN ${field}>=2 THEN 0 ELSE ${other} END,
        blocked=CASE WHEN ${field}>=2 THEN ? ELSE 0 END,
        lock_reason=CASE WHEN ${field}>=2 THEN ? ELSE NULL END,
        generation=generation+CASE WHEN ${field}>=2 THEN 1 ELSE 0 END,
        challenge=CASE WHEN ${field}>=2 THEN NULL ELSE challenge END,
        email_challenge=CASE WHEN ${field}>=2 THEN NULL ELSE email_challenge END
        WHERE owner=? AND generation=? AND blocked<=? RETURNING ${field} AS count,blocked`,
        Date.now() + DURATION,
        passwordAttempt ? "login" : "code",
        owner,
        gen,
        now,
      ).first<{ count: number; blocked: number }>();
      if (!result || result.blocked) return updatedLock();
      const n = 3 - result.count;
      return json(
        {
          error:
            (passwordAttempt ? "E-mail ou senha incorretos. " : "Código inválido ou expirado. ") +
            (n === 1 ? "Resta 1 tentativa." : "Restam " + n + " tentativas."),
          attempts: n,
        },
        403,
      );
    }
    async function wrongUnlockCode() {
      // Só um desafio ativo pode estender o bloqueio. O mesmo erro enviado
      // duas vezes não soma dois períodos e um código expirado não penaliza.
      if (!a.email_challenge || a.email_expires <= Date.now())
        return problem("Solicite um novo código. O anterior não está mais válido.", 403);
      await q(
        `UPDATE accounts SET blocked=blocked+?, lock_reason='extended', generation=generation+1,
         failures=0, code_failures=0, email_challenge=NULL, email_expires=0, challenge=NULL
         WHERE owner=? AND generation=? AND blocked=? AND blocked>? AND lock_reason='login'
         AND email_challenge=? AND email_expires>?`,
        DURATION,
        owner,
        gen,
        a.blocked,
        Date.now(),
        a.email_challenge,
        Date.now(),
      ).run();
      return updatedLock();
    }
    const validMailCode = (kind: "activate" | "recover" | "link", to: string) =>
      /^\d{6}$/.test(code) &&
      a.email_expires > now &&
      check(a.email_challenge, "mail:" + kind, to + "|" + code);

    // A reserva do envio ocorre antes da chamada externa. Um reenvio não
    // zera as tentativas e invalida o código anterior, inclusive entre abas.
    const issueEmail = async (kind: "activate" | "recover" | "link", to: string) => {
      const sender = await getSender();
      if (!sender) return unavailable();
      const value = six(),
        challenge = emailPin(kind, to, value);
      const res = await q(
        `UPDATE accounts SET email_challenge=?, email_expires=?, email_sent=?, email=?
         WHERE owner=? AND generation=? AND email IS ? AND email_verified_at IS ?
         AND blocked=? AND email_sent<=?
         AND (?=0 OR EXISTS (SELECT 1 FROM sessions WHERE token=? AND owner=? AND generation=? AND expires>?))`,
        challenge,
        now + DURATION,
        now,
        kind === "activate" ? seal("email", to) : a.email,
        owner,
        gen,
        a.email,
        a.email_verified_at,
        a.blocked,
        now - MIN,
        kind === "link" ? 1 : 0,
        tk,
        owner,
        gen,
        Date.now(),
      ).run();
      if (!res.meta.changes) return problem("Aguarde um minuto antes de reenviar ou atualize a página.", 429);
      const ok = await deliver(sender, to, kind === "recover" ? "recover" : "activate", value, challenge);
      const state =
        kind === "activate" ? pendingState(to, now, ok) : { resendAt: now + MIN, codeAvailable: ok };
      return json({ ...state, sent: ok, ...(!ok ? { error: deliveryError } : {}) }, ok ? 200 : 503);
    };

    if (a.email && !active) {
      if (!post)
        return json({
          ...pendingState(address, a.email_sent, methods.codeAvailable),
          ...(await mailStatus()),
        });
      if (action === "resendActivation") {
        if (data.email !== undefined && !submittedEmail) return invalidEmail();
        return issueEmail("activate", submittedEmail || address);
      }
      if (action !== "activate")
        return json(
          {
            ...pendingState(address, a.email_sent, methods.codeAvailable),
            error: "Confirme seu e-mail para ativar a conta.",
          },
          403,
        );
      if (!validMailCode("activate", address)) return await fail();
      const backup = six();
      const verified = await q(
        `UPDATE accounts SET email_verified_at=?, email_challenge=NULL, email_expires=0,
         email_sent=0, failures=0, code_failures=0, lock_reason=NULL, backup=?, generation=generation+1
         WHERE owner=? AND generation=? AND blocked<=? AND email=? AND email_verified_at IS NULL
         AND email_challenge=? AND email_expires>?`,
        now,
        pin("backup", backup),
        owner,
        gen,
        now,
        a.email,
        a.email_challenge,
        Date.now(),
      ).run();
      if (!verified.meta.changes) return conflict();
      return json(
        {
          state: "locked",
          ...methods,
          emailVerified: true,
          maskedEmail: maskEmail(address),
          resendAt: 0,
          activated: true,
          codeAvailable: false,
          backup,
        },
        200,
        "",
      );
    }
    if (action === "logout") {
      await q("DELETE FROM sessions WHERE owner=? AND token=?", owner, tk).run();
      return json({ state: "locked", ...methods }, 200, "");
    }
    if (action === "requestEmail") {
      if (!active) return problem("Primeiro confirme seu e-mail em Ajustes.", 403);
      // Nunca usar um endereço indicado no pedido de recuperação.
      return issueEmail("recover", address);
    }
    if (action === "requestCode") {
      if (!a.channel) return problem("Use o código de reserva ou o autenticador cadastrado.");
      const value = six(),
        challenge = pin("push", value);
      const sent = await q(
        `UPDATE accounts SET challenge=?,expires=?,sent=? WHERE owner=? AND generation=? AND sent<=? AND blocked<=? AND channel=?`,
        challenge,
        now + DURATION,
        now,
        owner,
        gen,
        now - MIN,
        now,
        a.channel,
      ).run();
      if (!sent.meta.changes) return problem("Aguarde um minuto antes de reenviar.", 429);
      try {
        const sub = channel.parse(open("push", a.channel));
        const payload = await buildPushPayload({ data: value, options: { ttl: 600, urgency: "high" } }, sub, {
          subject: new URL(req.url).origin,
          privateKey: env.LUME_VAPID_PRIVATE,
          publicKey: env.LUME_VAPID_PUBLIC,
        });
        const res = await fetch(sub.endpoint, {
          ...payload,
          redirect: "manual",
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) throw new Error();
        return json({ sent: true });
      } catch {
        await q(
          "UPDATE accounts SET challenge=NULL,expires=0 WHERE owner=? AND challenge=?",
          owner,
          challenge,
        ).run();
        return problem("Falha ao enviar a notificação. Use o código de reserva ou o autenticador.", 503);
      }
    }
    if (action === "reset") {
      if (!strong(pass)) return invalid();
      if (!/^\d{6}$/.test(code))
        return duringLock ? problem("Digite os seis dígitos do código.") : await fail();
      let valid = false,
        step = a.last_step;
      if (data.method === "email") valid = active && validMailCode("recover", address);
      if (data.method === "push") valid = a.expires > now && check(a.challenge, "push", code);
      if (data.method === "backup") valid = check(a.backup, "backup", code);
      if (data.method === "totp" && a.authenticator) {
        const delta = otp(open("otp", a.authenticator)).validate({ token: code, timestamp: now, window: 1 });
        if (delta !== null) {
          step = Math.floor(now / 30000) + delta;
          valid = step > a.last_step;
        }
      }
      if (!valid) return duringLock ? await wrongUnlockCode() : await fail();
      if (duringLock && (await compare(pass, a.password)))
        return problem("Escolha uma senha diferente da atual.");
      const newBackup = six();
      const updated = await q(
        `UPDATE accounts SET password=?,backup=?,generation=generation+1,failures=0,code_failures=0,blocked=0,lock_reason=NULL,challenge=NULL,expires=0,last_step=?,pending=NULL,pending_until=0,email_challenge=NULL,email_expires=0
       WHERE owner=? AND generation=? AND blocked=? AND challenge IS ? AND authenticator IS ? AND backup=? AND (expires>? OR ?=0)
       AND email_challenge IS ? AND (email_expires>? OR ?=0)`,
        await hash(pass, COST),
        pin("backup", newBackup),
        step,
        owner,
        gen,
        a.blocked,
        a.challenge,
        a.authenticator,
        a.backup,
        Date.now(),
        data.method === "push" ? 1 : 0,
        a.email_challenge,
        Date.now(),
        data.method === "email" ? 1 : 0,
      ).run();
      if (!updated.meta.changes) return conflict();
      await q("DELETE FROM sessions WHERE owner=? AND generation<=?", owner, gen).run();
      return json(
        { state: "locked", backup: newBackup, ...methods, codeAvailable: false, unlocked: duringLock },
        200,
        "",
      );
    }
    if (action === "login") {
      if (
        !pass ||
        Buffer.byteLength(pass) > 72 ||
        !(await compare(pass, a.password)) ||
        (active && submittedEmail !== address)
      )
        return await fail();
      const raw = randomBytes(32).toString("base64url"),
        ends = now + AGE;
      const results = await db.batch([
        q("DELETE FROM sessions WHERE owner=? AND (generation<>? OR expires<=?)", owner, gen, now),
        q(
          "UPDATE accounts SET failures=0,code_failures=0,blocked=0,lock_reason=NULL WHERE owner=? AND generation=? AND blocked<=?",
          owner,
          gen,
          now,
        ),
        q(
          "INSERT INTO sessions(token,owner,generation,expires) SELECT ?,owner,generation,? FROM accounts WHERE owner=? AND generation=? AND blocked<=?",
          tokenHash(raw),
          ends,
          owner,
          gen,
          now,
        ),
      ]);
      if (!results[2].meta.changes) return timeout();
      return json(await privateData(a, ends), 200, raw);
    }
    if (!session) return post ? timeout() : json({ state: "locked", ...methods });
    // A rota de login nunca precisa receber ou abrir os lançamentos.
    if (!post && new URL(req.url).searchParams.get("view") === "login")
      return json({ state: "locked", ...methods, canResume: true });
    if (!post) return json(await privateData(a, session.expires));
    const update = async (
      what: string,
      args: (string | number | null)[],
      where = "1",
      extra: (string | number | null)[] = [],
    ) => {
      const res = await q(
        `UPDATE accounts SET ${what} WHERE owner=? AND generation=? AND blocked<=? AND EXISTS (SELECT 1 FROM sessions WHERE token=? AND owner=? AND generation=? AND expires>?) AND ${where}`,
        ...args,
        owner,
        gen,
        now,
        tk,
        owner,
        gen,
        Date.now(),
        ...extra,
      ).run();
      return res.meta.changes === 1;
    };
    // Apenas contas criadas antes da confirmação por e-mail chegam aqui
    // sem endereço. Para vincular, exigimos sessão, senha atual e o código.
    if (action === "linkEmail" || action === "confirmLink") {
      if (a.email) return conflict();
      if (!submittedEmail) return invalidEmail();
      if (action === "linkEmail") {
        if (!pass || Buffer.byteLength(pass) > 72 || !(await compare(pass, a.password))) return await fail();
        return issueEmail("link", submittedEmail);
      }
      if (!validMailCode("link", submittedEmail)) return await fail();
      const linked = await update(
        "email=?,email_verified_at=?,email_challenge=NULL,email_expires=0,email_sent=0,failures=0,code_failures=0",
        [seal("email", submittedEmail), now],
        "email IS NULL AND email_challenge=? AND email_expires>?",
        [a.email_challenge, Date.now()],
      );
      if (!linked) return conflict();
      return json({
        emailVerified: true,
        maskedEmail: maskEmail(submittedEmail),
        resendAt: 0,
        codeAvailable: false,
      });
    }
    if (action === "change") {
      if (data.revision !== a.revision) return conflict();
      const ledger = applyOp(readLedger(a), data.change as Op);
      const ok = await update("ledger=?,revision=revision+1", [seal("entries", ledger)], "revision=?", [
        a.revision,
      ]);
      return ok ? json({ ledger, revision: a.revision + 1 }) : conflict();
    }
    if (action === "push") {
      const settings = channel.safeParse(data.subscription);
      if (data.subscription !== null && !settings.success)
        return problem("Este serviço de notificações não é compatível.");
      if (
        !(await update("channel=?,challenge=NULL,expires=0", [
          settings.success ? seal("push", settings.data) : null,
        ]))
      )
        return timeout();
      return json({ push: settings.success });
    }
    if (action === "startAuthenticator") {
      const secret = new Secret({ size: 20 }).base32;
      if (!(await update("pending=?,pending_until=?", [seal("pending", secret), now + DURATION])))
        return timeout();
      return json({ secret, uri: otp(secret).toString() });
    }
    if (action === "confirmAuthenticator") {
      if (!a.pending || a.pending_until <= now) return problem("A configuração expirou. Comece de novo.");
      const secret = open<string>("pending", a.pending),
        delta = otp(secret).validate({ token: code, window: 1, timestamp: now });
      if (delta === null) return await fail();
      if (
        !(await update(
          "authenticator=?,last_step=?,pending=NULL,pending_until=0,code_failures=0",
          [seal("otp", secret), Math.floor(now / 30000) + delta],
          "pending=?",
          [a.pending],
        ))
      )
        return conflict();
      return json({ totp: true });
    }
    if (action === "renewBackup") {
      const backup = six();
      if (!(await update("backup=?", [pin("backup", backup)]))) return timeout();
      return json({ backup });
    }
    return problem("Ação desconhecida.");
  } catch (e) {
    if (e instanceof InputError) return problem(e.message);
    return problem("Não foi possível concluir a solicitação. Tente novamente.", 503);
  }
}
