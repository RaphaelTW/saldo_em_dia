"use client";
import { useState, useEffect, useMemo } from "react";
import {
  Mail,
  Bell,
  LockKeyhole,
  PlayCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  Check,
  KeyRound,
  Smartphone,
  Copy,
  ShieldAlert,
  QrCode,
  LogOut,
} from "lucide-react";
import { requirements, strong, type Access } from "@/lib/ledger";
import { Button, Note, Modal, Brand } from "./ui";

export type Call = (action: string, fields?: Record<string, unknown>) => Promise<Access>;
export async function request(
  action = "",
  fields: Record<string, unknown> = {},
  loginOnly = false,
): Promise<Access> {
  let res: Response;
  try {
    res = await fetch(
      loginOnly ? "/api/lume?view=login" : "/api/lume",
      action
        ? {
            method: "POST",
            headers: { "content-type": "application/json", "x-lume": "1" },
            body: JSON.stringify({ action, ...fields }),
            cache: "no-store",
          }
        : { cache: "no-store" },
    );
  } catch {
    throw new Error("Verifique sua conexão e tente novamente.");
  }
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw new Error("Não foi possível abrir a sessão. Atualize o site.");
  const result = (await res.json()) as Access;
  if (!res.ok && !result.state && !result.resendAt)
    throw new Error(result.error || "Não foi possível concluir a ação.");
  return result;
}
function Password({
  value,
  setValue,
  fresh = false,
  confirm = false,
}: {
  value: string;
  setValue: (v: string) => void;
  fresh?: boolean;
  confirm?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      {confirm ? "Confirme a senha" : fresh ? "Nova senha" : "Senha"}
      <span className="pw">
        <input
          className="p-field p-field-touch"
          name={confirm ? "confirmPassword" : "password"}
          type={visible ? "text" : "password"}
          placeholder={confirm ? "Repita a senha" : fresh ? "Pelo menos 12 caracteres" : "Digite sua senha"}
          required
          autoComplete={fresh ? "new-password" : "current-password"}
          maxLength={72}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          type="button"
          className="iconBtn"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
function CodeField({ code, set }: { code: string; set: (v: string) => void }) {
  return (
    <label className="field">
      Código de seis dígitos
      <input
        className="p-field p-field-touch code"
        required
        placeholder="000000"
        maxLength={6}
        onPaste={(event) => {
          const digits = event.clipboardData.getData("text").replace(/\D/g, "");
          if (digits.length === 6) {
            event.preventDefault();
            set(digits);
          }
        }}
        inputMode="numeric"
        pattern="[0-9]{6}"
        autoComplete="one-time-code"
        value={code}
        onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
      />
    </label>
  );
}
function EmailField({ value, set }: { value: string; set: (s: string) => void }) {
  return (
    <label className="field">
      E-mail
      <input
        type="email"
        required
        className="p-field p-field-touch"
        name="email"
        maxLength={254}
        autoComplete="username"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="voce@exemplo.com"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function useCountdown(until = 0) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    set(Date.now());
    if (until <= Date.now()) return;
    const id = setInterval(() => {
      const time = Date.now();
      set(time);
      if (time >= until) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

function Instructions({ account }: { account: Access }) {
  return (
    <p>
      {account.viaLink
        ? "Abra o link do e-mail neste mesmo navegador. Copie os seis dígitos exibidos e cole aqui."
        : "Copie o código de seis dígitos do e-mail e cole aqui."}{" "}
      O prazo é de 10 minutos.{" "}
      {account.maskedEmail && <strong className="mailAddress">{account.maskedEmail}</strong>}
    </p>
  );
}
function Activate({ account, call }: { account: Access; call: Call }) {
  const [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false);
  const wait = useCountdown(account.resendAt);
  async function act(action: string) {
    setBusy(true);
    setError("");
    setSent(false);
    try {
      await call(action, { code });
      setSent(action === "resendActivation");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCode("");
      setBusy(false);
    }
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) act("activate");
      }}
    >
      <h1>Confirme seu e-mail</h1>
      <Instructions account={account} />
      <CodeField code={code} set={setCode} />
      <Note error={error} />
      {sent && <p role="status">Confira a última mensagem recebida.</p>}
      <Button type="submit" kind="primary" disabled={busy}>
        {busy ? "Aguarde…" : "Ativar minha conta"}
      </Button>
      <button
        className="textBtn"
        type="button"
        disabled={busy || !!wait}
        onClick={() => act("resendActivation")}
      >
        {wait ? "Reenviar em " + wait + "s" : "Reenviar e-mail"}
      </button>
      <button className="textBtn" type="button" disabled={busy} onClick={() => act("logout")}>
        Voltar ao login ou corrigir e-mail
      </button>
    </form>
  );
}

export function AccessForm({
  demo,
  account,
  call,
  legal,
  refresh,
}: {
  account: Access;
  call: Call;
  demo: () => void;
  legal: () => void;
  refresh: () => void;
}) {
  const [mode, modeSet] = useState<"login" | "signup" | "choose" | "backup" | "push" | "totp" | "email">(
    account.resumeRecovery ? "email" : "login",
  );
  const [email, setEmail] = useState(""),
    [resent, setResent] = useState(false),
    [pass, setPass] = useState(""),
    [again, setAgain] = useState(""),
    [code, setCode] = useState(""),
    [busy, busySet] = useState(false),
    [error, setError] = useState(""),
    [agreed, setAgreed] = useState(false);
  const firstVisit = account.state === "new" || account.state === "locked",
    create = firstVisit && mode === "signup",
    reset = mode !== "login" && !create,
    fresh = create || reset,
    blocked = account.state === "blocked";
  const offset = useMemo(
    () => (account.serverTime ? Date.now() - account.serverTime : 0),
    [account.serverTime],
  );
  const remaining = useCountdown(account.blocked ? account.blocked + offset : 0);
  const wait = useCountdown(account.resendAt ? account.resendAt + offset : 0);
  useEffect(() => {
    if (!remaining && blocked && mode !== "email") refresh();
  }, [remaining, blocked, refresh, mode]);
  const timer = (
    <strong className="code lockTimer" role="timer" aria-label="Tempo restante">
      {String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}
    </strong>
  );
  function go(m: typeof mode) {
    setError("");
    setCode("");
    setPass("");
    setAgain("");
    setResent(false);
    modeSet(m);
  }
  async function emailCode() {
    if (busy) return;
    if (wait) {
      if (!account.codeAvailable) {
        setError("Aguarde um minuto entre os envios de código.");
        return;
      }
      go("email");
      return;
    }
    busySet(true);
    setError("");
    try {
      await call("requestEmail", { email: blocked ? "" : email });
      if (mode === "email") {
        setCode("");
        setResent(true);
      } else go("email");
    } catch (e) {
      if (mode === "login" && !blocked) go("choose");
      setError((e as Error).message);
    } finally {
      busySet(false);
    }
  }
  async function send() {
    busySet(true);
    setError("");
    try {
      await call("requestCode", { email });
      go("push");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busySet(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (blocked && (!account.recoverable || mode !== "email"))) return;
    if (fresh && !strong(pass)) {
      setError("Confira os requisitos da senha. Use no máximo 72 bytes.");
      return;
    }
    if (fresh && again !== pass) {
      setError("As senhas não coincidem.");
      return;
    }
    busySet(true);
    setError("");
    try {
      await call(create ? "register" : reset ? "reset" : "login", {
        email,
        password: pass,
        code,
        method: mode,
      });
      go("login");
    } catch (e) {
      setError((e as Error).message);
      if (reset) setCode("");
      else setPass("");
    } finally {
      busySet(false);
    }
  }
  const exampleButton = (
    <button className="previewBtn" type="button" disabled={busy} onClick={demo}>
      <PlayCircle size={18} /> Ver demonstração
    </button>
  );
  if (blocked && (!account.recoverable || mode !== "email"))
    return (
      <div className="stack centered">
        <span className="seal">
          <ShieldAlert />
        </span>
        <h2>Acesso bloqueado</h2>
        <p role="alert">
          {account.lockReason === "extended"
            ? "Código incorreto. Somamos 10 minutos ao tempo restante. Aguarde para tentar novamente."
            : account.recoverable
              ? "Você errou a senha três vezes. Aguarde o contador ou redefina sua senha por e-mail para entrar antes."
              : "Houve três tentativas incorretas. Aguarde o fim do bloqueio para tentar novamente."}
        </p>
        {timer}
        {account.recoverable && (
          <>
            <Note error={error} />
            <Button
              kind="primary"
              onClick={emailCode}
              disabled={busy || (wait > 0 && !account.codeAvailable)}
            >
              <Mail />
              {busy
                ? "Enviando…"
                : wait > 0 && !account.codeAvailable
                  ? "Enviar código em " + wait + "s"
                  : "Esqueci minha senha"}
            </Button>
            <p className="lockHint">Um código incorreto acrescenta 10 minutos ao bloqueio.</p>
          </>
        )}
        <button
          type="button"
          className="textBtn"
          onClick={() => call("logout").catch((e) => setError(e.message))}
        >
          Entrar com outra conta
        </button>
      </div>
    );
  if (account.state === "offline")
    return (
      <div className="stack">
        <h1>Conexão indisponível</h1>
        <p>Não foi possível consultar sua conta. Tente novamente para abrir seus dados.</p>
        <Button kind="primary" onClick={refresh}>
          Tentar novamente
        </Button>
      </div>
    );
  if (account.state === "pending") return <Activate account={account} call={call} />;
  if (mode === "choose")
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          emailCode();
        }}
      >
        <h1>Recuperar senha</h1>
        <p>Informe o e-mail usado no cadastro para receber a verificação.</p>
        <EmailField value={email} set={setEmail} />
        <Note error={error} />
        <Button kind="primary" type="submit" disabled={busy}>
          <Mail />
          {busy ? "Enviando…" : "Enviar por e-mail"}
        </Button>
        <details>
          <summary className="textBtn">Outras formas de recuperação</summary>
          <div className="stack">
            <Button disabled={!email || busy} type="button" onClick={send}>
              <Bell />
              Notificação no aparelho
            </Button>
            <Button disabled={!email || busy} type="button" onClick={() => go("totp")}>
              <Smartphone />
              Usar autenticador
            </Button>
            <Button disabled={!email || busy} type="button" onClick={() => go("backup")}>
              <KeyRound />
              Código de reserva
            </Button>
          </div>
        </details>
        <button type="button" className="textBtn" onClick={() => go("login")}>
          Voltar ao login
        </button>
      </form>
    );
  return (
    <div className="stack">
      {create && (
        <>
          <h1>Criar conta</h1>
          <p>
            {account.viaLink
              ? "Você receberá por e-mail um link para obter o código de ativação."
              : "Você receberá um código de seis dígitos por e-mail."}{" "}
            Sua conta só será ativada após a confirmação.
          </p>
          {account.viaLink && (
            <p className="lockHint">
              O envio gratuito integrado está restrito aos e-mails da equipe do projeto no Supabase.
            </p>
          )}
        </>
      )}
      <form className="stack" onSubmit={submit}>
        {create ? (
          <EmailField value={email} set={setEmail} />
        ) : reset ? (
          <>
            <h2>Redefinir senha</h2>
            {mode === "email" ? (
              <Instructions account={account} />
            ) : (
              <p>
                {mode === "push"
                  ? "Confira o aparelho autorizado. O código vale por 10 minutos."
                  : mode === "totp"
                    ? "Digite o código atual do autenticador."
                    : "Use o último código de reserva que você guardou."}
              </p>
            )}
            {blocked && remaining > 0 && (
              <div className="lockWarning">
                {timer}
                <p>
                  O código correto e uma nova senha liberam a conta. Um erro no código soma 10 minutos ao
                  bloqueio.
                </p>
              </div>
            )}
            <CodeField code={code} set={setCode} />
            {mode === "email" && (
              <>
                {resent && (
                  <p className="success" role="status">
                    Confira o e-mail mais recente.
                  </p>
                )}
                <button type="button" className="textBtn" onClick={emailCode} disabled={busy || wait > 0}>
                  {wait ? "Reenviar código em " + wait + "s" : "Reenviar código"}
                </button>
              </>
            )}
            {mode === "push" && (
              <button className="textBtn" type="button" disabled={busy} onClick={send}>
                Reenviar código
              </button>
            )}
          </>
        ) : (
          <>
            <h1>Acesse sua conta</h1>
            <p>
              {firstVisit || account.emailVerified
                ? "Entre com seu e-mail e senha para acompanhar suas despesas."
                : "Use sua senha atual. Depois, confirme o e-mail em Ajustes."}
            </p>
            {(account.emailVerified || firstVisit) && <EmailField value={email} set={setEmail} />}
          </>
        )}
        <Password value={pass} setValue={setPass} fresh={fresh} />
        {fresh && (
          <>
            <div className="requirements">
              {requirements.map(([label, test]) => (
                <span key={label} className={test(pass) ? "met" : ""}>
                  <Check size={14} />
                  {label}
                </span>
              ))}
            </div>
            <Password value={again} setValue={setAgain} fresh confirm />
          </>
        )}
        {create && (
          <label className="agree">
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              Li os{" "}
              <button type="button" onClick={legal} className="textBtn">
                termos de uso e privacidade
              </button>{" "}
              e concordo em não inserir dados sensíveis ou bancários.
            </span>
          </label>
        )}
        <Note error={error} />
        <Button type="submit" disabled={busy} kind="primary">
          {busy
            ? "Aguarde…"
            : create
              ? "Criar conta"
              : reset
                ? blocked && remaining
                  ? "Redefinir senha e desbloquear"
                  : "Salvar nova senha"
                : "Entrar"}
        </Button>
        {!create && (
          <button
            className="textBtn"
            disabled={busy}
            type="button"
            onClick={() => (reset ? go("login") : go("choose"))}
          >
            {reset
              ? blocked && remaining
                ? "Voltar ao contador"
                : "Voltar ao login"
              : "Esqueci minha senha"}
          </button>
        )}
        {firstVisit && !reset && (
          <div className="switchAccess">
            <span>{create ? "Já tem uma conta?" : "Não tem uma conta?"}</span>
            <button
              type="button"
              className="textBtn"
              disabled={busy}
              onClick={() => go(create ? "login" : "signup")}
            >
              {create ? "Entrar" : "Criar conta"}
            </button>
          </div>
        )}
        {reset && !blocked && (
          <button type="button" className="textBtn" disabled={busy} onClick={() => go("choose")}>
            Usar outro método
          </button>
        )}
        {!reset &&
          (account.canResume ? (
            <a className="previewBtn" href="/">
              Continuar na sessão aberta
            </a>
          ) : (
            exampleButton
          ))}
      </form>
    </div>
  );
}
export function LockScreen({
  children,
  cookies,
  privacy,
  theme,
}: {
  children: React.ReactNode;
  cookies: () => void;
  privacy: () => void;
  theme: React.ReactNode;
}) {
  return (
    <main className="lockScreen">
      <svg className="silk" viewBox="0 0 1440 610" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="violet" x1="0" y1="0.4" x2="0.9" y2="0.75">
            <stop stopColor="#9265ff" />
            <stop offset=".38" stopColor="#c4a5ff" />
            <stop offset=".68" stopColor="#9473ff" />
            <stop offset="1" stopColor="#ac91ff" />
          </linearGradient>
          <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="white" stopOpacity=".85" />
            <stop offset=".8" stopColor="#a382f4" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <path
          d="M-40 160C205 35 562 586 905 329S1200 25 1520 35V640H-40Z"
          fill="url(#violet)"
          opacity=".28"
        />
        <path
          d="M-100 110 C362 143 362 550 857 380S1260 140 1540 175 V700H-100Z"
          fill="url(#shine)"
          opacity=".66"
        />
        <path
          d="M-100 258 C240 55 395 503 801 385S1090 95 1580 226V700H-100Z"
          fill="url(#violet)"
          opacity=".32"
        />
        {Array.from({ length: 31 }, (_, i) => (
          <path
            key={i}
            d={`M-110 ${144 + i * 6} C260 ${52 + i * 4} 412 ${560 + i} 790 ${410 - i * 2} S1170 ${68 - i * 3} 1550 ${99 + i * 8}`}
            fill="none"
            stroke="#fff"
            strokeOpacity={0.37 - i * 0.008}
            strokeWidth="1.2"
          />
        ))}
        <path
          d="M-30 283C280 205 493 640 943 417S1193 226 1510 245 V700H-30Z"
          fill="url(#shine)"
          opacity=".52"
        />
      </svg>
      <header>
        <Brand />
        {theme}
      </header>
      <div className="lockedCard panel">
        <span className="seal">
          <LockKeyhole />
        </span>
        {children}
      </div>
      <footer>
        <button className="textBtn" onClick={privacy}>
          Privacidade e termos
        </button>
        <button className="textBtn" onClick={cookies}>
          Cookies
        </button>
      </footer>
    </main>
  );
}
export async function registerDevice(key: string, call: Call) {
  if (!key || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    throw new Error(
      "Notificações indisponíveis. No iPhone, adicione o site à tela de início e abra pelo ícone. Você também pode usar o autenticador.",
    );
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error("Permita notificações no navegador ou use o autenticador.");
  await navigator.serviceWorker.register("/sw.js");
  const sw = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              "Não foi possível ativar as notificações neste navegador. Use o autenticador ou o código de reserva.",
            ),
          ),
        12000,
      ),
    ),
  ]);
  const sub =
    (await sw.pushManager.getSubscription()) ||
    (await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  await call("push", { subscription: sub.toJSON() });
}
export function Backup({
  value,
  close,
  account,
  call,
}: {
  value: string;
  close: () => void;
  account: Access;
  call: Call;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false);
  return (
    <Modal title="Código de reserva" close={close} busy={busy}>
      <div className="stack">
        <p>
          {account.activated
            ? "E-mail confirmado e conta ativada. Guarde o código e entre com seu e-mail e senha. "
            : account.unlocked
              ? "Senha atualizada e acesso desbloqueado. Entre novamente com a nova senha. "
              : account.changed
                ? "Sua senha foi atualizada. Entre novamente depois de guardar o novo código. "
                : ""}
          Guarde este código de uso único em um lugar seguro. Ele permite recuperar a senha e só aparece
          agora.
        </p>
        <div className="backup">
          <strong className="code">{value}</strong>
          <button
            className="iconBtn"
            aria-label="Copiar código"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(value);
                setCopied(true);
              } catch {
                setError("Selecione o código e copie manualmente.");
              }
            }}
          >
            {copied ? <Check /> : <Copy />}
          </button>
        </div>
        {account.state === "open" && !account.push && (
          <>
            <p>
              Para receber um código de seis dígitos quando esquecer a senha, ative as notificações em um
              aparelho de confiança.
            </p>
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await registerDevice(account.publicKey!, call);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Bell />
              Ativar notificações
            </Button>
          </>
        )}
        {account.push && (
          <p className="success">
            <Check /> Notificações de recuperação ativadas.
          </p>
        )}
        <Note error={error} />
        <Button kind="primary" disabled={busy} onClick={close}>
          Guardei o código
        </Button>
      </div>
    </Modal>
  );
}
export function Security({ account, call, logout }: { account: Access; call: Call; logout: () => void }) {
  const [qr, setQr] = useState(""),
    [secret, setSecret] = useState(""),
    [code, setCode] = useState(""),
    [result, setResult] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [renew, setRenew] = useState(false);
  async function act(fn: () => Promise<unknown>, success = "") {
    setErr("");
    setResult("");
    setBusy(true);
    try {
      await fn();
      setResult(success);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="panel setting stack">
      <h2>
        <ShieldCheck /> Acesso e recuperação
      </h2>
      <p>
        Três erros de senha bloqueiam o acesso por 10 minutos. Com o e-mail confirmado, você pode redefinir a
        senha durante esse período. Um código errado soma 10 minutos ao tempo restante e suspende a
        recuperação.
      </p>
      <h3>Recuperação por e-mail</h3>
      <p>
        E-mail confirmado <strong className="mailAddress">{account.maskedEmail}</strong>
      </p>
      <h3>Notificação de recuperação</h3>
      <p>
        {account.push
          ? "O último aparelho autorizado recebe o código de seis dígitos. Autorizar outro substitui o atual."
          : "Ative em um aparelho de confiança para receber o código ao usar “Esqueci minha senha”. No iPhone, abra o site pela tela de início."}
      </p>
      <Button
        disabled={busy}
        onClick={() => act(() => registerDevice(account.publicKey!, call), "Aparelho autorizado.")}
      >
        <Bell />
        {account.push ? "Autorizar este aparelho" : "Ativar notificações"}
      </Button>
      {account.push && (
        <button
          disabled={busy}
          className="textBtn"
          onClick={() => act(() => call("push", { subscription: null }), "Envio desativado.")}
        >
          Desativar notificações
        </button>
      )}
      <h3>Aplicativo autenticador</h3>
      <p>
        {account.totp
          ? "Autenticador vinculado. Uma nova configuração substitui a anterior depois da confirmação."
          : "Use códigos temporários mesmo sem receber notificações."}
      </p>
      {!qr ? (
        <Button
          disabled={busy}
          onClick={() =>
            act(async () => {
              const res = await call("startAuthenticator");
              const QR = await import("qrcode");
              setQr(await QR.toDataURL(res.uri!, { width: 210, margin: 2 }));
              setSecret(res.secret!);
            })
          }
        >
          <QrCode />
          {account.totp ? "Trocar autenticador" : "Configurar autenticador"}
        </Button>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            act(async () => {
              await call("confirmAuthenticator", { code });
              setQr("");
              setCode("");
              setSecret("");
            }, "Autenticador vinculado.");
          }}
        >
          <p>Escaneie o QR ou digite a chave no seu autenticador. Não compartilhe essa chave.</p>
          <img src={qr} width="210" height="210" alt="QR de configuração" className="qr" />
          <code>{secret}</code>
          <CodeField code={code} set={setCode} />
          <Button kind="primary" type="submit" disabled={busy}>
            Confirmar código
          </Button>
          <button
            type="button"
            className="textBtn"
            onClick={() => {
              setQr("");
              setSecret("");
              setCode("");
            }}
          >
            Cancelar
          </button>
        </form>
      )}
      <Note error={err} />
      {result && <p className="success">{result}</p>}
      <Button disabled={busy} onClick={() => setRenew(true)}>
        <KeyRound />
        Novo código de reserva
      </Button>
      <Button onClick={logout}>
        <LogOut />
        Sair do Saldo em Dia
      </Button>
      {renew && (
        <Modal title="Gerar novo código?" close={() => setRenew(false)}>
          <div className="stack">
            <p>O código de reserva anterior deixará de funcionar.</p>
            <Button
              kind="primary"
              onClick={() => {
                setRenew(false);
                act(() => call("renewBackup"));
              }}
            >
              Gerar código
            </Button>
          </div>
        </Modal>
      )}
    </article>
  );
}
