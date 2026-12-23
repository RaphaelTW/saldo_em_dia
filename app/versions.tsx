import { useEffect, useState } from "react";
import { ChevronDown, History } from "lucide-react";
import releases from "./releases.json";
import { Modal } from "./ui";

const current = releases[0].version;
const dateLabel = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function ReleaseList() {
  return (
    <div className="releaseList">
      {releases.map(({ version, title, date, changes }, index) => (
        <details key={version} className="releaseItem" open={index === 0}>
          <summary>
            <span className="releaseMeta">
              <strong>v{version}</strong>
              {index === 0 && <span className="releaseCurrent">Atual</span>}
              <time dateTime={date}>{dateLabel.format(new Date(date))}</time>
            </span>
            <span className="releaseTitle">{title}</span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <ul>
            {changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

const showingHistory = () => typeof window !== "undefined" && window.location.hash === "#novidades";

export function VersionLink() {
  const [open, setOpen] = useState(showingHistory);
  useEffect(() => {
    const sync = () => setOpen(showingHistory());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function close() {
    if (showingHistory()) history.replaceState(history.state, "", location.pathname + location.search);
    setOpen(false);
  }
  return (
    <>
      <a
        href="#novidades"
        aria-haspopup="dialog"
        className="versionLink"
        title="Ver novidades"
        aria-label={"Versão " + current + ". Ver novidades do Saldo em Dia"}
      >
        <History aria-hidden="true" size={15} />v{current}
      </a>
      {open && (
        <Modal title="Novidades do Saldo em Dia" close={close}>
          <ReleaseList />
        </Modal>
      )}
    </>
  );
}
