import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

// A campanha começa em 31/12/2026 e termina à meia-noite de 08/01/2027
// no horário de Brasília (UTC-03:00), independentemente do fuso do aparelho.
export const newYearStart = Date.parse("2026-12-31T00:00:00-03:00");
export const newYearEnd = Date.parse("2027-01-08T00:00:00-03:00");

export function isNewYearGreetingActive(now = Date.now()) {
  return now >= newYearStart && now < newYearEnd;
}

export function NewYearGreeting() {
  const [active, setActive] = useState(isNewYearGreetingActive);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function sync() {
      if (timer !== undefined) clearTimeout(timer);
      const now = Date.now();
      setActive(isNewYearGreetingActive(now));
      // Uma única atualização na próxima fronteira. Ao voltar ao navegador,
      // reavaliamos a data caso a aba tenha ficado suspensa.
      const next = now < newYearStart ? newYearStart : now < newYearEnd ? newYearEnd : 0;
      if (next) timer = setTimeout(sync, Math.min(next - now, 2_147_483_647));
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  if (!active) return null;
  return (
    <div className="newYearGreeting">
      <span className="newYearSpark newYearSparkLeft" aria-hidden="true"><Sparkles size={22} /></span>
      <span className="newYearCopy">
        <strong>Feliz 2027!</strong>
        <span>Um ano de conquistas e finanças em dia.</span>
      </span>
      <span className="newYearSpark newYearSparkRight" aria-hidden="true"><Sparkles size={22} /></span>
      <span className="newYearConfetti" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => <i key={i} />)}
      </span>
    </div>
  );
}
