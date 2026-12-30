"use client";
import { useContext, useId, useState } from "react";
import {
  ArrowDownUp,
  ArrowDown,
  ArrowUp,
  ChartPie,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Copy,
  Download,
  Ellipsis,
  Plus,
  Search,
  SlidersHorizontal,
  Wallet,
  Repeat2,
  Inbox,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import {
  stats,
  dayLabel,
  share,
  breakdown,
  period,
  categories,
  type Category,
  type Entry,
  type Ledger,
  sum,
} from "@/lib/ledger";
import { Button, Pop, Tick, Select, categoryHue, CategoryContext, CategoryIcon } from "./ui";
import { TagBadges } from "./tags";
import type { Popup } from "./forms";
export type Open = (p: Popup) => void;
export type Show = (n: number) => string;
export type SortKey = "name" | "date" | "value" | "paid" | "category";
export type FilterState = {
  query: string;
  category: string;
  status: string;
  sort: SortKey;
  asc: boolean;
  page: number;
};
export const initialFilter: FilterState = {
  query: "",
  category: "",
  status: "",
  sort: "date",
  asc: true,
  page: 0,
};
function clean(s: string) {
  return s
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}
export function filterRows(rows: Entry[], f: FilterState) {
  return rows
    .filter(
      (x) =>
        (!f.category || f.category === x.category) &&
        (!f.status || (f.status === "missing" ? x.cents === null : (f.status === "paid") === x.paid)) &&
        (!f.query || clean([x.name,x.category,...(x.tags||[])].join(" ")).includes(clean(f.query.trim()))),
    )
    .sort((a, b) => {
      const k = f.sort;
      const v =
        k === "value"
          ? (share(a) ?? -1) - (share(b) ?? -1)
          : k === "paid"
            ? Number(a.paid) - Number(b.paid)
            : a[k].localeCompare(b[k], "pt-BR");
      return (v || a.date.localeCompare(b.date)) * (f.asc ? 1 : -1);
    });
}
function Waves() {
  return (
    <svg className="waves" viewBox="0 0 380 170" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="wave" x1="0" y1="0" x2="0.87" y2="0.35">
          <stop stopColor="#e3c9ff" stopOpacity="0" />
          <stop offset="1" stopColor="#e5cfff" stopOpacity=".75" />
        </linearGradient>
        <linearGradient id="surface" x2=".35" y2="1">
          <stop stopColor="#ffffff" stopOpacity=".35" />
          <stop offset="1" stopColor="#e9d8ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M36 200C203 184 193 54 324 97S435 37 460 2V194Z" fill="url(#surface)" opacity=".42" />
      <path d="M-20 147C92 97 166 209 266 129S351 46 430 36V190H-20" fill="url(#surface)" opacity=".55" />
      {Array.from({ length: 30 }, (_, i) => (
        <path
          key={i}
          d={`M${-80 + i * 4} ${119 + i * 2} C103 ${58 + i * 5} 171 ${246 - i * 1.6} 274 ${126 - i * 0.9} S383 ${60 + i * 3} 461 ${12 + i * 2}`}
          fill="none"
          stroke="url(#wave)"
          strokeOpacity={0.48 - i * 0.009}
          strokeWidth=".87"
        />
      ))}
    </svg>
  );
}
export function Summary({
  items,
  show,
  hidden,
  toggle,
  review,
}: {
  items: Entry[];
  show: Show;
  hidden: boolean;
  toggle: () => void;
  review: (status: "" | "paid" | "pending" | "missing") => void;
}) {
  const { total, amount, pending, paid, len, ratio, missing } = stats(items);
  const count = (n: number) => n + (n === 1 ? " despesa" : " despesas");
  return (
    <section className="summary" aria-label="Resumo do mês">
      <article className="panel metric total">
        <Waves />
        <div className="metricLabel">
          <span>
            <Wallet />
          </span>
          {missing ? "Total informado" : "Total do mês"}
          <button
            className="p-button p-button-borderless p-button-icon-only iconBtn"
            onClick={toggle}
            aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}
            title={hidden ? "Mostrar valores" : "Ocultar valores"}
          >
            {hidden ? <EyeOff /> : <Eye />}
          </button>
        </div>
        <b>{missing && missing === len ? "A preencher" : show(total)}</b>
        <small>{count(len)}</small>
        <button
          type="button"
          className="metricLink"
          aria-label="Ver todas as despesas do mês"
          title="Ver todas as despesas do mês"
          onClick={() => review("")}
        >
          <ChevronRight size={19} aria-hidden="true" />
        </button>
      </article>
      {(
        [
          ["Pago", CircleCheck, amount, paid, ratio, "paid"],
          ["Pendente", Clock3, pending, len - paid, total ? 100 - ratio : 0, "pending"],
        ] as const
      ).map(([label, Icon, value, num, pct, key]) => (
        <article className={"panel metric " + key} key={key}>
          <div className="metricLabel">
            <span>
              <Icon />
            </span>
            {label}
          </div>
          <b>{key === "pending" && missing && missing === num ? "A preencher" : show(value)}</b>
          <div className="metricMeta">
            <small>{count(num)}</small>
            <strong>{missing ? "—" : pct + "%"}</strong>
          </div>
          {missing ? (
            <div className="track" aria-hidden="true" />
          ) : (
            <progress
              className="p-progress p-progress-touch"
              aria-label={label + " em relação ao total do mês"}
              max={100}
              value={pct}
            />
          )}
          <button
            type="button"
            className="metricLink"
            aria-label={key === "paid" ? "Ver despesas pagas" : "Ver despesas pendentes"}
            title={key === "paid" ? "Ver despesas pagas" : "Ver despesas pendentes"}
            onClick={() => review(key)}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </article>
      ))}
      {!!missing && (
        <button className="missingTip" onClick={() => review("missing")}>
          <Pencil size={17} />
          <span>
            <b>{missing === 1 ? "1 valor a preencher" : missing + " valores a preencher"}</b> · Os totais são
            parciais.
          </span>
          <ChevronRight size={17} />
        </button>
      )}
    </section>
  );
}
const chartViews = [
  ["", "Todas"],
  ["paid", "Pagas"],
  ["pending", "Pendentes"],
] as const;
type ChartStatus = (typeof chartViews)[number][0];

