"use client";
import { useState, useEffect, useLayoutEffect, useMemo, useId, useRef } from "react";
import {
  Mail,
  Bell,
  LockKeyhole,
  PlayCircle,
  Play,
  Pause,
  Eye,
  EyeOff,
  ShieldCheck,
  Check,
  Circle,
  KeyRound,
  Smartphone,
  Copy,
  ShieldAlert,
  QrCode,
  LogOut,
  ChevronRight,
} from "lucide-react";
import {
  requirements,
  passwordProblem,
  InputError,
  codeProblem,
  emailProblem,
  type Access,
} from "@/lib/ledger";
import { protectedActions } from "@/lib/captcha";
import { captchaToken } from "./captcha";
import { emailAddress } from "@/lib/mail";
import { AppFooter } from "./footer";
import { NewYearGreeting } from "./new-year";
import { Button, Note, Modal, Brand } from "./ui";

const tryAgain = "Não conseguimos concluir agora. Aguarde um pouco e tente de novo.";
export function friendlyError(error: unknown, fallback = tryAgain) {
  return error instanceof InputError ? error.message : fallback;
}
export type Call = (action: string, fields?: Record<string, unknown>) => Promise<Access>;
let captchaKey="";
export async function request(
  action = "",
  fields: Record<string, unknown> = {},
  loginOnly = false,
): Promise<Access> {
  let res: Response;
  if(captchaKey&&protectedActions.has(action))fields={...fields,captchaToken:await captchaToken(captchaKey,action)};
  try {
    res = await fetch(
      loginOnly ? "/api/lume?view=login" : "/api/lume",
      action
        ? {
            method: "POST",
            headers: { "content-type": "application/json", "x-lume": "1", ...(action === "restoreBackup" ? {"x-lume-backup":"1"} : {}), ...(action==="change"&&(fields.change as {op?:string}|undefined)?.op==="importRows"?{"x-lume-import":"1"}:{}) },
            body: JSON.stringify({ action, ...fields }),
            cache: "no-store",
          }
        : { cache: "no-store" },
    );
  } catch {
    throw new InputError("Verifique sua conexão com a internet e tente de novo.");
  }
  const result: Access | null = res.headers.get("content-type")?.includes("application/json")
    ? await res.json().catch(() => null)
    : null;
  if (!result || typeof result !== "object" || Array.isArray(result)) throw new InputError(tryAgain);
  if(typeof result.captchaSiteKey==="string")captchaKey=result.captchaSiteKey;
  // Só os avisos escritos pelo aplicativo podem chegar à tela.
  if (!res.ok || result.error) {
    const message =
      result.feedback === true && typeof result.error === "string" && result.error
        ? result.error
        : res.status === 429
          ? "Muitas tentativas. Espere alguns minutos e tente de novo."
          : tryAgain;
    if (!result.feedback || !result.state) throw new InputError(message);
    return { ...result, error: message };
  }
  if (!action && !result.state) throw new InputError(tryAgain);
  return result;
}
function Password({
  value,
  setValue,
  fresh = false,
  confirm = false,
  forgot,
  busy,
}: {
  value: string;
  setValue: (v: string) => void;
  fresh?: boolean;
  confirm?: boolean;
  forgot?: () => void;
  busy?: boolean;
}) {
  const inputId = useId();
  const [visible, setVisible] = useState(false);
  const [caps, setCaps] = useState(false);
  function checkCaps(event: React.KeyboardEvent<HTMLInputElement>) {
    setCaps(event.getModifierState("CapsLock"));
  }
  return (
    <div className="field passwordField">
      <label className="p-label" htmlFor={inputId}>
        {confirm ? "Confirme a senha" : fresh ? "Nova senha" : "Senha"}
        <small className="capsHint" role="status">
          {caps && "Caps Lock ativo"}
        </small>
      </label>
      <span className="pw">
        <input
          id={inputId}
          className="p-field p-field-touch"
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          onBlur={() => setCaps(false)}
          name={confirm ? "confirmPassword" : "password"}
          type={visible ? "text" : "password"}
          placeholder={confirm ? "Repita a senha" : fresh ? "Pelo menos 12 caracteres" : "Digite sua senha"}
          required
          autoComplete={fresh ? "new-password" : "current-password"}
          aria-describedby={fresh && !confirm ? "password-rules" : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          type="button"
          className="p-button p-button-borderless p-button-icon-only iconBtn"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
      {forgot && (
        <button
          className="p-button p-button-borderless textBtn forgotLink"
          disabled={busy}
          type="button"
          onClick={forgot}
        >
          Esqueci minha senha
        </button>
      )}
    </div>
  );
}
function CodeField({ code, set }: { code: string; set: (v: string) => void }) {
  return (
    <label className="p-label field">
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
  const field = useRef<HTMLInputElement>(null);
  const id = useId();
  const [touched, setTouched] = useState(false);
  const valid = !!emailAddress(value);
  const incomplete = touched && !!value && !valid;
  return (
    <div className="field emailField">
      <label className="p-label" htmlFor={id}>
        E-mail
        <span className="emailHint" role="status" id={id + "-hint"}>
          {incomplete ? "Confira o endereço" : valid ? <Check size={16} aria-label="Formato válido" /> : null}
        </span>
      </label>
      <span className="p-field-touch-row">
        <input
          id={id}
          ref={field}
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
          aria-invalid={incomplete || undefined}
          aria-describedby={incomplete ? id + "-hint" : undefined}
          onBlur={() => setTouched(true)}
          onChange={(e) => {
            setTouched(false);
            set(e.target.value);
          }}
        />
        <button
          type="button"
          className="p-field-touch-clear"
          aria-label="Limpar e-mail"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            set("");
            setTouched(false);
            field.current?.focus();
          }}
        />
      </span>
    </div>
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

function Instructions({ account, recovery = false }: { account: Access; recovery?: boolean }) {
  return (
    <div className="deliverySteps">
      <p>
        Confira a caixa de entrada
        {account.maskedEmail && (
          <>
            {" "}
            de <strong className="mailAddress">{account.maskedEmail}</strong>
          </>
        )}{" "}
        e a pasta de spam.
      </p>
      {account.viaLink ? (
        <ol>
          <li>
            Abra o link do e-mail neste mesmo navegador.
            {!recovery && (
              <>
                {" "}
                Ele pode aparecer como <strong lang="en">Confirm email address</strong>.
              </>
            )}
          </li>
          <li>Copie os seis números que aparecerem no Saldo em Dia e cole aqui.</li>
        </ol>
      ) : (
        <p>Copie o código de seis dígitos do e-mail e cole aqui.</p>
      )}
      <small>Você tem 10 minutos a partir do pedido.</small>
    </div>
  );
}
function Activate({ account, call }: { account: Access; call: Call }) {
  const [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false);
  const wait = useCountdown(account.resendAt);
  async function act(action: string) {
    if (action === "activate" && code.length !== 6) {
      setSent(false);
      setError(codeProblem);
      return;
    }
    setBusy(true);
    setError("");
    setSent(false);
    try {
      await call(action, { code });
      setSent(action === "resendActivation");
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setCode("");
      setBusy(false);
    }
  }
  return (
    <form
      noValidate
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) act("activate");
      }}
    >
      <h1>Confirme seu e-mail</h1>
      <Instructions account={account} />
      <CodeField
        code={code}
        set={(v) => {
          setError("");
          setCode(v);
        }}
      />
      <Note error={error} success={sent ? "Confira a mensagem mais recente para ativar a conta." : ""} />
      <Button type="submit" kind="primary" disabled={busy}>
        {busy ? "Aguarde…" : "Ativar minha conta"}
      </Button>
      <button
        className="p-button p-button-borderless textBtn"
        type="button"
        disabled={busy || !!wait}
        onClick={() => act("resendActivation")}
      >
        {wait ? "Reenviar em " + wait + "s" : "Reenviar e-mail"}
      </button>
      <button
        className="p-button p-button-borderless textBtn"
        type="button"
        disabled={busy}
        onClick={() => act("logout")}
      >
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
    [agreed, setAgreed] = useState(false),
    [checkPassword, setCheckPassword] = useState(false);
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
    setCheckPassword(false);
    modeSet(m);
  }
  function changeEmail(value: string) {
    setEmail(value);
    setError("");
  }
  function hasEmail() {
    if (emailAddress(email)) return true;
    setError(emailProblem);
    return false;
  }
  async function emailCode() {
    if (busy) return;
    if (mode === "choose" && !blocked && !hasEmail()) return;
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
    setResent(false);
    try {
      await call("requestEmail", { email: blocked ? "" : email });
      if (mode === "email") {
        setCode("");
        setResent(true);
      } else go("email");
    } catch (e) {
      if (mode === "login" && !blocked) go("choose");
      setError(friendlyError(e));
    } finally {
      busySet(false);
    }
  }
  async function send() {
    if (mode === "choose" && !hasEmail()) return;
    busySet(true);
    setError("");
    try {
      await call("requestCode", { email });
      go("push");
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      busySet(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (blocked && (!account.recoverable || mode !== "email"))) return;
    setResent(false);
    if (!reset && (create || account.emailVerified || firstVisit) && !hasEmail()) return;
    if (reset && code.length !== 6) {
      setError(codeProblem);
      return;
    }
    if (fresh && passwordProblem(pass)) {
      setError("");
      setCheckPassword(true);
      return;
    }
    if (!pass) {
      setError("Digite sua senha para entrar.");
      return;
    }
    if (fresh && again !== pass) {
      setError(
        again
          ? "As senhas estão diferentes. Repita a mesma senha nos dois campos."
          : "Repita a nova senha para confirmar.",
      );
      return;
    }
    if (create && !agreed) {
      setError("Leia os termos de uso e privacidade e marque a caixa se estiver de acordo.");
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
      setError(friendlyError(e));
      if (reset) setCode("");
      else if (!create) setPass("");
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
        <Note error={error} />
        {account.recoverable && (
          <>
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
          className="p-button p-button-borderless textBtn"
          onClick={() => call("logout").catch((e) => setError(friendlyError(e)))}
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
  if (account.state === "mfa") return <MfaForm account={account} call={call} />;
  if (mode === "choose")
    return (
      <form
        noValidate
        onChange={() => setError("")}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          emailCode();
        }}
      >
        <h1>Recuperar senha</h1>
        <p>Digite o e-mail que você usou para criar a conta.</p>
        <EmailField value={email} set={changeEmail} />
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
            <Button disabled={!email || busy} type="button" onClick={() => hasEmail() && go("totp")}>
              <Smartphone />
              Usar autenticador
            </Button>
            <Button disabled={!email || busy} type="button" onClick={() => hasEmail() && go("backup")}>
              <KeyRound />
              Código de reserva
            </Button>
          </div>
        </details>
        <button type="button" className="p-button p-button-borderless textBtn" onClick={() => go("login")}>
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
              ? "Para ativar a conta, abra o link que chegará por e-mail e copie o código que aparecer na tela."
              : "Para ativar a conta, digite o código de seis dígitos que chegará por e-mail."}
          </p>
        </>
      )}
      <form
        className={"stack " + (create ? "registerForm" : reset ? "resetForm" : "signInForm")}
        noValidate
        onChange={() => setError("")}
        onSubmit={submit}
        aria-busy={busy}
      >
        {create ? (
          <EmailField value={email} set={changeEmail} />
        ) : reset ? (
          <>
            <h2>Redefinir senha</h2>
            {mode === "email" ? (
              <Instructions account={account} recovery />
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
            <CodeField
              code={code}
              set={(v) => {
                setCode(v);
                setError("");
              }}
            />
            {mode === "email" && (
              <>
                {resent && !error && <Note success="Use a mensagem mais recente para redefinir sua senha." />}
                <button
                  type="button"
                  className="p-button p-button-borderless textBtn"
                  onClick={emailCode}
                  disabled={busy || wait > 0}
                >
                  {wait ? "Reenviar código em " + wait + "s" : "Reenviar código"}
                </button>
              </>
            )}
            {mode === "push" && (
              <button
                className="p-button p-button-borderless textBtn"
                type="button"
                disabled={busy}
                onClick={send}
              >
                Reenviar código
              </button>
            )}
          </>
        ) : (
          <>
            <h1>Acesse sua conta</h1>
            <p className={firstVisit || account.emailVerified ? "signInIntro" : undefined}>
              {firstVisit || account.emailVerified
                ? "Entre para acompanhar suas despesas."
                : "Use sua senha atual. Depois, confirme o e-mail em Ajustes."}
            </p>
            {(account.emailVerified || firstVisit) && <EmailField value={email} set={changeEmail} />}
          </>
        )}
        <Password
          value={pass}
          setValue={setPass}
          fresh={fresh}
          busy={busy}
          forgot={fresh ? undefined : () => go("choose")}
        />
        {fresh && (
          <>
            <div className="requirements" id="password-rules">
              {requirements.map(([label, test]) => (
                <span key={label} className={test(pass) ? "met" : "missing"}>
                  {test(pass) ? (
                    <Check size={14} aria-label="Atendido" />
                  ) : (
                    <Circle size={14} aria-label="Falta" />
                  )}
                  {label}
                </span>
              ))}
            </div>
            <Password value={again} setValue={setAgain} fresh confirm />
          </>
        )}
        {create && (
          <label className="p-checkbox agree">
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span />
            <span>
              Li os{" "}
              <button type="button" onClick={legal} className="p-button p-button-borderless textBtn">
                termos de uso e privacidade
              </button>{" "}
              e concordo em não inserir dados sensíveis ou bancários.
            </span>
          </label>
        )}
        <Note error={error || (checkPassword && fresh ? passwordProblem(pass) : "")} />
        <Button type="submit" disabled={busy} kind="primary">
          {busy && <span className="p-spinner p-spinner-touch p-spinner-touch-small" aria-hidden="true" />}
          {busy
            ? fresh
              ? "Aguarde…"
              : "Entrando…"
            : create
              ? "Criar conta"
              : reset
                ? blocked && remaining
                  ? "Redefinir senha e desbloquear"
                  : "Salvar nova senha"
                : "Entrar"}
        </Button>
        {reset && (
          <button
            className="p-button p-button-borderless textBtn"
            disabled={busy}
            type="button"
            onClick={() => go("login")}
          >
            {blocked && remaining ? "Voltar ao contador" : "Voltar ao login"}
          </button>
        )}
        {firstVisit&&!reset&&account.googleEnabled&&<SocialButtons providers={account.providers??["google"]} call={call} legal={legal} disabled={busy}/>}
        {firstVisit && !reset && (
          <div className="switchAccess">
            <span>{create ? "Já tem uma conta?" : "Não tem uma conta?"}</span>
            <button
              type="button"
              className="p-button p-button-borderless textBtn"
              disabled={busy}
              onClick={() => go(create ? "login" : "signup")}
            >
              {create ? "Entrar" : "Criar conta"}
            </button>
          </div>
        )}
        {reset && !blocked && (
          <button
            type="button"
            className="p-button p-button-borderless textBtn"
            disabled={busy}
            onClick={() => go("choose")}
          >
            Usar outro método
          </button>
        )}
        {!fresh &&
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
const socialNames={google:"Google",discord:"Discord",github:"GitHub",facebook:"Facebook",linkedin:"LinkedIn"};
const socialOrder=["google","discord","github","facebook","linkedin"] as const;
type SocialProvider=keyof typeof socialNames;
function SocialButtons({providers,call,legal,disabled}:{providers:SocialProvider[];call:Call;legal:()=>void;disabled:boolean}){
 const [selected,select]=useState<SocialProvider|null>(null);
 const [agree,setAgree]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function start(){
  if(!selected||!agree||busy)return;
  setBusy(true);
  try{
   const result=await call("oauthStart",{agreed:true,provider:selected});
   if(!result.oauthURL)throw new InputError("Não foi possível iniciar o acesso. Tente novamente.");
   try{sessionStorage.removeItem("saldo-link-return");}catch{}
   window.location.assign(result.oauthURL);
  }catch(e){setError(friendlyError(e));setBusy(false);}
 }
 return <div className="socialAccess" role="group" aria-label="Continuar com">
  <span aria-hidden="true">Continuar com</span>
  <div className="socialRow">{socialOrder.filter(p=>providers.includes(p)).map(p=>
   <Button key={p} className={"socialIcon "+p} title={socialNames[p]} aria-label={"Continuar com "+socialNames[p]} disabled={disabled}
    onClick={()=>{select(p);setAgree(false);setError("");}}>
    <img src={"/"+p+"-mark."+(p==="google"?"png":"svg")} width={22} height={22} alt=""/>
   </Button>)}</div>
  {selected&&<Modal title={"Entrar com "+socialNames[selected]} busy={busy} close={()=>select(null)}>
   <div className="stack">
    <p>{selected==="google"?"Use sua conta Gmail.":selected==="facebook"?"Por segurança, vincule o Facebook antes do primeiro acesso por ele.":"Use uma conta com e-mail principal verificado."} Se você já tem uma conta, entre primeiro com sua senha e vincule este acesso em Ajustes → Perfil, para usar os mesmos lançamentos.</p>
    <button type="button" className="p-button p-button-borderless textBtn" onClick={legal}>Ler termos de uso e privacidade</button>
    <label className="p-checkbox"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/><span/> Aceito os termos e não vou inserir dados sensíveis.</label>
    <Note error={error}/>
    <Button kind="primary" disabled={!agree||busy} onClick={start}>{busy?"Aguarde…":"Entrar com "+socialNames[selected]}</Button>
   </div>
  </Modal>}
 </div>;
}
export function LinkedAccounts({account,call}:{account:Access;call:Call}){
 const [selected,select]=useState<SocialProvider|null>(null),[password,setPassword]=useState(""),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [unlink,setUnlink]=useState(false),[success,setSuccess]=useState("");
 const providers=account.providers??[];
 const linked=account.linkedProviders??[];
 async function start(e:React.FormEvent){
  e.preventDefault();if(!selected||busy)return;
  setBusy(true);setError("");
  try{
   if(unlink){
    await call("unlinkSocial",{provider:selected,password,code});
    setSuccess(socialNames[selected]+" desvinculado. As outras sessões foram encerradas.");
    select(null);setPassword("");setCode("");setBusy(false);return;
   }
   const res=await call("linkStart",{provider:selected,password,code});
   if(!res.oauthURL)throw new InputError("Não foi possível iniciar o vínculo. Tente novamente.");
   try{sessionStorage.setItem("saldo-link-return","1");}catch{}
   window.location.assign(res.oauthURL);
  }catch(e){setError(friendlyError(e));setBusy(false);}
 }
 return <article className="panel setting stack linkedAccounts">
  <h2><ShieldCheck/> Perfil · Contas vinculadas</h2>
  {account.maskedEmail&&<p className="helper">Conta principal: <strong>{account.maskedEmail}</strong></p>}
  <ul className="p-list p-list-touch p-list-inset linkedAccountList" aria-label="Contas sociais">
   {socialOrder.filter(p=>providers.includes(p)||linked.includes(p)||p==="google"||p==="discord"||p==="github").map(p=>{
    const connected=linked.includes(p);
    const available=providers.includes(p);
    const disabled=!!account.googleOnly||(!connected&&!available);
    const status=connected?"Vinculada":available?"Não vinculada":"Indisponível";
    const action=connected?"Desvincular":"Vincular";
    return <li key={p} className="p-list-row linkedProvider">
     <button type="button" className="p-button p-button-touch p-button-borderless linkedProviderAction" disabled={disabled}
      aria-label={action+" "+socialNames[p]} aria-haspopup="dialog"
      onClick={()=>{select(p);setUnlink(connected);setPassword("");setCode("");setError("");setSuccess("");}}>
      <span className="p-list-icon"><img src={"/"+p+"-mark."+(p==="google"?"png":"svg")} alt="" className={"providerMark "+p}/></span>
      <span className="p-list-label">
       <span className="p-list-title">{socialNames[p]}</span>
       <span className="p-list-subtitle linkedProviderStatus" data-connected={connected}>{connected&&<Check size={13} aria-hidden="true"/>}{status}</span>
      </span>
      {!disabled&&<><span className="p-list-detail linkedProviderDetail">{connected?"Gerenciar":"Vincular"}</span><ChevronRight className="p-list-chevron" size={16} aria-hidden="true"/></>}
     </button>
    </li>;
   })}
  </ul>
  <p className="p-list-touch-footer linkedAccountsHint">{account.googleOnly?"Crie primeiro uma senha de segurança na seção Acesso e recuperação.":"As contas vinculadas dão acesso aos mesmos lançamentos. Selecione uma conta para gerenciar o vínculo."}</p>
  <Note success={success}/>
  {selected&&<Modal title={(unlink?"Desvincular ":"Vincular ")+socialNames[selected]} busy={busy} close={()=>{select(null);setPassword("");setCode("");}}>
   <form className="stack" onSubmit={start}>
    <p>{unlink?"Este acesso deixará de funcionar até você vinculá-lo novamente. Os lançamentos serão preservados e as outras sessões encerradas. Confirme sua senha e, se ativo, o autenticador.":"Confirme sua senha atual e escolha a conta que deseja vincular. Nenhum lançamento será apagado ou movido."}</p>
    <Password value={password} setValue={setPassword} busy={busy}/>
    {account.mfaEnabled&&<CodeField code={code} set={setCode}/>}
    <Note error={error}/>
    <Button kind={unlink?"danger":"primary"} type="submit" disabled={busy||!password||(account.mfaEnabled&&code.length!==6)}>{busy?"Aguarde…":unlink?"Confirmar e desvincular":"Confirmar e vincular"}</Button>
   </form>
  </Modal>}
 </article>;
}
function GooglePassword({call}:{call:Call}){
 const [pass,setPass]=useState(""),[again,setAgain]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 return <div className="stack"><p>Para alterar a segurança, restaurar backups ou excluir sua conta, crie uma senha de segurança. Faça isso até cinco minutos após entrar com a conta vinculada.</p><Password value={pass} setValue={setPass} fresh busy={busy}/><Password value={again} setValue={setAgain} fresh confirm busy={busy}/><Note error={error}/><Button disabled={busy} kind="primary" onClick={async()=>{const problem=passwordProblem(pass)|| (pass!==again?"As senhas não conferem.":"");if(problem){setError(problem);return;}setBusy(true);try{await call("setGooglePassword",{password:pass});}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}}>Criar senha de segurança</Button></div>;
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
  const [paused, setPaused] = useState(false);
  const screenRef = useRef<HTMLElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  // As duas imagens são estáticas. Calculamos apenas o recorte do vidro quando
  // o formulário muda de tamanho; não há leitura de layout a cada quadro.
  useLayoutEffect(() => {
    const screen = screenRef.current, card = glassRef.current;
    if (!screen || !card) return;
    let mounted = true;
    const sync = () => {
      const body = screen.getBoundingClientRect(), box = card.getBoundingClientRect();
      if (!body.width || !body.height) return;
      screen.style.setProperty("--frost-left", Math.max(0, box.left - body.left) + "px");
      screen.style.setProperty("--frost-right", Math.max(0, body.right - box.right) + "px");
      screen.style.setProperty("--frost-top", Math.max(0, box.top - body.top) + "px");
      screen.style.setProperty("--frost-bottom", Math.max(0, body.bottom - box.bottom) + "px");
    };
    sync();
    // Só troque o recorte depois de ambas as imagens estarem prontas.
    // Isso evita um quadro vazio no vidro durante o primeiro carregamento.
    const images = [...screen.querySelectorAll<HTMLImageElement>(".waveArtwork")];
    const decode = (img: HTMLImageElement) =>
      typeof img.decode === "function" ? img.decode() : new Promise<void>((resolve, reject) => {
        if (img.complete) {
          if (img.naturalWidth) resolve();
          else reject();
        } else {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => reject(), { once: true });
        }
      });
    Promise.all(images.map(decode)).then(() => {
      if (!mounted) return;
      sync();
      screen.dataset.frostReady = "true";
    }).catch(() => { /* Mantém o fundo estático sem recorte se uma imagem falhar. */ });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    observer?.observe(screen);
    observer?.observe(card);
    screen.querySelectorAll(":scope > header, :scope > footer").forEach((el) => observer?.observe(el));
    window.addEventListener("resize", sync);
    return () => {
      mounted = false;
      observer?.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, []);
  const motionLabel = paused ? "Animar ondas" : "Pausar ondas";
  return (
    <main className="lockScreen" ref={screenRef} data-paused={paused}>
      <div className="silk" aria-hidden="true">
        <div className="silkLayer silkClear">
          <img className="waveArtwork" src="/login-waves.svg" alt="" draggable={false} />
        </div>
        <div className="silkLayer silkFrost">
          <img className="waveArtwork" src="/login-waves-frost.svg" alt="" draggable={false} />
        </div>
      </div>
      <header>
        <div className="brandVersion">
          <Brand />
        </div>
        <div className="p-nav-bar__group accessTools">
          <button
            type="button"
            className="p-nav-bar__button iconBtn motionControl"
            title={motionLabel}
            aria-label={motionLabel}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
          {theme}
        </div>
      </header>
      <div className="lockScreenCenter">
        <NewYearGreeting />
        <div className="lockedCard panel" ref={glassRef}>
          <span className="seal" aria-hidden="true">
            <LockKeyhole />
            <Mail />
          </span>
          {children}
        </div>
      </div>
      <AppFooter privacy={privacy} cookies={cookies} login />
    </main>
  );
}
export async function registerDevice(key: string, call: Call, action="push") {
  if (!key || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    throw new InputError(
      "Notificações indisponíveis. No iPhone, adicione o site à tela de início e abra pelo ícone. Você também pode usar o autenticador.",
    );
  if ((await Notification.requestPermission()) !== "granted")
    throw new InputError("Permita notificações no navegador ou use o autenticador.");
  await navigator.serviceWorker.register("/sw.js");
  const sw = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new InputError(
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
  await call(action, { subscription: sub.toJSON() });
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
        <Note
          success={
            account.activated
              ? "Conta ativada! Você já pode entrar com seu e-mail e senha."
              : account.unlocked
                ? "Sua senha foi alterada e o acesso está liberado. Entre com a nova senha."
                : account.changed
                  ? "Senha alterada! Entre com a nova senha."
                  : "Seu novo código de reserva está pronto."
          }
        />
        <p>
          Guarde este código em um lugar seguro. Ele aparece só agora e permite recuperar a senha uma vez.
        </p>
        <div className="backup">
          <strong className="code">{value}</strong>
          <button
            className="p-button p-button-borderless p-button-icon-only iconBtn"
            aria-label="Copiar código"
            onClick={async () => {
              try {
                setError("");
                setCopied(false);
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
        {copied && <Note success="Código copiado. Guarde-o em um lugar seguro." />}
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
                  setError(friendlyError(e));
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
        {account.push && <Note success="Notificações de recuperação ativadas." />}
        <Note error={error} />
        <Button kind="primary" disabled={busy} onClick={close}>
          Guardei o código
        </Button>
      </div>
    </Modal>
  );
}
function MfaForm({ account, call }: { account: Access; call: Call }) {
  const [code, setCode] = useState(""), [backup, useBackup] = useState(false),
    [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const offset = useMemo(() => account.serverTime ? Date.now() - account.serverTime : 0, [account.serverTime]);
  const remaining = useCountdown((account.mfaExpires || 0) + offset);
  return (
    <form className="stack" noValidate aria-busy={busy} onSubmit={async e => {
      e.preventDefault();
      if (busy || !remaining) return;
      if (code.length !== 6) return setError(codeProblem);
      setBusy(true); setError("");
      try { await call("verifyMfa", { code, method: backup ? "backup" : "totp" }); }
      catch (e) { setError(friendlyError(e)); setCode(""); }
      finally { setBusy(false); }
    }}>
      <h1>Confirme seu acesso</h1>
      <p>{backup ? "Digite o código de reserva que você guardou." : "Abra seu aplicativo autenticador e informe o código atual."}</p>
      <p className="helper">{account.maskedEmail} · {remaining ? "Código de acesso disponível por mais " + Math.ceil(remaining / 60) + " min." : "O prazo acabou. Volte ao login."}</p>
      <CodeField code={code} set={v => { setCode(v); setError(""); }} />
      <Note error={error} />
      <Button kind="primary" type="submit" disabled={busy || !remaining}>{busy ? "Verificando…" : "Confirmar acesso"}</Button>
      <Button disabled={busy || !remaining} onClick={() => { useBackup(!backup); setCode(""); setError(""); }}>{backup ? "Usar autenticador" : "Usar código de reserva"}</Button>
      <button className="p-button p-button-borderless textBtn" type="button" disabled={busy} onClick={() => call("logout").catch(e => setError(friendlyError(e)))}>Voltar ao login</button>
    </form>
  );
}
const timeLabel = (time?: number) => time ? new Date(time).toLocaleString("pt-BR", {day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "Não registrado";
export function Security({ account, call, logout }: { account: Access; call: Call; logout: () => void }) {
  const [qr, setQr] = useState(""),
    [secret, setSecret] = useState(""),
    [code, setCode] = useState(""),
    [result, setResult] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [reauth, setReauth] = useState<"authenticator" | "backup" | "disable" | null>(null),
    [currentPassword, setCurrentPassword] = useState(""),
    [currentCode, setCurrentCode] = useState(""),
    [revoke, setRevoke] = useState<string | null>(null);
  async function act(fn: () => Promise<unknown>, success = "") {
    setErr("");
    setResult("");
    setBusy(true);
    try {
      await fn();
      setResult(success);
    } catch (e) {
      setErr(
        friendlyError(
          e,
          "Não foi possível concluir a configuração. Tente de novo ou use outra forma de recuperação.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    call("securityOverview").catch(e => { if (active) setErr(friendlyError(e)); });
    return () => { active = false; };
  }, []);
  function verifyAction(mode: "authenticator" | "backup" | "disable") {
    setCurrentPassword(""); setCurrentCode(""); setReauth(mode); setErr("");
  }
  async function confirmReauth(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !currentPassword || (account.mfaEnabled && currentCode.length !== 6)) return;
    const mode = reauth;
    await act(async () => {
      if (mode === "authenticator") {
        const res = await call("startAuthenticator", {password: currentPassword, code: currentCode});
        const QR = await import("qrcode");
        setQr(await QR.toDataURL(res.uri!, {width:210,margin:2}));
        setSecret(res.secret!);
      } else if (mode === "disable") {
        await call("disableMfa", {password: currentPassword, code: currentCode});
        setQr("");setSecret("");setCode("");
      } else await call("renewBackup", {password: currentPassword, code: currentCode});
      setReauth(null); setCurrentPassword(""); setCurrentCode("");
    }, mode === "disable" ? "Autenticação em dois fatores desativada. As outras sessões foram encerradas." : "");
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
      {account.googleOnly&&<GooglePassword call={call}/>}
      <h3>Recuperação por e-mail</h3>
      <p>
        E-mail confirmado <strong className="mailAddress">{account.maskedEmail}</strong>
      </p>
      {account.remindersAvailable&&<><h3>Lembretes de vencimento</h3><p>Receba um aviso discreto no aparelho autorizado, quando houver contas vencidas ainda não pagas ou contas a vencer hoje ou amanhã. Sem nomes ou valores na notificação.</p><Button disabled={busy} onClick={()=>act(()=>registerDevice(account.publicKey!,call,"reminder"),"Lembretes ativados neste aparelho.")}><Bell/> {account.remindersEnabled?"Trocar aparelho dos lembretes":"Ativar lembretes de vencimento"}</Button>{account.remindersEnabled&&<Button disabled={busy} onClick={()=>act(()=>call("reminder",{subscription:null}),"Lembretes desativados.")}>Desativar lembretes</Button>}</>}
      <h3>Notificação de recuperação</h3>
      <p>
        {account.push
          ? "O último aparelho autorizado recebe o código de seis dígitos. Autorizar outro substitui o atual."
          : "Ative em um aparelho de confiança para receber o código ao usar “Esqueci minha senha”. No iPhone, abra o site pela tela de início."}
      </p>
      <Button
        disabled={busy}
        onClick={() =>
          act(
            () => registerDevice(account.publicKey!, call),
            "Você já pode receber códigos de recuperação neste aparelho.",
          )
        }
      >
        <Bell />
        {account.push ? "Autorizar este aparelho" : "Ativar notificações"}
      </Button>
      {account.push && (
        <button
          disabled={busy}
          className="p-button p-button-borderless textBtn"
          onClick={() =>
            act(() => call("push", { subscription: null }), "Notificações de recuperação desativadas.")
          }
        >
          Desativar notificações
        </button>
      )}
      <h3>Aplicativo autenticador</h3>
      <p>
        {account.mfaEnabled
          ? "Autenticação em dois fatores ativa. Nas próximas entradas, você precisará da senha e do código temporário."
          : account.totp ? "Seu autenticador anterior serve para recuperação. Configure para proteger também o login." : "Ative a autenticação em dois fatores para exigir senha e código ao entrar."}
      </p>
      {!qr ? (
        <Button
          disabled={busy}
          onClick={() => verifyAction("authenticator")}
        >
          <QrCode />
          {account.mfaEnabled ? "Trocar autenticador" : "Ativar autenticação em dois fatores"}
        </Button>
      ) : (
        <form
          noValidate
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length !== 6) {
              setErr(codeProblem);
              return;
            }
            act(async () => {
              await call("confirmAuthenticator", { code });
              setQr("");
              setCode("");
              setSecret("");
            }, "Autenticação em dois fatores ativada. As outras sessões foram encerradas.");
          }}
        >
          <p>Escaneie o QR ou digite a chave no seu autenticador. Não compartilhe essa chave.</p>
          <img src={qr} width="210" height="210" alt="QR de configuração" className="qr" />
          <code>{secret}</code>
          <CodeField
            code={code}
            set={(v) => {
              setCode(v);
              setErr("");
            }}
          />
          <Button kind="primary" type="submit" disabled={busy}>
            Confirmar código
          </Button>
          <button
            type="button"
            className="p-button p-button-borderless textBtn"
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
      {account.mfaEnabled&&!qr&&<Button kind="danger" disabled={busy} onClick={()=>verifyAction("disable")}>Desativar autenticação em dois fatores</Button>}
      <Note error={err} success={result} />
      <Button disabled={busy} onClick={() => verifyAction("backup")}>
        <KeyRound />
        Novo código de reserva
      </Button>
      <Button onClick={logout}>
        <LogOut />
        Sair do Saldo em Dia
      </Button>
      <h3>Dispositivos e sessões</h3>
      <p>Veja as sessões ativas. O aparelho é identificado pelas informações do navegador; isso não comprova sua identidade.</p>
      <Button disabled={busy} onClick={() => act(async () => {await call("securityOverview");})}><Smartphone /> Atualizar sessões e histórico</Button>
      {account.sessions && (
        <div className="stack">
          {account.sessions.map(session => (
            <div className="boxText sessionInfo" key={session.id}>
              <Smartphone size={20} />
              <div>
                <b>{session.device}{session.current ? " · Este acesso" : ""}</b>
                <small>Entrada: {timeLabel(session.started)}</small>
                <small>Expira: {timeLabel(session.ends)}</small>
                {!session.current && <Button className="compact" disabled={busy} onClick={() => setRevoke(session.id)}>Encerrar sessão</Button>}
              </div>
            </div>
          ))}
          {account.sessions.some(x => !x.current) && <Button kind="danger" disabled={busy} onClick={() => setRevoke("others")}>Encerrar todas as outras sessões</Button>}
        </div>
      )}
      {revoke && <Modal title="Encerrar acesso?" close={() => setRevoke(null)} busy={busy}>
        <div className="stack"><p>O acesso selecionado precisará fazer login novamente. Esta sessão será mantida.</p>
          <Button kind="danger" disabled={busy} onClick={() => act(async () => { await call(revoke === "others" ? "revokeOthers" : "revokeSession", {id:revoke}); setRevoke(null); }, "Sessão encerrada.")}>Encerrar</Button>
          <Button disabled={busy} onClick={() => setRevoke(null)}>Cancelar</Button></div>
      </Modal>}
      {reauth && (
        <Modal title={reauth === "backup" ? "Gerar novo código de reserva" : reauth === "disable" ? "Desativar autenticação em dois fatores?" : "Confirme sua identidade"} close={() => {setReauth(null);setCurrentPassword("");setCurrentCode("");}} busy={busy}>
          <form className="stack" noValidate onSubmit={confirmReauth}>
            <p>{reauth === "backup" ? "O código de reserva anterior deixará de funcionar." : reauth === "disable" ? "Sua conta ficará menos protegida. Confirme a senha e um código novo do autenticador. As outras sessões serão encerradas." : "Confirme sua senha antes de configurar o autenticador."}</p>
            <Password value={currentPassword} setValue={setCurrentPassword} busy={busy} />
            {account.mfaEnabled && <CodeField code={currentCode} set={setCurrentCode} />}
            <Note error={err} />
            <Button type="submit" kind={reauth==="disable"?"danger":"primary"} disabled={busy || !currentPassword || (!!account.mfaEnabled && currentCode.length !== 6)}>{busy ? "Verificando…" : reauth==="disable"?"Desativar":"Continuar"}</Button>
          </form>
        </Modal>
      )}
    </article>
  );
}
