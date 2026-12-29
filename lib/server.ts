import { emailAddress, maskEmail } from "./mail.ts";
import { DeliveryError, type Mail } from "./delivery.ts";
import type { Storage } from "./storage.ts";
import { createECDH } from "node:crypto";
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
import {reminderCode,saoPauloDay} from "./reminders.ts";
import { githubAuthorize, exchangeGithubIdentity, type GithubClient, googleAuthorize, exchangeSocial, providersFor, type Provider, type SocialIdentity, type GoogleSettings } from "./oauth.ts";
import { verifyCaptcha, protectedActions, type CaptchaSettings } from "./captcha.ts";
import { idleDeadline, activityInterval } from "./inactivity.ts";
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { z } from "zod";
import { deviceLabel, MAX_ACCESS_EVENTS, MAX_FINANCIAL_EVENTS, type FinancialEvent, type AccessEvent, type SessionInfo } from "./security.ts";
import {
  applyOp,
  parseBackup,
  financialEvent,
  withCurrentMonth,
  empty,
  passwordProblem,
  codeProblem,
  emailProblem,
  InputError,
  type Ledger,
  type Op,
} from "./ledger.ts";

const MIN = 60000,
  DURATION = 10 * MIN,
  AGE = 8 * 60 * MIN,
  COST = 11;
const cookieName = "__Host-saldo";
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
  return Response.json("error" in out ? { ...out, feedback: true } : out, { status, headers });
}
const problem = (error: string, status = 400) => json({ error }, status);
const conflict = () =>
  problem(
    "Seus dados mudaram em outra tela. Atualize a página e confira as alterações antes de tentar de novo.",
    409,
  );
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

type Attempt = {
  id: string;
  purpose: "activate" | "recover";
  expires: number;
  digest?: string;
  verifier?: string;
  pendingHash?: string;
};
type Account = {
  email: string;
  password: string;
  active: boolean;
  revision: number;
  failures: number;
  codeFailures: number;
  blocked: number;
  reason: "login" | "code" | "extended" | null;
  sessions: { token: string; ends: number; id?: string; started?: number; lastActive?:number; device?: string; google?:boolean }[];
  accessHistory?: AccessEvent[];
  financialHistory?: FinancialEvent[];
  mfaEnabled?: boolean;
  unlinkedProviders?: Provider[];
  socialEpoch?: number;
  tourSeen?: boolean;
  loginChallenge?: { id: string; expires: number; google?:boolean };
  attempt?: Attempt;
  deletion?: { id:string; session:string; expires:number; digest?:string; verifier?:string };
  lastSent: number;
  backup: string;
  authenticator?: string;
  pending?: { secret: string; expires: number; session?: string };
  lastStep: number;
  device?: z.infer<typeof channel>;
  reminder?:z.infer<typeof channel>;
  push?: { digest: string; expires: number };
  lastPush: number;
};
type Ticket = { owner: string; token?: string; flow?: string; exp: number };
type Settings = { db: Storage; mail: Mail; origin: string; google?:GoogleSettings; github?:GithubClient; captcha?:CaptchaSettings; reminders?:boolean };
const random = () => randomBytes(32).toString("base64url");
const expired = () => json({ state: "new", error: "A sessão expirou. Entre novamente." }, 401, "");
const slow = () => problem("Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.", 429);
const badLogin = () => problem("E-mail ou senha incorretos. Confira os dados e tente novamente.", 403);
const invalidCode = () =>
  problem("Este código não está mais disponível. Solicite um novo e use a mensagem mais recente.", 403);
