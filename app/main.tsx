import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@codedgar/puppertino";
import "@codedgar/puppertino/js/liquid_glass.js";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import Dashboard from "./dashboard";
import { initialTheme, themeClasses } from "@/lib/theme";
import { request, LockScreen } from "./access";
import { AuthSkeleton } from "./skeleton";
import { Button, Note } from "./ui";
const params = new URLSearchParams(location.search);
const code = params.get("code") || "";
const googleReturn=location.pathname==="/oauth";
const link = !googleReturn && (
  !!code ||
  location.pathname === "/confirmar" ||
  !!params.get("error") ||
  location.hash.includes("access_token="));
if(googleReturn)history.replaceState(null,"","/oauth");
if (link) history.replaceState(null, "", "/confirmar");
function Verification() {
  const [purpose,setPurpose]=useState("");
  const [digits, set] = useState(""),
    [failed, fail] = useState(false),
    [copy, mark] = useState<"idle" | "done" | "manual">("idle");
  useEffect(() => {
    if (!code) {
      fail(true);
      return;
    }
    request("exchange", { code })
      .then((r) => {if(r.verification){set(r.verification);setPurpose(r.purpose||"");}else fail(true);})
      .catch(() => fail(true));
  }, []);
  const back = () => location.replace(purpose==="delete"?"/?tela=ajustes":"/");
  return (
    <div className={"app " + themeClasses(initialTheme())}>
      <LockScreen theme={null} privacy={back} cookies={back}>
        <div className="stack centered">
          {failed || digits ? <h1>{failed ? "Link indisponível" : purpose==="delete" ? "Código para excluir a conta" : "Código de verificação"}</h1> : <AuthSkeleton verification />}
          {failed ? (
            <p>
              Abra o link mais recente no mesmo navegador em que você pediu o código. Se já usou o link ou
              passaram 10 minutos, volte ao Saldo em Dia e peça outro e-mail.
            </p>
          ) : digits ? (
            <>
              <strong className="code">{digits}</strong>
              <p>
                {purpose==="delete"?"Copie os seis números e volte a Ajustes → Excluir minha conta. O link não exclui nada automaticamente.":"Copie os seis dígitos e cole na tela que solicitou a confirmação."} Não compartilhe este código.
              </p>
              <Button
                kind="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(digits);
                    mark("done");
                  } catch {
                    mark("manual");
                  }
                }}
              >
                {copy === "done" ? "Código copiado" : "Copiar código"}
              </Button>
              {copy === "manual" && (
                <Note error="Não foi possível copiar. Selecione os seis números e copie ou digite o código na outra tela." />
              )}
              {copy === "done" && <Note success="Volte à tela que pediu o código e cole os seis números." />}
            </>
          ) : null}
          <button className="p-button p-button-borderless textBtn" onClick={back}>
            Voltar ao Saldo em Dia
          </button>
        </div>
      </LockScreen>
    </div>
  );
}
function GoogleReturn(){
 const [error,setError]=useState(""),[reserve,setReserve]=useState(""),[linked,setLinked]=useState(false);
 const [linking]=useState(()=>{try{return sessionStorage.getItem("saldo-link-return")==="1";}catch{return false;}});
 const back=()=>{try{sessionStorage.removeItem("saldo-link-return");}catch{}location.replace(linking||linked?"/?tela=ajustes":"/");};
 useEffect(()=>{if(!code){setError("Não foi possível concluir o acesso. Tente novamente ou use o e-mail cadastrado.");return;}request("oauthComplete",{code,state:params.get("state")}).then(r=>{if(r.error){setError(r.error);return;}if(r.linked)setLinked(true);else if(r.backup)setReserve(r.backup);else if(r.state==="open"||r.state==="mfa")location.replace("/");else setError("Não foi possível confirmar sua conta.");}).catch(e=>setError(e?.message||"Não foi possível concluir o acesso. Tente novamente ou use o e-mail cadastrado."));},[]);
 return <div className={"app "+themeClasses(initialTheme())}><LockScreen theme={null} privacy={back} cookies={back}><div className="stack centered"><h1>{linked?"Conta vinculada":reserve?"Seu código de reserva":error?"Não foi possível concluir":linking?"Confirmando vínculo":"Confirmando seu acesso"}</h1>{error?<Note error={error}/>:linked?<Note success="Pronto! Agora você pode entrar por esta conta sem perder seus lançamentos."/>:reserve?<><p>Guarde este código em local seguro. Ele serve para recuperação de acesso.</p><strong className="code">{reserve}</strong></>:<AuthSkeleton verification/>}{(error||reserve||linked)&&<Button kind="primary" onClick={back}>{linked||linking?"Voltar aos ajustes":reserve?"Continuar":"Voltar ao login"}</Button>}</div></LockScreen></div>;
}
// Registro único, sem solicitação de notificações nem cache de dados pessoais.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, { once: true });
}
createRoot(document.getElementById("root")!).render(googleReturn?<GoogleReturn/>:link ? <Verification /> : <Dashboard />);
