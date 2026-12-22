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
  backup: string;
  generation: number;
  blocked: number;
  failures: number;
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
const blocked = (until: number) =>
  json({ state: "blocked", blocked: until, error: "Acesso bloqueado por 10 minutos." }, 429, "");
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

export async function handle(req: Request, owner: string | null, env: Cloudflare.Env) {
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
    if (action === "logout") {
      await q("DELETE FROM sessions WHERE owner=? AND token=?", owner, tk).run();
      return json({ state: "locked" }, 200, "");
    }
    const get = () => q("SELECT * FROM accounts WHERE owner=?", owner).first<Account>();
    let acc = await get();
    let newBackup: string | undefined;
    if (action === "register") {
      if (acc) return conflict();
      if (!strong(pass)) return invalid();
      newBackup = six();
      const result = await q(
        "INSERT OR IGNORE INTO accounts(owner,password,backup,ledger,created) VALUES(?,?,?,?,?)",
        owner,
        await hash(pass, COST),
        pin("backup", newBackup),
        seal("entries", empty()),
        now,
      ).run();
      if (result.meta.changes !== 1) return conflict();
      acc = await get();
    }
    if (!acc)
      return json({ state: "new", ...(post ? { error: "Crie sua senha primeiro." } : {}) }, post ? 403 : 200);
    const a = acc,
      gen = a.generation;
    if (a.blocked > now) return blocked(a.blocked);
    const methods = { push: !!a.channel, totp: !!a.authenticator };
    const readLedger = (row: Account) =>
      withCurrentMonth(
        open<Ledger>("entries", row.ledger),
        new Date(now).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7),
      );
    const privateData = (row: Account, ends: number) => ({
      state: "open",
      revision: row.revision,
      ledger: readLedger(row),
      ends,
      push: !!row.channel,
      totp: !!row.authenticator,
      publicKey: env.LUME_VAPID_PUBLIC,
    });
    async function fail() {
      // A comparação e a contagem finais são atômicas mesmo entre abas.
      const result = await q(
        `UPDATE accounts SET failures=CASE WHEN failures>=2 THEN 0 ELSE failures+1 END,
        blocked=CASE WHEN failures>=2 THEN ? ELSE 0 END,
        generation=generation+CASE WHEN failures>=2 THEN 1 ELSE 0 END,
        challenge=CASE WHEN failures>=2 THEN NULL ELSE challenge END
        WHERE owner=? AND generation=? AND blocked<=? RETURNING failures,blocked`,
        now + DURATION,
        owner,
        gen,
        now,
      ).first<{ failures: number; blocked: number }>();
      if (result?.blocked) return blocked(result.blocked);
      if (!result) {
        const re = await get();
        return re && re.blocked > now ? blocked(re.blocked) : timeout();
      }
      const n = 3 - result.failures;
      return json(
        {
          error:
            (action === "login" ? "Senha incorreta. " : "Código inválido ou expirado. ") +
            (n === 1 ? "Resta 1 tentativa." : "Restam " + n + " tentativas."),
          attempts: n,
        },
        403,
      );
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
      if (!/^\d{6}$/.test(code)) return await fail();
      let valid = false,
        step = a.last_step;
      if (data.method === "push") valid = a.expires > now && check(a.challenge, "push", code);
      if (data.method === "backup") valid = check(a.backup, "backup", code);
      if (data.method === "totp" && a.authenticator) {
        const delta = otp(open("otp", a.authenticator)).validate({ token: code, timestamp: now, window: 1 });
        if (delta !== null) {
          step = Math.floor(now / 30000) + delta;
          valid = step > a.last_step;
        }
      }
      if (!valid) return await fail();
      newBackup = six();
      const updated = await q(
        `UPDATE accounts SET password=?,backup=?,generation=generation+1,failures=0,blocked=0,challenge=NULL,expires=0,last_step=?,pending=NULL,pending_until=0
       WHERE owner=? AND generation=? AND blocked<=? AND challenge IS ? AND authenticator IS ? AND backup=? AND (expires>? OR ?=0)`,
        await hash(pass, COST),
        pin("backup", newBackup),
        step,
        owner,
        gen,
        now,
        a.challenge,
        a.authenticator,
        a.backup,
        Date.now(),
        data.method === "push" ? 1 : 0,
      ).run();
      if (!updated.meta.changes) return conflict();
      await q("DELETE FROM sessions WHERE owner=? AND generation<=?", owner, gen).run();
      return json({ state: "locked", backup: newBackup, ...methods }, 200, "");
    }
    if (action === "login" || action === "register") {
      if (action === "login" && (!pass || Buffer.byteLength(pass) > 72 || !(await compare(pass, a.password))))
        return await fail();
      const raw = randomBytes(32).toString("base64url"),
        ends = now + AGE;
      const results = await db.batch([
        q("DELETE FROM sessions WHERE owner=? AND (generation<>? OR expires<=?)", owner, gen, now),
        q(
          "UPDATE accounts SET failures=0,blocked=0 WHERE owner=? AND generation=? AND blocked<=?",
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
      return json({ ...privateData(a, ends), backup: newBackup }, 200, raw);
    }
    const session = cookie
      ? await q(
          "SELECT expires FROM sessions WHERE owner=? AND token=? AND generation=? AND expires>?",
          owner,
          tk,
          gen,
          now,
        ).first<{ expires: number }>()
      : null;
    if (!session) return post ? timeout() : json({ state: "locked", ...methods });
    // A rota de login nunca precisa receber ou abrir os lançamentos.
    if (!post && new URL(req.url).searchParams.get("view") === "login")
      return json({ state: "locked", ...methods, canResume: true });
    if (!post) return json(privateData(a, session.expires));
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
          "authenticator=?,last_step=?,pending=NULL,pending_until=0,failures=0",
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
