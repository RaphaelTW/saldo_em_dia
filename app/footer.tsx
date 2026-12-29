import { useState } from "react";
import { Check, Copy, Heart } from "lucide-react";
import { Modal, Note } from "./ui";
import { VersionLink } from "./versions";

// Chave pública e QR estático de RaphaelTW/cyclop-guardian. Altere os dois juntos.
export const donationKey = "c15b0dc5-808e-4b1b-aa90-6ff25ae1c0d9";

export async function copyDonationKey() {
  await navigator.clipboard.writeText(donationKey);
}

export function Donation() {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  async function copy() {
    try {
      await copyDonationKey();
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <div className="pixSupport">
      <p>
        O Saldo em Dia é gratuito. Se quiser apoiar o projeto, escolha o valor da doação no aplicativo do seu
        banco.
      </p>
      <figure>
        <img
          src="/donation-pix.svg"
          width="228"
          height="228"
          alt="QR Code Pix para uma doação de valor livre"
        />
        <figcaption>Escaneie o QR Code ou copie a chave abaixo.</figcaption>
      </figure>
      <button
        type="button"
        className="pixKey"
        onClick={copy}
        aria-label="Copiar chave Pix"
        title="Copiar chave Pix"
      >
        <span>
          <b>{status === "copied" ? "Chave Pix copiada" : "Copiar chave Pix"}</b>
          <code>{donationKey}</code>
        </span>
        {status === "copied" ? (
          <Check aria-hidden="true" />
        ) : (
          <Copy className="pixCopyIcon" aria-hidden="true" />
        )}
      </button>
      {status === "manual" && (
        <>
          <Note error="A cópia automática não funcionou. Selecione a chave abaixo e escolha Copiar." />
          <input
            readOnly
            className="p-field p-field-touch"
            aria-label="Chave Pix para copiar manualmente"
            value={donationKey}
            onFocus={(e) => e.currentTarget.select()}
            onClick={(e) => e.currentTarget.select()}
          />
        </>
      )}
      {status === "copied" ? (
        <Note success="Chave copiada. Cole no aplicativo do banco e confira o destinatário antes de confirmar." />
      ) : (
        <small>Confira o destinatário antes de confirmar no banco. Nenhum pagamento é feito aqui.</small>
      )}
    </div>
  );
}

export function AppFooter({
  privacy,
  cookies,
  login = false,
}: {
  privacy: () => void;
  cookies: () => void;
  login?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <footer className={"siteFooter" + (login ? "" : " pageFoot")}>
        <span className="credits">
          © 2026{" "}
          <a href="https://raphael-laurentino.netlify.app/#home" target="_blank" rel="noopener noreferrer">
            CodeCreators
          </a>
          <span aria-hidden="true"> · </span>
          <a
            href="https://github.com/RaphaelTW/saldo_em_dia/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
          >
            Licença MIT
          </a>
        </span>
        <div className="footerLinks">
          <VersionLink />
          {login && <a href="/conheca.html">Sobre</a>}
          <button type="button" onClick={privacy}>
            Privacidade e termos
          </button>
          <button type="button" onClick={cookies}>
            Cookies
          </button>
          <button
            type="button"
            className="supportLink"
            aria-label="Apoiar o projeto com Pix"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            <Heart size={16} aria-hidden="true" /> Apoiar
          </button>
        </div>
      </footer>
      {open && (
        <Modal title="Apoiar o projeto com Pix" close={() => setOpen(false)}>
          <Donation />
        </Modal>
      )}
    </>
  );
}
