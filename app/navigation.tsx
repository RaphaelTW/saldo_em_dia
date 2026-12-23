import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  ReceiptText,
  ChartPie,
  ChartNoAxesColumn,
  Settings,
  Menu,
  X,
  UserRound,
  ChevronRight,
  CircleHelp,
  Sun,
  Moon,
} from "lucide-react";
import { Brand, Switch } from "./ui";

export const views = [
  ["Visão geral", LayoutDashboard, "Início"],
  ["Despesas", ReceiptText, "Despesas"],
  ["Categorias", ChartPie, "Categorias"],
  ["Relatórios", ChartNoAxesColumn, "Relatórios"],
  ["Ajustes", Settings, "Ajustes"],
] as const;

type Props = {
  view: number;
  navigate: (view: number) => void;
  mini: boolean;
  toggle: () => void;
  dark: boolean;
  setTheme: () => void;
  theme: ReactNode;
  accountTitle: string;
  access: () => void;
  help: () => void;
  open: boolean;
};

export function Navigation({
  view,
  navigate,
  mini,
  toggle,
  dark,
  setTheme,
  theme,
  accountTitle,
  access,
  help,
  open,
}: Props) {
  const [drawer, setDrawer] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!drawer) return;
    const panel = ref.current!;
    const desktop = window.matchMedia("(min-width: 921px)");
    const close = () => setDrawer(false);
    panel.showModal();
    desktop.addEventListener("change", close);
    return () => {
      desktop.removeEventListener("change", close);
      panel.close();
    };
  }, [drawer]);
  function choose(action: () => void) {
    setDrawer(false);
    action();
  }
  function links(tabs = false) {
    return (
      <nav
        aria-label={tabs ? "Atalhos" : "Navegação principal"}
        className={tabs ? "mobileNav p-tab-bar" : "sideNav"}
      >
        {views.map(([name, Icon, short], i) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            className={tabs ? "p-tab-bar__tab" : "p-sidebar-row" + (view === i ? " p-selected" : "")}
            onClick={() => choose(() => navigate(i))}
            aria-current={view === i ? "page" : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{tabs ? short : name}</span>
          </button>
        ))}
      </nav>
    );
  }
  function contents(mobile = false) {
    return (
      <>
        <div className="sideBrand">
          <button aria-label="Saldo em Dia, início" onClick={() => choose(() => navigate(0))}>
            <Brand />
          </button>
          {mobile && (
            <button className="iconBtn menuToggle" aria-label="Fechar menu" onClick={() => setDrawer(false)}>
              <X />
            </button>
          )}
        </div>
        {links()}
        <div className="sideBottom">
          <button className="p-sidebar-row" onClick={() => choose(help)} title="Ajuda">
            <CircleHelp />
            <span>Ajuda</span>
          </button>
          <div className="p-sidebar-row modeRow">
            <button onClick={setTheme} aria-label="Alternar tema" title="Alternar tema">
              {dark ? <Sun /> : <Moon />}
              <span>Modo escuro</span>
            </button>
            <Switch on={dark} change={setTheme} label="Modo escuro" />
          </div>
          <button
            className="account"
            onClick={() => choose(access)}
            title={accountTitle}
            aria-label={accountTitle}
          >
            <i>
              <UserRound />
            </i>
            <span>
              <b>{accountTitle}</b>
              <small>{open ? "Acesso privado" : "Voltar ao acesso"}</small>
            </span>
            <ChevronRight />
          </button>
        </div>
      </>
    );
  }
  const title = mini ? "Abrir menu" : "Fechar menu";
  return (
    <>
      <button
        className="iconBtn menuToggle desktopToggle"
        title={title}
        aria-label={title}
        aria-controls="menu-lateral"
        aria-expanded={!mini}
        onClick={toggle}
      >
        <Menu />
      </button>
      <aside id="menu-lateral" className="p-sidebar sidebar" inert={mini} aria-label="Menu lateral">
        {contents()}
      </aside>
      <div className="mobileHead">
        <div>
          <button
            aria-label="Abrir menu"
            className="iconBtn menuToggle"
            aria-haspopup="dialog"
            aria-expanded={drawer}
            aria-controls="menu-celular"
            onClick={() => setDrawer(true)}
          >
            <Menu />
          </button>
          <Brand />
        </div>
        <div>
          {theme}
          <button className="mobileAccount" title={accountTitle} aria-label={accountTitle} onClick={access}>
            <UserRound size={18} />
            <span>{open ? "Conta" : "Entrar"}</span>
          </button>
        </div>
      </div>
      {links(true)}
      <dialog
        id="menu-celular"
        className="mobileDrawer"
        aria-label="Menu lateral"
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          setDrawer(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDrawer(false);
        }}
      >
        {drawer && <div className="drawerBody">{contents(true)}</div>}
      </dialog>
    </>
  );
}