export function categorySummary(items: Entry[], status: ChartStatus) {
  const visible = status ? items.filter((item) => item.paid === (status === "paid")) : items;
  return { groups: breakdown(visible), ...stats(visible) };
}

export function Donut({
  items,
  show,
  go,
}: {
  items: Entry[];
  show: Show;
  go: (c: Category, status: ChartStatus) => void;
}) {
  const custom=useContext(CategoryContext);
  const groupName = useId();
  const [status, setStatus] = useState<ChartStatus>(""),
    [hover, focus] = useState<Category | null>(null);
  const { groups, total, missing, len } = categorySummary(items, status),
    priced = groups.filter((g) => g.total > 0),
    partial = missing > 0,
    sel = groups.find((x) => x.category === hover);
  const count = sel ? sel.len : len;
  const subtitle =
    sel && total && !partial
      ? Math.round((100 * sel.total) / total) + "% do total"
      : count + (count === 1 ? " despesa" : " despesas");
  let offset = 0;
  return (
    <article className="panel donut">
      <header>
        <h2>Por categoria</h2>
        <ChartPie size={20} />
      </header>
      <div
        className="p-segmented p-segmented-touch p-segmented-touch-large chartOptions"
        role="group"
        aria-label="Despesas no gráfico"
      >
        {chartViews.map(([value, title]) => (
          <label key={value} className="p-segment">
            <input
              type="radio"
              name={groupName}
              checked={status === value}
              value={value}
              onChange={() => {
                focus(null);
                setStatus(value);
              }}
            />
            <span>{title}</span>
          </label>
        ))}
      </div>
      <div className="chart">
        <svg key={status} viewBox="0 0 200 200" aria-label="Distribuição por categoria" role="img">
          {total === 0 && (
            <circle cx={100} cy={100} r={84} fill="none" stroke="var(--line)" strokeWidth={23} />
          )}
          {priced.map((g) => {
            const frac = (g.total / total) * 100,
              start = offset,
              gap = priced.length === 1 ? 0 : Math.min(0.52, frac * 0.18);
            offset += frac;
            return (
              <circle
                cx="100"
                cy="100"
                r="84"
                pathLength="100"
                fill="none"
                key={g.category}
                onMouseEnter={() => focus(g.category)}
                onMouseLeave={() => focus(null)}
                onClick={() => go(g.category, status)}
                stroke={categoryHue(g.category,custom)}
                strokeWidth={sel?.category === g.category ? 26 : 22}
                strokeOpacity={sel && sel.category !== g.category ? 0.52 : 1}
                transform="rotate(-90 100 100)"
                strokeDasharray={`${frac - gap} ${100 - frac + gap}`}
                strokeDashoffset={-start - gap / 2}
              />
            );
          })}
        </svg>
        <div role="status" aria-atomic="true">
          <span>
            {sel
              ? sel.category
              : partial
                ? "Informado"
                : status === "paid"
                  ? "Pago"
                  : status === "pending"
                    ? "Pendente"
                    : "Total"}
          </span>
          <strong>
            {(sel ? sel.missing === sel.len : partial && !total)
              ? "A preencher"
              : show(sel ? sel.total : total)}
          </strong>
          <small>{subtitle}</small>
        </div>
      </div>
      <div className="legend">
        {!total && (
          <p>
            {partial
              ? "Informe os valores para ver a distribuição do mês."
              : !items.length
                ? "Adicione uma despesa para ver a distribuição do mês."
                : status === "paid"
                  ? "Nenhuma despesa paga neste mês."
                  : "Tudo em dia! Não há despesas pendentes neste mês."}
          </p>
        )}
        {groups.map((g) => (
          <button
            type="button"
            key={g.category}
            data-highlighted={sel?.category === g.category}
            onFocus={() => focus(g.category)}
            onBlur={() => focus(null)}
            onMouseEnter={() => focus(g.category)}
            onMouseLeave={() => focus(null)}
            onClick={() => go(g.category, status)}
          >
            <i style={{ background: categoryHue(g.category,custom) }} aria-hidden="true" />
            <span>{g.category}</span>
            <span className="contrastCategoryIcon" aria-hidden="true"><CategoryIcon category={g.category} /></span>
            <b>{g.missing === g.len ? "A preencher" : show(g.total)}</b>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        ))}
      </div>
    </article>
  );
}
type TableProps = {
  rows: Entry[];
  f: FilterState;
  set: (p: Partial<FilterState>) => void;
  display: Show;
  open: Open;
  toggle: (entry: Entry) => void;
  busy: boolean;
  full: boolean;
  len: number;
};
export function Table({ rows, f, set, display, open, toggle, busy, full, len }: TableProps) {
  const custom=useContext(CategoryContext);
  const [search, showSearch] = useState(false);
  const size = full ? 15 : 8;
  const page = Math.min(f.page, Math.max(0, Math.ceil(rows.length / size) - 1));
  const displayed = rows.slice(page * size, (page + 1) * size);
  const filtered = f.query || f.category || f.status;
  function heading(k: SortKey, s: string) {
    const active = f.sort === k,
      Icon = active ? (f.asc ? ArrowUp : ArrowDown) : ArrowDownUp;
    return (
      <th className={"head-" + k} aria-sort={!active ? "none" : f.asc ? "ascending" : "descending"}>
        <button onClick={() => set({ sort: k, asc: !active || !f.asc })}>
          {s}
          <Icon size={13} className={active ? "activeSort" : ""} />
        </button>
      </th>
    );
  }
  return (
    <section className="panel records">
      <header>
        <h2>
          {full ? "Lançamentos" : "Despesas do mês"} <span className="counter">{rows.length}</span>
        </h2>
        <div className="tools">
          <button
            className={
              "p-button p-button-borderless p-button-icon-only iconBtn bordered " + (search ? "selected" : "")
            }
            onClick={() => {
              if (search) set({ query: "" });
              showSearch(!search);
            }}
            title="Pesquisar"
            aria-label="Pesquisar despesas"
          >
            {search ? <X /> : <Search />}
          </button>
          <Pop
            label="Filtrar e ordenar"
            className={
              "p-button p-button-borderless p-button-icon-only iconBtn bordered " +
              (f.status || f.category ? "selected" : "")
            }
            content={<SlidersHorizontal />}
          >
            {(close) => (
              <div className="filters stack">
                <h3>Filtros</h3>
                <label className="p-label field">
                  Situação
                  <Select value={f.status} onChange={(e) => set({ status: e.target.value })}>
                    <option value="">Todas</option>
                    <option value="paid">Pagas</option>
                    <option value="pending">Pendentes</option>
                    <option value="missing">Valor a preencher</option>
                  </Select>
                </label>
                <label className="p-label field">
                  Categoria
                  <Select value={f.category} onChange={(e) => set({ category: e.target.value })}>
                    <option value="">Todas</option>
                    {[...categories,...custom.map(c=>c.name)].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </label>
                <label className="p-label field">
                  Ordenar por
                  <Select value={f.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
                    <option value="date">Data</option>
                    <option value="name">Objeto</option>
                    <option value="category">Categoria</option>
                    <option value="value">Valor</option>
                    <option value="paid">Situação</option>
                  </Select>
                </label>
                <Tick checked={!f.asc} change={() => set({ asc: !f.asc })} label="Ordem decrescente" />
                <div className="actions">
                  <Button
                    onClick={() => {
                      set(initialFilter);
                      close();
                    }}
                  >
                    Limpar
                  </Button>
                  <Button kind="primary" onClick={close}>
                    Concluir
                  </Button>
                </div>
              </div>
            )}
          </Pop>
          <Button
            className="compact exportButton"
            aria-label="Exportar"
            onClick={() => open({ type: "export" })}
          >
            <Download />
            <span>Exportar</span>
          </Button>
          {full && (
            <Button
              className="compact copyButton"
              aria-label="Duplicar mês"
              disabled={!len}
              onClick={() => open({ type: "copy" })}
            >
              <Repeat2 />
              <span>Duplicar mês</span>
            </Button>
          )}
        </div>
      </header>
      {search && (
        <div className="search">
          <input
            autoFocus
            type="search"
            className="p-field p-field-touch"
            enterKeyHint="search"
            placeholder="Buscar objeto ou categoria"
            aria-label="Buscar objeto ou categoria"
            value={f.query}
            onChange={(e) => set({ query: e.target.value })}
          />
        </div>
      )}
      {filtered && (
        <div className="filterTag" role="status">
          <span>
            {f.category || "Todas as categorias"}
            {f.status
              ? f.status === "paid"
                ? " · Pagas"
                : f.status === "missing"
                  ? " · Valor a preencher"
                  : " · Pendentes"
              : ""}
            {rows.some((e) => e.cents !== null) ? " · " + display(sum(rows)) : ""}
          </span>
          <button className="p-button p-button-borderless textBtn" onClick={() => set(initialFilter)}>
            Limpar filtros <X size={14} />
          </button>
        </div>
      )}
      {rows.length ? (
        <>
          <table>
            <thead>
              <tr>
                {heading("name", "Objeto")}
                {heading("date", "Data")}
                {heading("category", "Categoria")}
                {heading("value", "Valor")}
                {heading("paid", "Status")}
                <th aria-label="Ações"></th>
              </tr>
            </thead>
            <tbody>
              {displayed.map((e) => (
                <tr key={e.id}>
                  <td className="cell-name">
                    <button
                      onClick={() => open({ type: "edit", entry: e })}
                      title={"Editar " + e.name}
                      aria-label={
                        e.monthly
                          ? "Editar " +
                            e.name +
                            " · Mensal, valor " +
                            (e.monthly === "fixed" ? "fixo" : "variável")
                          : undefined
                      }
                    >
                      <CategoryIcon category={e.category} />
                      <span>
                        <strong>
                          {e.monthly && <Repeat2 className="recurrenceMark" size={14} aria-hidden />}
                          {e.name}
                        </strong>
                        <small className="miniMeta">
                          {dayLabel(e.date)} · {e.category}
                        </small>
                        <TagBadges tags={e.tags}/>
                        {e.installment && <small className="shareText">Parcela {e.installment.index}/{e.installment.total}</small>}
                        {e.split > 1 && (
                          <small className="shareText">
                            {e.cents === null
                              ? "Dividida por " + e.split
                              : "1/" + e.split + " de " + display(e.cents)}
                          </small>
                        )}
                      </span>
                    </button>
                  </td>
                  <td className="cell-date">{dayLabel(e.date)}</td>
                  <td className="cell-category">{e.category}</td>
                  <td className="cell-value">
                    {e.cents === null ? (
                      <button
                        type="button"
                        className="setAmount"
                        aria-label={"Informar valor de " + e.name}
                        onClick={() => open({ type: "amount", entry: e })}
                      >
                        <Pencil size={13} />A preencher
                      </button>
                    ) : (
                      display(share(e)!)
                    )}
                  </td>
                  <td className="cell-status">
                    <Tick
                      className={
                        "state " + (e.paid ? "paid" : "pending") + (e.cents === null ? " needsAmount" : "")
                      }
                      title={e.cents === null ? "Informe o valor antes de marcar como paga" : undefined}
                      label={(e.paid ? "Marcar como pendente, " : "Marcar como paga, ") + e.name}
                      checked={e.paid}
                      disabled={busy || e.cents === null}
                      change={() => toggle(e)}
                    >
                      {e.paid ? "Pago" : "Pendente"}
                    </Tick>
                  </td>
                  <td className="cell-more">
                    <Pop label={"Ações de " + e.name} content={<Ellipsis />}>
                      {(close) => (
                        <div className="p-menu p-menu-touch menu">
                          <button
                            className="p-menu__item"
                            onClick={() => {
                              close();
                              open({ type: "edit", entry: e });
                            }}
                          >
                            <Pencil />
                            Editar
                          </button>
                          {!e.installment && <button
                            className="p-menu__item"
                            onClick={() => {
                              close();
                              open(
                                e.monthly
                                  ? { type: "edit", entry: e, editPlan: true }
                                  : { type: "duplicate", entry: e },
                              );
                            }}
                          >
                            {e.monthly ? (
                              <>
                                <Repeat2 />
                                Editar recorrência
                              </>
                            ) : (
                              <>
                                <Copy />
                                Duplicar
                              </>
                            )}
                          </button>}
                          <button
                            className="p-menu__item red"
                            onClick={() => {
                              close();
                              open({ type: "remove", entry: e });
                            }}
                          >
                            <Trash2 />
                            Excluir
                          </button>
                        </div>
                      )}
                    </Pop>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <footer className="tableFoot">
            <span>
              {page * size + 1}–{page * size + displayed.length} de {rows.length}
            </span>
            {!full && (
              <button
                className="p-button p-button-borderless textBtn"
                title="Copiar para os próximos meses"
                onClick={() => open({ type: "copy" })}
              >
                <Repeat2 size={16} />
                Duplicar mês
              </button>
            )}
            {rows.length > size && (
              <div>
                <button
                  aria-label="Página anterior"
                  className="p-button p-button-borderless p-button-icon-only iconBtn"
                  disabled={!page}
                  onClick={() => set({ page: page - 1 })}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="p-button p-button-borderless p-button-icon-only iconBtn"
                  aria-label="Próxima página"
                  disabled={(page + 1) * size >= rows.length}
                  onClick={() => set({ page: page + 1 })}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </footer>
        </>
      ) : (
        <div className="p-empty-state p-empty-state-compact empty">
          <span className="p-empty-state__glyph seal">
            <Inbox />
          </span>
          <h3 className="p-empty-state__title">
            {filtered ? "Nenhum resultado" : "Nenhuma despesa neste mês"}
          </h3>
          {filtered ? (
            <Button onClick={() => set(initialFilter)}>Limpar filtros</Button>
          ) : (
            <Button onClick={() => open({ type: "edit" })}>
              <Plus />
              Adicionar despesa
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
export function CategoryPanel({
  items,
  show,
  go,
}: {
  items: Entry[];
  show: Show;
  go: (c: Category) => void;
}) {
  const custom=useContext(CategoryContext);
  const groups = breakdown(items),
    total = sum(items);
  return (
    <div className="columns">
      <section className="panel groupPanel">
        <h2>Despesas por categoria</h2>
        {[...categories,...custom.map(c=>c.name)]
          .slice()
          .sort(
            (a, b) =>
              (groups.find((g) => g.category === b)?.total || 0) -
              (groups.find((g) => g.category === a)?.total || 0),
          )
          .map((c) => {
            const g = groups.find((x) => x.category === c);
            return (
              <button key={c} className="groupRow" onClick={() => go(c)}>
                <CategoryIcon category={c} />
                <span>
                  <b>{c}</b>
                  <small>
                    {g
                      ? g.len +
                        (g.len === 1 ? " despesa" : " despesas") +
                        " · " +
                        (g.missing ? g.missing + " a preencher" : Math.round(total ? (g.total / total) * 100 : 0) + "%")
                      : "Sem despesas"}
                  </small>
                </span>
                <span>
                  <b>{g && g.missing === g.len ? "A preencher" : show(g?.total || 0)}</b>
                  <small>{g?.missing ? "Total parcial" : show(g?.pending || 0) + " pendentes"}</small>
                </span>
                <ChevronRight />
              </button>
            );
          })}
      </section>
      <Donut items={items} show={show} go={go} />
    </div>
  );
}
export function Reports({
  ledger,
  month,
  show,
  go,
  open,
}: {
  ledger: Ledger;
  month: string;
  show: Show;
  go: (m: string) => void;
  open: Open;
}) {
  const all = ledger.months.map((m) => ({ m, ...stats(ledger.entries.filter((e) => e.date.startsWith(m))) })),
    max = Math.max(1, ...all.map((g) => g.total)),
    missing = all.reduce((n, g) => n + g.missing, 0);
  return (
    <section className="panel reports">
      <header>
        <h2>Resumo mensal</h2>
        <Button className="compact" onClick={() => open({ type: "export" })}>
          <Download />
          Exportar
        </Button>
      </header>
      {!!missing && (
        <p className="reportWarning">
          Totais parciais · {missing === 1 ? "1 valor a preencher" : missing + " valores a preencher"}.
        </p>
      )}
      <div className="reportRow reportLabels">
        <span>Mês</span>
        <span>Pago</span>
        <span>Pendente</span>
        <span>Total</span>
        <span />
      </div>
      {all.map((g) => (
        <button key={g.m} onClick={() => go(g.m)} className={"reportRow " + (g.m === month ? "active" : "")}>
          <b>
            {period(g.m)}
            {!!g.missing && <small>{g.missing} a preencher</small>}
          </b>
          <span>{show(g.amount)}</span>
          <span>{g.missing && g.missing === g.len - g.paid ? "—" : show(g.pending)}</span>
          <b>{g.missing && g.missing === g.len ? "—" : show(g.total)}</b>
          <ChevronRight size={17} />
          <i className="track">
            <i style={{ width: (g.total / max) * 100 + "%" }} />
          </i>
        </button>
      ))}
      <div className="reportRow">
        <b>Acumulado</b>
        <b>{show(sum(ledger.entries.filter((e) => e.paid)))}</b>
        <b>{show(sum(ledger.entries.filter((e) => !e.paid)))}</b>
        <b>{show(sum(ledger.entries))}</b>
      </div>
    </section>
  );
}