const wrongCode = () => problem("O código não confere. Confira os seis números e tente de novo.", 403);
const retryMessage = "Não foi possível concluir. Atualize a página e tente de novo.";
function deliveryProblem(error: unknown) {
  const reason = error instanceof DeliveryError ? error.reason : "unavailable";
  if (reason === "restricted")
    return problem(
      "O envio para este e-mail ainda não está disponível. Peça ajuda a quem compartilhou o site.",
      403,
    );
  if (reason === "invalid")
    return problem(
      "Não conseguimos enviar para esse endereço. Confira o e-mail ou use outro que você possa acessar.",
    );
  if (reason === "wait")
    return problem("Muitos e-mails foram solicitados. Espere um pouco antes de pedir outro.", 429);
  return problem(
    "Não conseguimos enviar o e-mail agora. Confira o endereço e tente novamente mais tarde.",
    503,
  );
}
const fresh = (email: string): Account => ({
  email,
  active: false,
  password: "",
  revision: 0,
  failures: 0,
  codeFailures: 0,
  blocked: 0,
  reason: null,
  sessions: [],
  lastSent: 0,
  backup: "",
  lastStep: 0,
  lastPush: 0,
});
function vapid(key: string) {
  const ec = createECDH("prime256v1");
  ec.setPrivateKey(createHmac("sha256", Buffer.from(key, "base64")).update("vapid:v1").digest());
  return {
    privateKey: ec.getPrivateKey().toString("base64url"),
    publicKey: ec.getPublicKey().toString("base64url"),
  };
}
export async function handle(req: Request, { db, mail, origin, google, github, captcha, reminders }: Settings): Promise<Response> {
  try {
    const post = req.method === "POST";
    const job=req.headers.get("x-saldo-reminder");
    if(post&&job!==null){
      if(!reminders||!db.reminderRows||!/^([a-f0-9]{64})$/.test(job))return problem("Indisponível.",403);
      const key=await db.key(),expected=createHmac("sha256",Buffer.from(key,"base64")).update("saldo-reminders-v1").digest("hex");
      if(!timingSafeEqual(Buffer.from(job),Buffer.from(expected)))return problem("Indisponível.",403);
      const shard=new URL(req.url).searchParams.get("shard")||"";
      if(!/^[0-9a-f]$/.test(shard))return problem("Indisponível.",400);
      const day=saoPauloDay();if(!(await db.limit("reminder-job:"+day+":"+shard,86400,4)))return slow();
      let after="",sent=0,scanned=0;
      for(let page=0;page<5;page++){
        const rows=await db.reminderRows(shard,after);if(!rows.length)break;after=rows.at(-1)!.owner;scanned+=rows.length;
        for(let i=0;i<rows.length;i+=10)await Promise.all(rows.slice(i,i+10).map(async row=>{
          try{
            const store=secureStore(key,row.owner),a=store.open<Account>("account",row.account);
            if(!a.active||!a.reminder||!row.book)return;
            const code=reminderCode(withCurrentMonth(store.open<Ledger>("entries",row.book),new Date(Date.parse(day+"T12:00:00Z")+86400000).toISOString().slice(0,7)),day);
            if(!code)return;
            if(!(await db.limit("due:"+day+":"+row.owner,86400,1)))return;
            const payload=await buildPushPayload({data:code,options:{ttl:3600,urgency:"normal"}},a.reminder,{...vapid(key),subject:origin});
            const res=await fetch(a.reminder.endpoint,{...payload,signal:AbortSignal.timeout(5000),redirect:"error"});if(res.ok)sent++;
          }catch{/* Não registrar informações de contas ou dispositivos. */}
        }));
        if(rows.length<100)break;
      }
      return json({ok:true,sent,scanned});
    }
    if (!post && req.method !== "GET") return problem(retryMessage, 405);
    if (
      post &&
      (req.headers.get("origin") !== origin ||
        req.headers.get("x-lume") !== "1" ||
        !/^application\/json(?:;|$)/i.test(req.headers.get("content-type") || ""))
    )
      return problem(retryMessage, 403);
    const larger = post && req.headers.get("x-lume-backup") === "1" && !!req.headers.get("cookie");
    const importing = post && req.headers.get("x-lume-import") === "1" && !!req.headers.get("cookie");
    const limit = larger ? 1410000 : importing ? 120000 : 8192;
    const tooLarge = () => problem("O arquivo ou texto é grande demais. Escolha um arquivo menor.", 413);
    if (Number(req.headers.get("content-length")) > limit) return tooLarge();
    let d: Record<string, unknown> = {};
    if (post) {
      const reader = req.body?.getReader(), decoder = new TextDecoder();
      let raw="", size=0;
      if(reader) {
        while(true) {
          const {value,done}=await reader.read();
          if(done) break;
          size += value.byteLength;
          if(size>limit) { await reader.cancel(); return tooLarge(); }
          raw+=decoder.decode(value,{stream:true});
        }
        raw+=decoder.decode();
      }
      try { d = JSON.parse(raw); } catch { return problem(retryMessage); }
      if (!d || typeof d.action !== "string") return problem(retryMessage);
      if(size>8192 && d.action!=="restoreBackup" && !(importing && size<=120000 && d.action==="change" && (d.change as {op?:string}|undefined)?.op==="importRows")) return tooLarge();
    }
    const action = d.action;
    const cookie = req.headers
      .get("cookie")
      ?.split(/;\s*/)
      .find((v) => v.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1);
    const key = await db.key(),
      index = secureStore(key, "index:v1");
    const providers=google&&(!post||["login","verifyMfa","securityOverview","oauthStart","linkStart","oauthComplete","logout"].includes(String(action)))?await providersFor(google):undefined;
    if(github&&providers&&!providers.includes("github"))providers.push("github");
    const options={providers,googleEnabled:!!google,captchaSiteKey:captcha?.siteKey||"",remindersAvailable:!!reminders};
    const guest = { state: "new", viaLink: mail.viaLink,...options };
    const oauthCookie="__Host-saldo-oauth";
    const oauthHeader=(value:string,maxAge:number)=>oauthCookie+"="+value+"; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age="+maxAge;
    if(post&&captcha&&protectedActions.has(String(action))){if(!(await db.limit(index.pin("captcha:global","all"),60,900)))return slow();if(!(await verifyCaptcha(captcha,d.captchaToken,origin,String(action))))return problem("Não foi possível confirmar que você é uma pessoa. Faça a verificação e tente novamente.",403);}
    const startSocial=(provider:Provider,link?:{owner:string;session:string;epoch:number})=>{
      const verifier=random(),state=provider==="github"&&github?random():undefined;
      const oauthURL=state&&github?githubAuthorize(github,origin,verifier,state):googleAuthorize(google!,origin,verifier,provider);
      const r=json({oauthURL});
      r.headers.append("set-cookie",oauthHeader(index.seal("oauth",{provider,verifier,state,link,exp:Date.now()+10*MIN}),600));return r;
    };
    if(action==="oauthStart"){
      const provider=(d.provider===undefined?"google":d.provider) as Provider;
      if(!google||!providers?.includes(provider)||d.agreed!==true)return problem("Confira os termos e escolha uma opção de acesso disponível.");
      if(!(await db.limit(index.pin("oauth:start","all"),60,120)))return slow();
      return startSocial(provider);
    }
    let identity:SocialIdentity|null=null, socialProvider:Provider|undefined, linkFlow:{owner:string;session:string;epoch:number}|undefined;
    if(action==="oauthComplete"){
      if(!google||!(await db.limit(index.pin("oauth:complete","all"),60,120)))return slow();
      const raw=req.headers.get("cookie")?.split(/;\s*/).find(v=>v.startsWith(oauthCookie+"="))?.slice(oauthCookie.length+1);
      try{
        const flow=index.open<{verifier:string;exp:number;provider?:Provider;state?:string;link?:{owner:string;session:string;epoch:number}}>("oauth",raw||"");
        const provider=flow.provider??"google";
        if(flow.exp>Date.now()&&typeof d.code==="string"&&providers?.includes(provider)){
          socialProvider=provider;linkFlow=flow.link;
          if(provider==="github"&&flow.state){
            if(github)identity=await exchangeGithubIdentity(github,origin,d.code,flow.verifier,flow.state,d.state);
          }else if(!flow.state){
            identity=await exchangeSocial(google,d.code,flow.verifier,provider);
          }
        }
      }catch{ /* Nunca registrar códigos, tokens ou dados recebidos dos provedores. */ }
      if(!identity||!socialProvider)return problem("Não conseguimos confirmar sua conta. Confira se o e-mail principal está verificado e tente novamente.",403);
    }
    const socialEmail=identity?.email||"";
    const identityHash=identity&&socialProvider?index.pin("social:"+socialProvider,identity.subject):"";
    const emailHash=identity?index.pin("social-email",identity.email):"";
    const linked=identityHash?await db.socialLink(identityHash):null;
    // Facebook não comprova a posse do e-mail: só o identificador já vinculado
    // ou uma autorização explícita da conta principal pode abrir o perfil.
    if(socialProvider==="facebook"&&!linked&&!linkFlow)return problem("Para entrar com Facebook, crie ou acesse sua conta com e-mail confirmado e vincule em Ajustes → Perfil.",403);
    if(linked&&linked.email_hash!==emailHash)return problem("O e-mail desta conta vinculada mudou. Entre com sua senha para obter ajuda.",403);
    let ticket: Ticket | undefined;
    if (cookie) {
      try {
        const parsed = index.open<Ticket>("session", cookie);
        if (parsed.exp > Date.now() && /^[a-f0-9]{64}$/.test(parsed.owner)) ticket = parsed;
      } catch {
        /* Um cookie inválido não identifica o visitante. */
      }
    }
    if (!post && !ticket) return json(guest, 200, cookie ? "" : undefined);
    const pass = typeof d.password === "string" ? d.password : "";
    const code = typeof d.code === "string" ? d.code : "";
    const address = socialEmail||emailAddress(d.email);
    const byAddress =
      action === "oauthComplete" ||
      action === "login" ||
      action === "register" ||
      action === "requestEmail" ||
      action === "requestCode" ||
      (action === "reset" && d.method !== "email");
    if (byAddress && !address && !(ticket?.flow && action === "requestEmail")) return problem(emailProblem);
    if(linkFlow&&(!ticket?.token||ticket.owner!==linkFlow.owner||tokenHash(ticket.token)!==linkFlow.session))return problem("Sua sessão mudou. Entre na conta principal e tente vincular novamente.",403);
    const owner = linkFlow?linkFlow.owner:linked?linked.owner:byAddress && address ? index.pin("owner", address) : ticket?.owner;
    if (!owner) return action === "logout" ? json(guest, 200, "") : expired();
    const same = ticket?.owner === owner ? ticket : undefined;
    const store = secureStore(key, owner);
    const flowCookie = (id: string) => index.seal("session", { owner, flow: id, exp: Date.now() + 30 * MIN });
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local";
    const auth = post && !["change", "logout", "securityOverview", "activity"].includes(String(action));
    if (auth && !(await db.limit(index.pin("auth:global", "all"), 60, 900))) return slow();
    if (auth && !(await db.limit(index.pin("client", ip), 300, 45))) return slow();
    if (auth && !(await db.limit(index.pin("owner:auth", owner), 300, 30))) return slow();
    const device = deviceLabel(req.headers.get("user-agent") || "");
    const needsBook =
      (!post && !!same?.token && new URL(req.url).searchParams.get("view") !== "login") ||
      ["change","backupData","restoreBackup"].includes(String(action));
    for (let retry = 0; retry < 6; retry++) {
      const row = await db.load(owner, needsBook);
      const now = Date.now();
      const a = row ? store.open<Account>("account", row.account) : fresh(address);
      const write = async (book?: Ledger) =>
        db.put({
          owner,
          version: row?.version || 0,
          account: store.seal("account", a),
          active: a.active,
          ...(reminders?{reminder_enabled:!!a.reminder}:{}),
          ...(book
            ? { book: store.seal("entries", book) }
            : !row
              ? { book: store.seal("entries", empty()) }
              : {}),
        });
      const setSocialLink = (provider:Provider,link:import("./storage.ts").SocialLink|null) =>
        db.setSocialLink(owner,row!.version,store.seal("account",a),provider,link);
      const session = same?.token
        ? a.sessions.find((s) => idleDeadline(s)>now && s.token === tokenHash(same.token!))
        : undefined;
      const event = (kind: AccessEvent["event"]) => {
        a.accessHistory = [...(a.accessHistory || []), { at: now, event: kind, device }].slice(-MAX_ACCESS_EVENTS);
      };
      const access = () => ({
        ...options,
        googleOnly:a.active&&!a.password,
        emailVerified: a.active,
        maskedEmail: maskEmail(a.email),
        push: !!a.device,
        remindersEnabled:!!a.reminder,
        totp: !!a.authenticator,
        mfaEnabled: !!a.mfaEnabled,
        tourSeen: !!a.tourSeen,
        idleEnds: session?idleDeadline(session):now+15*MIN,
        resendAt: a.lastSent + MIN,
        serverTime: Date.now(),
        viaLink: mail.viaLink,
        deletionExpires: a.deletion && session?.token === a.deletion.session && a.deletion.expires > now ? a.deletion.expires : 0,
      });
      const readBook = (cipher: string) =>
        withCurrentMonth(
          store.open<Ledger>("entries", cipher),
          new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7),
        );
      const opened = (book: string, ends: number, token?: string, backup?: string, linkedProviders?:Provider[]) =>
        json(
          {
            ...access(),
            state: "open",
            revision: a.revision,
            publicKey: vapid(key).publicKey,
            ledger: readBook(book),
            ends,
            ...(backup ? { backup } : {}),
            ...(linkedProviders ? {linkedProviders} : {}),
          },
          200,
          token ? index.seal("session", { owner, token, exp: ends }) : undefined,
        );
      const lock = () => {
        const can = a.reason === "login" && a.active;
        const response = json(
          {
            ...options,
            state: "blocked",
            blocked: a.blocked,
            lockReason: a.reason,
            serverTime: Date.now(),
            recoverable: can,
            viaLink: mail.viaLink,
            ...(can
              ? {
                  emailVerified: true,
                  maskedEmail: maskEmail(a.email),
                  resendAt: a.lastSent + MIN,
                  codeAvailable: !!(
                    a.attempt &&
                    a.attempt.id === same?.flow &&
                    a.attempt.expires > Date.now()
                  ),
                }
              : {}),
            error:
              a.reason === "extended"
                ? "O código não confere. A espera aumentou em 10 minutos."
                : "O acesso está bloqueado por alguns minutos. Acompanhe o tempo restante na tela.",
          },
          429,
          flowCookie(a.attempt?.id === same?.flow && same?.flow ? same.flow : random()),
        );
        response.headers.set("Retry-After", String(Math.max(1, Math.ceil((a.blocked - Date.now()) / 1000))));
        return response;
      };
      const locked = a.blocked > now;
      const fail = async (kind: "login" | "code") => {
        const field = kind === "login" ? "failures" : "codeFailures";
        if (locked || ++a[field] >= 3) {
          a.blocked = locked ? a.blocked + DURATION : Date.now() + DURATION;
          a.reason = locked ? "extended" : kind;
          a.failures = 0;
          a.codeFailures = 0;
          a.sessions = [];
          delete a.attempt;
          delete a.deletion;
          delete a.loginChallenge;
          delete a.push;
          event("blocked");
        }
        if (!(await write())) return null;
        return a.blocked > now ? lock() : kind === "login" ? badLogin() : wrongCode();
      };
      if (action === "logout") {
        if (session) {
          a.sessions = a.sessions.filter((s) => s !== session);
          event("logout");
          if (!(await write())) continue;
        }
        if (same?.flow && a.loginChallenge?.id === same.flow) {
          delete a.loginChallenge;
          if (!(await write())) return conflict();
        }
        return json(guest, 200, "");
      }
      if (
        locked &&
        !(
          a.reason === "login" &&
          a.active &&
          (action === "requestEmail" || action === "exchange" || (action === "reset" && d.method === "email"))
        )
      )
        return lock();
      if (!locked) {
        a.blocked = 0;
        a.reason = null;
      }
      if (!post) {
        if (!row) return json(guest, 200, "");
        if (session && a.active) {
          if(needsBook){
            return opened(row.book!,session.ends,undefined,undefined,(await db.socialLinks(owner)).map(l=>l.provider));
          }
          return json({ ...guest, canResume: true });
        }
        if (a.active && a.mfaEnabled && same?.flow && a.loginChallenge?.id === same.flow && a.loginChallenge.expires > now)
          return json({ state: "mfa", maskedEmail: maskEmail(a.email), serverTime: now, mfaExpires: a.loginChallenge.expires });
        if (same?.flow && a.attempt?.id === same.flow && a.attempt.expires > now) {
          if (!a.active) return json({ ...access(), state: "pending", codeAvailable: true });
          return json({
            ...guest,
            resumeRecovery: true,
            maskedEmail: maskEmail(a.email),
            resendAt: a.lastSent + MIN,
            codeAvailable: true,
          });
        }
        return json(guest, 200, "");
      }
      if(linkFlow&&action==="oauthComplete"){
        if(!session||!a.active||!row||!identity||!socialProvider||linkFlow.epoch!==(a.socialEpoch||0))return expired();
        if(linked&&linked.owner!==owner)return problem("Esta conta já está vinculada a outro perfil.",409);
        const alternate=index.pin("owner",identity.email);
        if(alternate!==owner){
          const other=await db.load(alternate,false);
          if(other?.active){
            const previous=secureStore(key,alternate).open<Account>("account",other.account);
            if(previous.password||previous.mfaEnabled||previous.revision>0)return problem("Essa conta já possui dados ou uma senha própria. Faça um backup e mantenha as contas separadas até resolver o vínculo.",409);
          }
        }
        const current=(await db.socialLinks(owner)).find(l=>l.provider===socialProvider);
        if(current&&current.identity!==identityHash)return problem("Já existe outra conta deste provedor vinculada ao perfil.",409);
        a.unlinkedProviders=(a.unlinkedProviders||[]).filter(p=>p!==socialProvider);
        a.codeFailures=0;
        if(!(await setSocialLink(socialProvider,{provider:socialProvider,identity:identityHash,email_hash:emailHash,owner})))return conflict();
        const response=json({linked:true});
        response.headers.append("set-cookie",oauthHeader("",0));return response;
      }
      if (action === "login" || action==="oauthComplete") {
        if(action==="oauthComplete"&&socialEmail){
          if(linked&&(!row||!a.active))return expired();
          const latest=await db.socialLink(identityHash);
          if((linked&&!latest)||(latest&&latest.owner!==owner)||a.unlinkedProviders?.includes(socialProvider!))
            return problem("Este acesso foi desvinculado ou alterado. Entre com a senha e vincule novamente em Ajustes.",403);
          if(!linked&&a.active&&socialProvider){
            const current=(await db.socialLinks(owner)).find(l=>l.provider===socialProvider);
            if(current&&current.identity!==identityHash)return problem("Existe outra conta deste provedor vinculada ao perfil. Entre com sua senha.",403);
            // E-mail exatamente igual e confirmado: preserva o perfil existente.
            // Contas somente sociais ficam disponíveis para vínculo explícito a outro perfil.
            if(a.password&&!current){
              if(!(await setSocialLink(socialProvider,{provider:socialProvider,identity:identityHash,email_hash:emailHash,owner})))return conflict();
              // Recarrega a versão após a criação atômica do vínculo.
              continue;
            }
          }
          if(!a.active){
            // Não aproveitar a senha de um cadastro por e-mail ainda não confirmado.
            a.active=true;a.password="";delete a.attempt;a.failures=0;a.codeFailures=0;
            const raw=random(),ends=now+AGE,reserve=six();
            a.backup=store.pin("backup",reserve);a.sessions=[{token:tokenHash(raw),id:random(),started:now,lastActive:now,ends,device,google:true}];
            event("login");const book=empty();if(!(await write(book)))continue;
            const response=opened(store.seal("entries",book),ends,raw,reserve);
            response.headers.append("set-cookie",oauthHeader("",0));return response;
          }
        }else{
        if (!pass || Buffer.byteLength(pass) > 72) return badLogin();
        if (!a.active) {
          await hash(pass, COST);
          return badLogin();
        }
        if (!(await compare(pass, a.password))) {
          const r = await fail("login");
          if (r) return r;
          continue;
        }
        }
        if (a.mfaEnabled && a.authenticator) {
          const id = random();
          a.loginChallenge = { id, expires: now + 5 * MIN,google:action==="oauthComplete" };
          a.failures = 0;
          if (!(await write())) continue;
          return json({ state: "mfa", maskedEmail: maskEmail(a.email), serverTime: now, mfaExpires: a.loginChallenge.expires }, 200, flowCookie(id));
        }
        const full = await db.load(owner, true);
        if (!full?.book || full.version !== row?.version) continue;
        const raw = random(),
          ends = Date.now() + AGE;
        a.sessions = a.sessions.filter((s) => s.ends > Date.now() && s !== session).slice(-5);
        a.sessions.push({ token: tokenHash(raw), id: random(), ends, started: now, lastActive:now, device,google:action==="oauthComplete" });
        event("login");
        a.failures = 0;
        a.codeFailures = 0;
        if (!(await write())) continue;
        return opened(full.book, ends, raw);
      }
      if (action === "verifyMfa") {
        if (!row || !a.active || !a.mfaEnabled || !a.authenticator || !same?.flow ||
            a.loginChallenge?.id !== same.flow || a.loginChallenge.expires <= now) return expired();
        if (!/^\d{6}$/.test(code)) return problem(codeProblem);
        let valid = false, backup: string | undefined;
        if (d.method === "backup") {
          valid = store.check(a.backup, "backup", code);
          if (valid) {
            backup = six();
            a.backup = store.pin("backup", backup);
          }
        } else {
          const delta = otp(a.authenticator).validate({ token: code, timestamp: now, window: 1 });
          const step = delta === null ? -1 : Math.floor(now / 30000) + delta;
          if (step > a.lastStep) { a.lastStep = step; valid = true; }
        }
        if (!valid) {
          const r = await fail("code"); if (r) return r; continue;
        }
        const full = await db.load(owner, true);
        if (!full?.book || full.version !== row.version) continue;
        const googleLogin=a.loginChallenge.google;delete a.loginChallenge;
        const raw = random(), ends = Date.now() + AGE;
        a.sessions = a.sessions.filter(s => s.ends > now).slice(-5);
        a.sessions.push({ token: tokenHash(raw), id: random(), ends, started: now, lastActive:now, device,google:googleLogin });
        a.failures = 0; a.codeFailures = 0;
        event("login");
        if (!(await write())) continue;
        return opened(full.book, ends, raw, backup);
      }
      if (action === "register" || action === "resendActivation" || action === "requestEmail") {
        const signup = action !== "requestEmail";
        if (action === "register") {
          const hint = passwordProblem(pass);
          if (hint) return problem(hint);
        }
        const pending = a.attempt;
        if (
          action === "resendActivation" &&
          (!pending?.pendingHash || !same?.flow || same.flow !== pending.id)
        )
          return expired();
        const id = random();
        const response = () =>
          json(
            {
              ...(signup ? { state: "pending" } : {}),
              maskedEmail: maskEmail(a.email),
              viaLink: mail.viaLink,
              codeAvailable: true,
              resendAt: now + MIN,
              serverTime: now,
              sent: true,
            },
            200,
            flowCookie(id),
          );
        if (!a.email || !(await db.limit(index.pin("delivery", ip), 3600, 10))) return slow();
        const pendingHash = signup
          ? action === "register"
            ? await hash(pass, COST)
            : pending!.pendingHash
          : undefined;
        // Não substituir senha ativa, nem confirmar uma solicitação feita por outro navegador.
        if (signup === a.active) return response();
        if (a.lastSent + MIN > now) return problem("Aguarde um minuto antes de solicitar outro código.", 429);
        if (!(await db.limit("emails:" + new Date(now).toISOString().slice(0, 10), 86400, 280)))
          return slow();
        const value = six(),
          purpose = signup ? "activate" : "recover";
        const verifier = mail.viaLink ? random() : "";
        a.lastSent = now;
        a.attempt = {
          id,
          expires: now + DURATION,
          purpose,
          pendingHash,
          ...(verifier ? { verifier } : { digest: store.pin(purpose, id + "|" + value) }),
        };
        if (!(await write())) return conflict();
        try {
          await mail.send(a.email, purpose, value, verifier);
        } catch (error) {
          // Um reenvio que falhou não deve cancelar um código ainda válido.
          // O controle de versão impede desfazer mudanças de outro pedido.
          if (pending && pending.expires > Date.now()) {
            a.attempt = pending;
            await db.put({
              owner,
              version: (row?.version || 0) + 1,
              account: store.seal("account", a),
              active: a.active,
            });
          }
          return deliveryProblem(error);
        }
        return response();
      }
      const attempt = a.attempt;
      const matches = !!(attempt && same?.flow && attempt.id === same.flow && attempt.expires > now);
      if (action === "exchange") {
        const deletion=a.deletion;
        if(session && a.active && deletion?.session===session.token && deletion.verifier && deletion.expires>now && mail.viaLink) {
          try {
            if(await mail.exchange(code,deletion.verifier)!==a.email) return invalidCode();
          } catch { return invalidCode(); }
          const value=six();
          deletion.digest=store.pin("delete",deletion.id+"|"+value);
          delete deletion.verifier;
          if(deletion.expires<=Date.now() || !(await write())) return conflict();
          return json({verification:value,expires:deletion.expires,purpose:"delete"});
        }
        if (!matches || !attempt?.verifier || !mail.viaLink) return invalidCode();
        try {
          const confirmed = await mail.exchange(code, attempt.verifier);
          if (!confirmed || confirmed !== a.email) return invalidCode();
        } catch {
          return invalidCode();
        }
        const value = six();
        attempt.digest = store.pin(attempt.purpose, attempt.id + "|" + value);
        delete attempt.verifier;
        if (attempt.expires <= Date.now() || !(await write())) return conflict();
        return json({ verification: value, expires: attempt.expires, purpose: attempt.purpose });
      }
      if (action === "activate" || (action === "reset" && d.method === "email")) {
        const activate = action === "activate";
        if (
          !matches ||
          !attempt ||
          attempt.purpose !== (activate ? "activate" : "recover") ||
          activate === a.active
        )
          return invalidCode();
        if (!attempt.digest)
          return problem("Abra o link recebido por e-mail neste mesmo navegador para ver o código.");
        if (!/^\d{6}$/.test(code)) return problem(codeProblem);
        if (!activate) {
          const hint = passwordProblem(pass);
          if (hint) return problem(hint);
        }
        if (!store.check(attempt.digest, attempt.purpose, attempt.id + "|" + code)) {
          const r = await fail("code");
          if (r) return r;
          continue;
        }
        if (activate) {
          if (!attempt.pendingHash) return invalidCode();
          a.password = attempt.pendingHash;
          a.active = true;
        } else {
          if (await compare(pass, a.password)) return problem("Escolha uma senha diferente da atual.");
          a.password = await hash(pass, COST);
        }
        if (attempt.expires <= Date.now()) return invalidCode();
        const backup = activate || !a.mfaEnabled ? six() : undefined;
        finishPassword(a, backup ? store.pin("backup", backup) : a.backup);
        if (!activate) event("password");
        if (!(await write())) return conflict();
        return json({ ...guest, activated: activate, unlocked: locked, changed: !activate, ...(backup ? {backup} : {}) }, 200, "");
      }
      if (action === "requestCode") {
        if (!a.device || a.lastPush + MIN > now) return json({ sent: true });
        const value = six();
        a.push = { digest: store.pin("push", value), expires: now + DURATION };
        a.lastPush = now;
        if (!(await write())) return conflict();
        try {
          const payload = await buildPushPayload(
            { data: value, options: { ttl: 600, urgency: "high" } },
            a.device,
            { ...vapid(key), subject: origin },
          );
          await fetch(a.device.endpoint, {
            ...payload,
            signal: AbortSignal.timeout(8000),
            redirect: "error",
          });
        } catch {
          /* Evitar confirmar se há um dispositivo cadastrado. */
        }
        return json({ sent: true });
      }
      if (action === "reset") {
        const hint = passwordProblem(pass);
        if (hint) return problem(hint);
        if (!/^\d{6}$/.test(code)) return problem(codeProblem);
        if (!a.active) return invalidCode();
        let ok = false;
        if (d.method === "backup") ok = store.check(a.backup, "backup", code);
        if (d.method === "push" && a.push && a.push.expires > now)
          ok = store.check(a.push.digest, "push", code);
        if (d.method === "totp" && a.authenticator) {
          const delta = otp(a.authenticator).validate({ token: code, timestamp: now, window: 1 });
          if (delta !== null && Math.floor(now / 30000) + delta > a.lastStep) {
            a.lastStep = Math.floor(now / 30000) + delta;
            ok = true;
          }
        }
        if (!ok) {
          const r = await fail("code");
          if (r) return r;
          continue;
        }
        if (await compare(pass, a.password)) return problem("Escolha uma senha diferente da atual.");
        a.password = await hash(pass, COST);
        const backup = !a.mfaEnabled || d.method === "totp" || d.method === "backup" ? six() : undefined;
        finishPassword(a, backup ? store.pin("backup", backup) : a.backup);
        event("password");
        if (!(await write())) return conflict();
        return json({ ...guest, changed: true, ...(backup ? {backup} : {}) }, 200, "");
      }
      if (!session || !a.active || !row) return expired();
      if(action==="activity"){if(now-(session.lastActive??session.started??0)>activityInterval){session.lastActive=now;if(!(await write()))continue;}return json({idleEnds:idleDeadline(session)});}
      if(action==="setGooglePassword"){
        if(a.password||!session.google||!session.started||now-session.started>5*MIN)return problem("Entre novamente com a conta usada no cadastro para criar sua senha de segurança.",403);
        const hint=passwordProblem(pass);if(hint)return problem(hint);
        a.password=await hash(pass,COST);a.sessions=[session];event("password");if(!(await write()))continue;return json({googleOnly:false});
      }
      if(action==="completeTour"){a.tourSeen=true;if(!(await write()))continue;return json({tourSeen:true});}
      if (action === "change") {
        if (!row.book || d.revision !== a.revision) return conflict();
        const before = readBook(row.book), ledger = applyOp(before, d.change as Op);
        a.revision++;
        a.financialHistory = [...(a.financialHistory || []), financialEvent(before,ledger,(d.change as Op).op,a.revision,now)].slice(-MAX_FINANCIAL_EVENTS);
        if (!(await write(ledger))) return conflict();
        return json({ ledger, revision: a.revision, financialHistory: [...(a.financialHistory || [])].reverse() });
      }
      if (action === "backupData") return json({ledger:readBook(row.book!),revision:a.revision});
      const publicSessions = (): SessionInfo[] => a.sessions.filter(s => idleDeadline(s)>now).map(s => ({
        id: s.id || store.pin("session-id", s.token), device: s.device || "Aparelho anterior",
        started: s.started, ends: s.ends, current: s === session,
      }));
      if (action === "securityOverview") return json({ providers, linkedProviders:(await db.socialLinks(owner)).map(l=>l.provider), sessions: publicSessions(), accessHistory: [...(a.accessHistory || [])].reverse(), financialHistory:[...(a.financialHistory || [])].reverse() });
      if (action === "revokeSession" || action === "revokeOthers") {
        if (action === "revokeSession" && !publicSessions().some(s => !s.current && s.id === d.id)) return problem("Esta sessão não está mais ativa.");
        a.sessions = a.sessions.filter(s => s === session || (action === "revokeSession" && (s.id || store.pin("session-id", s.token)) !== d.id && s.ends > now));
        event("revoked");
        if (!(await write())) continue;
        return json({ sessions: publicSessions(), accessHistory: [...(a.accessHistory || [])].reverse(), financialHistory:[...(a.financialHistory || [])].reverse() });
      }
      // As alterações que trocam o autenticador ou código de reserva exigem a senha atual
      // e, se o 2FA já estiver ativo, um código inédito.
      const reauth = async () => {
        if (!pass || Buffer.byteLength(pass) > 72 || !(await compare(pass, a.password))) return false;
        if (!a.mfaEnabled) return true;
        if (!a.authenticator || !/^\d{6}$/.test(code)) return false;
        const delta = otp(a.authenticator).validate({token: code, timestamp: now, window: 1});
        const step = delta === null ? -1 : Math.floor(now / 30000) + delta;
        if (step <= a.lastStep) return false;
        a.lastStep = step;
        return true;
      };
      if(action==="linkStart"){
        const provider=d.provider as Provider;
        if(!google||!providers?.includes(provider))return problem("Escolha uma opção de acesso disponível.");
        if(!a.password)return problem("Crie uma senha de segurança antes de vincular uma conta.");
        if(!(await reauth())){const r=await fail("code");if(r)return r.status===403?problem("Confira a senha atual e o código do autenticador, se estiver ativo.",403):r;continue;}
        if(!(await write()))continue;
        return startSocial(provider,{owner,session:session.token,epoch:a.socialEpoch||0});
      }
      if(action==="unlinkSocial"){
        const provider=d.provider as Provider;
        const current=(await db.socialLinks(owner)).find(l=>l.provider===provider);
        if(!current)return problem("Esta conta não está vinculada.");
        if(!a.password)return problem("Crie uma senha de segurança antes de desvincular uma conta.");
        if(!(await reauth())){const r=await fail("code");if(r)return r.status===403?problem("Confira a senha atual e o código do autenticador, se estiver ativo.",403):r;continue;}
        a.unlinkedProviders=[...new Set([...(a.unlinkedProviders||[]),provider])];
        a.socialEpoch=(a.socialEpoch||0)+1;
        a.sessions=[session];delete a.loginChallenge;delete a.pending;
        a.codeFailures=0;event("socialUnlinked");
        if(!(await setSocialLink(provider,null)))continue;
        return json({linkedProviders:(await db.socialLinks(owner)).map(l=>l.provider),sessions:publicSessions(),accessHistory:[...(a.accessHistory||[])].reverse()});
      }
      if(action==="disableMfa"){
        if(!a.mfaEnabled||!a.authenticator)return problem("A autenticação em dois fatores não está ativa.");
        if(!(await reauth())){const r=await fail("code");if(r)return r.status===403?problem("Confira a senha atual e o código do autenticador. Use um código novo.",403):r;continue;}
        a.mfaEnabled=false;delete a.authenticator;delete a.pending;delete a.loginChallenge;
        a.lastStep=0;a.codeFailures=0;a.sessions=[session];a.socialEpoch=(a.socialEpoch||0)+1;
        event("mfaDisabled");
        if(!(await write()))continue;
        return json({totp:false,mfaEnabled:false,sessions:publicSessions(),accessHistory:[...(a.accessHistory||[])].reverse()});
      }
      if (action === "requestDeletion") {
        if (!pass || Buffer.byteLength(pass)>72 || !(await compare(pass,a.password))) {
          const r=await fail("code");if(r)return r.status===403?problem("A senha atual não confere. Confira e tente novamente.",403):r;continue;
        }
        if(a.lastSent+MIN>now) return problem("Aguarde um minuto antes de solicitar outro código.",429);
        if(!(await db.limit(index.pin("delivery",ip),3600,10)) || !(await db.limit("emails:"+new Date(now).toISOString().slice(0,10),86400,280))) return slow();
        const id=random(),value=six(),verifier=mail.viaLink?random():"";
        a.lastSent=now;
        a.deletion={id,session:session.token,expires:now+DURATION,...(verifier?{verifier}:{digest:store.pin("delete",id+"|"+value)})};
        if(!(await write())) return conflict();
        try { await mail.send(a.email,"delete",value,verifier); }
        catch(error) {
          delete a.deletion;
          await db.put({owner,version:row.version+1,account:store.seal("account",a),active:a.active});
          return deliveryProblem(error);
        }
        return json({sent:true,deletionExpires:now+DURATION,resendAt:now+MIN,serverTime:now,viaLink:mail.viaLink});
      }
      if (action === "cancelDeletion") {
        if (a.deletion?.session===session.token) {
          delete a.deletion;
          if(!(await write())) continue;
        }
        return json({deletionExpires:0});
      }
      if (action === "deleteAccount") {
        if (d.confirmation !== "EXCLUIR") return problem("Digite EXCLUIR para confirmar.");
        const deletion=a.deletion, emailCode=typeof d.emailCode==="string"?d.emailCode:"";
        if(!deletion || deletion.session!==session.token || deletion.expires<=now) return problem("Solicite um novo código de exclusão por e-mail.",403);
        if(!deletion.digest) return problem("Abra o link recebido por e-mail neste mesmo navegador para ver o código.");
        if(!/^\d{6}$/.test(emailCode)) return problem("Digite os seis números do código recebido por e-mail.");
        if(!store.check(deletion.digest,"delete",deletion.id+"|"+emailCode) || !(await reauth())) { const r=await fail("code"); if(r) return r; continue; }
        if(deletion.expires<=Date.now()) return invalidCode();
        if (!(await db.remove(owner,row.version,a.email))) return conflict();
        return json({...guest,deleted:true},200,"");
      }
      if (action === "restoreBackup") {
        if (d.confirmation !== "RESTAURAR") return problem("Digite RESTAURAR para confirmar.");
        if (d.revision !== a.revision || !row.book) return conflict();
        const ledger = parseBackup(d.archive).ledger;
        if (!(await reauth())) { const r=await fail("code"); if(r) return r; continue; }
        a.codeFailures=0;
        a.revision++;
        a.financialHistory=[...(a.financialHistory || []),financialEvent(readBook(row.book),ledger,"restore",a.revision,now)].slice(-MAX_FINANCIAL_EVENTS);
        if (!(await write(ledger))) return conflict();
        return json({ledger,revision:a.revision,financialHistory:[...a.financialHistory].reverse()});
      }
      let out: object;
      if(action==="reminder"){
        if(!reminders)return problem("Os lembretes ainda não estão disponíveis.");
        const parsed=channel.safeParse(d.subscription);
        if(!parsed.success&&d.subscription!==null)return problem("Não foi possível ativar lembretes neste aparelho.");
        a.reminder=parsed.success?parsed.data:undefined;
        out={remindersEnabled:!!a.reminder};
      }else if (action === "push") {
        const parsed = channel.safeParse(d.subscription);
        if (!parsed.success && d.subscription !== null)
          return problem(
            "Não foi possível ativar as notificações neste aparelho. Você pode recuperar o acesso por e-mail.",
          );
        a.device = parsed.success ? parsed.data : undefined;
        delete a.push;
        out = { push: !!a.device };
      } else if (action === "startAuthenticator") {
        if (!(await reauth())) {
          const r = await fail("code"); if (r) return r; continue;
        }
        const secret = new Secret({ size: 20 }).base32;
        a.pending = { secret, expires: now + DURATION, session: session.token };
        out = { uri: otp(secret).toString(), secret };
      } else if (action === "confirmAuthenticator") {
        if (!a.pending || a.pending.expires <= now || a.pending.session !== session.token)
          return problem("O tempo acabou. Toque em configurar novamente para obter outro código.");
        const delta = otp(a.pending.secret).validate({ token: code, window: 1, timestamp: now });
        if (delta === null) {
          const r = await fail("code");
          if (r) return r;
          continue;
        }
        a.authenticator = a.pending.secret;
        a.mfaEnabled = true;
        a.sessions = [session];
        delete a.loginChallenge;
        event("mfa");
        a.lastStep = Math.floor(now / 30000) + delta;
        delete a.pending;
        a.codeFailures = 0;
        out = { totp: true, mfaEnabled: true };
      } else if (action === "renewBackup") {
        if (!(await reauth())) {
          const r = await fail("code"); if (r) return r; continue;
        }
        const backup = six();
        a.backup = store.pin("backup", backup);
        out = { backup };
      } else return problem(retryMessage);
      if (!(await write())) return conflict();
      return json(out);
    }
    return conflict();
  } catch (e) {
    if (e instanceof InputError) return problem(e.message);
    return problem("Não conseguimos concluir agora. Aguarde um pouco e tente de novo.", 503);
  }
}
function finishPassword(a: Account, backup: string) {
  a.sessions = [];
  a.backup = backup;
  a.blocked = 0;
  a.reason = null;
  a.failures = 0;
  a.codeFailures = 0;
  a.lastSent = 0;
  delete a.pending;
  delete a.loginChallenge;
  delete a.attempt;
  delete a.deletion;
  delete a.push;
}
