"use client";
import { useEffect, useRef, useState, createContext, useContext, type ReactNode, type ButtonHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import {
  CircleAlert,
  CircleCheck,
  X,
  House,
  Droplets,
  Zap,
  Smartphone,
  CreditCard,
  Utensils,
  CarFront,
  Wifi, Wrench, Gamepad2, Music2, Tv, Repeat2,
  Clapperboard,
  HeartPulse,
  GraduationCap,
  ShoppingBag,
  Shapes, Tag, BriefcaseBusiness, Plane, Gift,
} from "lucide-react";
import type { Category, CustomCategory } from "@/lib/ledger";
export const hues: Record<Category, string> = {
  Moradia: "#784bf3",
  "Água e esgoto": "#1684c5",
  "Energia elétrica": "#d8a528",
  "Internet e telefonia": "#6475d4",
  "Internet residencial":"#457ac4", "Telefonia móvel":"#8262d1", "Assinaturas de vídeo":"#d55f93", "Assinaturas de música":"#21a88a", "Assinaturas de jogos":"#8d73d9", "Outras assinaturas":"#6777a4",
  "Cartão de crédito": "#c15b80",
  Alimentação: "#4797ff",
  Transporte: "#26bfa5",
  Serviços: "#ffa53d",
  Lazer: "#ef74b2",
  Saúde: "#a68af8",
  Educação: "#ff775e",
  Compras: "#39b2cf",
  Outros: "#8e94ab",
};
const icons = {
  Moradia: House,
  "Água e esgoto": Droplets,
  "Energia elétrica": Zap,
  "Internet e telefonia": Smartphone,
  "Internet residencial":Wifi, "Telefonia móvel":Smartphone, "Assinaturas de vídeo":Tv, "Assinaturas de música":Music2, "Assinaturas de jogos":Gamepad2, "Outras assinaturas":Repeat2,
  "Cartão de crédito": CreditCard,
  Alimentação: Utensils,
  Transporte: CarFront,
  Serviços: Wrench,
  Lazer: Clapperboard,
  Saúde: HeartPulse,
  Educação: GraduationCap,
  Compras: ShoppingBag,
  Outros: Shapes,
};
export const CategoryContext=createContext<CustomCategory[]>([]);
export const customIcons={tag:Tag,house:House,food:Utensils,car:CarFront,health:HeartPulse,shopping:ShoppingBag,education:GraduationCap,work:BriefcaseBusiness,travel:Plane,gift:Gift};
export function categoryHue(category:Category,custom:CustomCategory[]) {
  return custom.find(c=>c.name===category)?.color || (Object.hasOwn(hues,category)?hues[category]:"#8e94ab");
}
export function CategoryIcon({ category }: { category: Category }) {
  const custom=useContext(CategoryContext);
  const design=custom.find(c=>c.name===category);
  const Icon = design?customIcons[design.icon]:(Object.hasOwn(icons,category)?icons[category as keyof typeof icons]:Shapes);
  return (
    <span className="categoryIcon" style={{ "--hue": categoryHue(category,custom) } as React.CSSProperties}>
      <Icon size={18} />
    </span>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <img src="/favicon.svg" width="40" height="40" alt="" />
      <span className="brandName">
        Saldo <strong>em Dia</strong>
      </span>
    </span>
  );
}
export function Button({
  kind = "",
  className = "",
  type = "button",
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: string }) {
  return (
    <button
      type={type}
      className={
        "p-button p-button-touch btn " +
        (kind === "primary"
          ? "p-button-primary "
          : kind === "danger"
            ? "p-button-destructive "
            : "p-button-default ") +
        kind +
        " " +
        className
      }
      {...p}
    />
  );
}
export function Select({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="p-select p-select-touch">
      <select {...props}>{children}</select>
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  busy = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const elem = ref.current!;
    elem.showModal();
    elem.querySelector<HTMLInputElement>('[data-focus="amount"]')?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      elem.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className={"p-scrollbar modal" + (wide ? " wide" : "")}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) close();
      }}
    >
      <section>
        <header className="modalHead">
          <h2>{title}</h2>
          <button
            type="button"
            className="p-button p-button-borderless p-button-icon-only iconBtn close"
            disabled={busy}
            aria-label="Fechar"
            onClick={close}
          >
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
export function Pop({
  label,
  content,
  children,
  className = "p-button p-button-borderless p-button-icon-only iconBtn",
  align = "right",
}: {
  label: string;
  content: ReactNode;
  children: (close: () => void) => ReactNode;
  className?: string;
  align?: "right" | "left";
}) {
  const [pos, setPos] = useState<DOMRect | null>(null),
    trigger = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDivElement>(null);
  function close() {
    setPos(null);
  }
  useEffect(() => {
    if (!pos) return;
    const node = box.current!;
    const w = node.offsetWidth,
      h = node.offsetHeight;
    node.style.left =
      Math.max(8, Math.min(innerWidth - w - 8, align === "left" ? pos.left : pos.right - w)) + "px";
    node.style.top =
      Math.max(
        8,
        pos.bottom + h + 12 > innerHeight && pos.top > h
          ? pos.top - h - 7
          : Math.min(innerHeight - 8 - h, pos.bottom + 7),
      ) + "px";
    node.style.visibility = "visible";
    node.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    function outside(e: Event) {
      if (!node.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) close();
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close);
    };
  }, [pos, align]);
  return (
    <>
      <button
        ref={trigger}
        aria-label={label}
        title={label}
        aria-expanded={!!pos}
        className={className}
        onClick={() => setPos(pos ? null : trigger.current!.getBoundingClientRect())}
      >
        {content}
      </button>
      {pos &&
        createPortal(
          <div
            className={
              "p-scrollbar popover" + (trigger.current?.closest(".p-dark-mode") ? " p-dark-mode" : "") + (trigger.current?.closest(".contrast") ? " contrast" : "")
            }
            role="group"
            aria-label={label}
            ref={box}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  );
}
declare global {
  interface Window {
    PuppertinoLiquidGlass?: { enhance: (root: Element) => void };
  }
}

export function Switch({ on, change, label }: { on: boolean; change: () => void; label: string }) {
  const ref = useRef<HTMLLabelElement>(null);
  useEffect(() => {
    const row = ref.current?.parentElement;
    if (row) window.PuppertinoLiquidGlass?.enhance(row);
  }, []);
  return (
    <label ref={ref} className="p-switch p-switch-touch p-sys-purple" data-p-lens="clear">
      <input
        type="checkbox"
        aria-label={label}
        checked={on}
        onChange={change}
        onInput={(e) => {
          // Ao arrastar, a biblioteca altera o checkbox e emite input sem o clique nativo.
          if (!e.nativeEvent.isTrusted && e.currentTarget.checked !== on) change();
        }}
      />
      <span />
    </label>
  );
}

export function Tick({
  checked,
  change,
  label,
  disabled = false,
  className = "checkRow",
  title,
  children,
}: {
  checked: boolean;
  change: () => void;
  label: string;
  disabled?: boolean;
  className?: string;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <label className={"p-checkbox " + className} title={title}>
      <input type="checkbox" checked={checked} onChange={change} disabled={disabled} aria-label={label} />
      <span />
      {children ?? label}
    </label>
  );
}
export function Note({ error, success }: { error?: string; success?: string }) {
  if (!error && !success) return null;
  const Icon = error ? CircleAlert : CircleCheck;
  return (
    <p className={"feedback " + (error ? "errorBox" : "success")} role={error ? "alert" : "status"}>
      <Icon size={18} aria-hidden="true" />
      <span>{error || success}</span>
    </p>
  );
}
export function HelpText() {
  return (
    <p className="helper">
      Use só o nome da conta, a data e o valor. Não registre senhas, documentos ou dados bancários.
    </p>
  );
}
