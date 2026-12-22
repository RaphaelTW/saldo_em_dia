import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@codedgar/puppertino";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import Dashboard from "./dashboard";
import { request, LockScreen } from "./access";
import { Button } from "./ui";
const params = new URLSearchParams(location.search);
const code = params.get("code") || "";
const link =
  !!code ||
  location.pathname === "/confirmar" ||
  !!params.get("error") ||
  location.hash.includes("access_token=");
if (link) history.replaceState(null, "", "/confirmar");
function Verification() {
  const [digits, set] = useState(""),
    [failed, fail] = useState(false),
    [copy, mark] = useState(false);
  useEffect(() => {
    if (!code) {
      fail(true);
      return;
    }
    request("exchange", { code })
      .then((r) => (r.verification ? set(r.verification) : fail(true)))
      .catch(() => fail(true));
  }, []);
  const back = () => location.replace("/");
  return (
    <div className="app p-light-mode">
      <LockScreen theme={null} privacy={back} cookies={back}>
        <div className="stack centered">
          <h1>{failed ? "Link indisponível" : digits ? "Código de verificação" : "Verificando o e-mail…"}</h1>
          {failed ? (
            <p>
              Abra o link mais recente no navegador usado para fazer o pedido. Se o prazo de 10 minutos
              passou, solicite outro e-mail.
            </p>
          ) : digits ? (
            <>
              <strong className="code">{digits}</strong>
              <p>
                Copie os seis dígitos e cole na tela que solicitou a confirmação. Não compartilhe este código.
              </p>
              <Button
                kind="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(digits);
                    mark(true);
                  } catch {
                    mark(false);
                  }
                }}
              >
                {copy ? "Código copiado" : "Copiar código"}
              </Button>
            </>
          ) : null}
          <button className="textBtn" onClick={back}>
            Voltar ao Saldo em Dia
          </button>
        </div>
      </LockScreen>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(link ? <Verification /> : <Dashboard />);
