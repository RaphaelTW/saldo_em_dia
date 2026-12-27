import { useEffect, useState } from "react";
import { Download, Share, MonitorSmartphone } from "lucide-react";
import { Button, Modal } from "./ui";

export type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function useInstall() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const mode = window.matchMedia("(display-mode: standalone)");
    const sync = () => setInstalled(standalone());
    const available = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
      sync();
    };
    const done = () => {
      setInstalled(true);
      setPrompt(null);
      setHelp(false);
    };
    sync();
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", done);
    mode.addEventListener?.("change", sync);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", done);
      mode.removeEventListener?.("change", sync);
    };
  }, []);
  async function install() {
    if (installed) return;
    if (!prompt) return setHelp(true);
    const pending = prompt;
    setPrompt(null);
    try {
      await pending.prompt();
      // O evento appinstalled confirma a instalação; aceitar não garante que tenha terminado.
      await pending.userChoice;
    } catch {
      setHelp(true);
    }
  }
  return { installed, install, help, close: () => setHelp(false) };
}

export function InstallHelp({ close }: { close: () => void }) {
  return (
    <Modal title="Instalar o aplicativo" close={close}>
      <div className="stack info">
        <p>Abra o Saldo em Dia pelo ícone da tela inicial, como um aplicativo. Não precisa baixar pela loja.</p>
        <h3><Share size={17} /> iPhone e iPad</h3>
        <p>No Safari, toque em Compartilhar, depois em Adicionar à Tela de Início e confirme.</p>
        <h3><MonitorSmartphone size={17} /> Android e computador</h3>
        <p>No Chrome ou Edge, abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial. No Mac, o Safari também permite Adicionar ao Dock.</p>
        <p className="helper">Se a opção não aparecer, use um navegador compatível. É preciso conexão com a internet para acessar e salvar despesas.</p>
        <Button kind="primary" onClick={close}>Entendi</Button>
      </div>
    </Modal>
  );
}
export function InstallButton({ install, compact = false }: { install: () => void; compact?: boolean }) {
  return compact ? (
    <button type="button" className="p-nav-bar__button iconBtn" aria-label="Instalar aplicativo" title="Instalar aplicativo" onClick={install}>
      <Download aria-hidden="true" />
    </button>
  ) : (
    <Button onClick={install}><Download aria-hidden="true" /> Instalar aplicativo</Button>
  );
}
