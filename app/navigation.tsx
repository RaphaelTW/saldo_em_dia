import { type ReactNode } from "react";
import {
  LayoutDashboard,
  ReceiptText,
  ChartPie,
  ChartNoAxesColumn,
  Settings,
  Menu,
  House,
  UserRound,
  ChevronRight,
  CircleHelp,
  Sun,
  Moon,
  Contrast,
} from "lucide-react";
import { Brand } from "./ui";
import { nextTheme, themeLabels, type Theme } from "@/lib/theme";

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
  appearance: Theme;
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
  appearance,
  setTheme,
  theme,
  accountTitle,
  access,
  help,
  open,
}: Props) {
  function links(tabs = false) {
    return (
      <nav
        aria-label="Navegação principal"
        className={tabs ? "mobileNav p-tab-bar p-tab-bar-fixed" : "sideNav"}
      >
        {views.map(([name, Icon, short], i) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            className={tabs ? "p-tab-bar__tab" : "p-sidebar-row" + (view === i ? " p-selected" : "")}
            onClick={() => navigate(i)}
            aria-current={view === i ? "page" : undefined}
          >
            {tabs && i === 0 ? <House aria-hidden="true" /> : <Icon aria-hidden="true" />}
            <span>{tabs ? short : name}</span>
          </button>
        ))}
      </nav>
    );
  }
  const title = mini ? "Abrir menu" : "Fechar menu";
  return (
    <>
      <button
        type="button"
        className="p-button p-button-borderless p-button-icon-only iconBtn menuToggle desktopToggle"
        title={title}
        aria-label={title}
        aria-controls="menu-lateral"
        aria-expanded={!mini}
        onClick={toggle}
      >
        <Menu />
      </button>
      <aside id="menu-lateral" className="p-sidebar sidebar" inert={mini} aria-label="Menu lateral">
        <div className="sideBrand">
          <button type="button" aria-label="Saldo em Dia, início" onClick={() => navigate(0)}>
            <Brand />
          </button>
        </div>
        {links()}
        <div className="sideBottom">
          <button type="button" className="p-sidebar-row" onClick={help} title="Ajuda">
            <CircleHelp />
            <span>Ajuda</span>
          </button>
          <button type="button" className="p-sidebar-row themeCycle" onClick={setTheme}
            aria-label={`Tema atual: ${themeLabels[appearance]}. Usar tema ${themeLabels[nextTheme(appearance)].toLowerCase()}`} title="Alternar tema">
            {appearance === "light" ? <Sun /> : appearance === "dark" ? <Moon /> : <Contrast />}
            <span>{themeLabels[appearance]}</span>
          </button>
          <button
            type="button"
            className="account"
            onClick={access}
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
      </aside>
      <header className="p-nav-bar mobileHead">
        <Brand />
        <div className="p-nav-bar__group">
          <button type="button" className="p-nav-bar__button" onClick={help} aria-label="Ajuda">
            <CircleHelp />
          </button>
          {theme}
          <button
            type="button"
            className="p-nav-bar__button mobileAccount"
            title={accountTitle}
            aria-label={accountTitle}
            onClick={access}
          >
            <UserRound />
          </button>
        </div>
      </header>
      {links(true)}
    </>
  );
}
