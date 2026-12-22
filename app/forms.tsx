"use client";
import { useState } from "react";
import {
  UsersRound,
  Check,
  FileSpreadsheet,
  FileJson,
  FileText,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  ChevronDown,
  Repeat2,
} from "lucide-react";
import { Select, Button, Modal, HelpText, Note, Switch, Tick } from "./ui";
import {
  type Entry,
  type Op,
  type Ledger,
  type Mode,
  planFor,
  dueDate,
  isMonth,
  type Category,
  categories,
  parseMoney,
  money,
  monthsPT,
  period,
  moveDate,
  increment,
  share,
  isDate,
  dateBR,
} from "@/lib/ledger";
export type Popup = {
  type:
    | "edit"
    | "amount"
    | "remove"
    | "duplicate"
    | "copy"
    | "export"
    | "month"
    | "help"
    | "policy"
    | "cookies"
    | "demo"
    | "exit";
  entry?: Entry;
  editPlan?: boolean;
};
type Submit = (op: Op, success: string, month?: string) => Promise<boolean>;
type Props = {
  start: () => void;
  allMonths: boolean;
  popup: Popup;
  month: string;
  busy: boolean;
  error: string;
  close: () => void;
  submit: Submit;
  ledger: Ledger;
  filtered: Entry[];
  pick: (m: string) => void;
  demo: boolean;
  announce: (s: string) => void;
};
function dateDefault(month: string) {
  const now = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return now.startsWith(month) ? now : month + "-01";
}
export function Manage({
  start,
  allMonths,
  popup,
  month,
  busy,
  error,
  close,
  submit,
  ledger,
  filtered,
  pick,
  demo,
  announce,
}: Props) {
  const entry = popup.entry;
  const [name, setName] = useState(entry?.name || ""),
    [date, setDate] = useState(entry?.date || dateDefault(month)),
    [category, setCategory] = useState<Category>(entry?.category || "Moradia"),
    [paid, pay] = useState(!!entry?.paid),
    [amount, setAmount] = useState(
      entry?.cents != null ? (entry.cents / 100).toFixed(2).replace(".", ",") : "",
    );
  const plan = entry && planFor(ledger, entry);
  const [schedule, setSchedule] = useState(!!popup.editPlan),
    [mode, setMode] = useState<Mode>(entry?.monthly || "fixed"),
    [until, setUntil] = useState(
      plan?.until && entry && plan.until > entry.date.slice(0, 7) ? plan.until : "",
    ),
    [following, setFollowing] = useState(false);
  const base = date.slice(0, 7),
    valid = isDate(date);
  const day = valid ? (plan && date === dueDate(base, plan.day) ? plan.day : +date.slice(8)) : null;
  const variable = schedule ? mode === "variable" : entry?.monthly === "variable" || entry?.cents === null;
  const blank = variable && amount.trim() === "";
  const originalShare = entry ? share(entry) : null;
  const untilOptions = valid
    ? Array.from({ length: 36 }, (_, i) => increment(base, i + 1)).filter(isMonth)
    : [];
  const [split, setSplit] = useState(String(entry?.split || 2)),
    [dividing, divide] = useState((entry?.split || 1) > 1),
    [repeat, setRepeat] = useState("1"),
    [m, setM] = useState(increment(ledger.months.at(-1)!, 1));
  const [scope, scopeSet] = useState(
      allMonths
        ? "all"
        : filtered.length
          ? "filtered"
          : ledger.entries.some((e) => e.date.startsWith(month))
            ? "month"
            : "all",
    ),
    [format, setFormat] = useState("xlsx"),
    [local, setLocal] = useState("");
  const cents = parseMoney(amount),
    parts = dividing ? +split : 1,
    source = entry?.date.slice(0, 7) || month;
  function actions(title: string, danger = false) {
    return (
      <>
        <Note error={local || error} />
        <div className="actions">
          <Button disabled={busy} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" kind={danger ? "danger" : "primary"} disabled={busy}>
            {busy ? "Aguarde…" : title}
          </Button>
        </div>
      </>
    );
  }
  function form(title: string, action: () => void, children: React.ReactNode) {
    return (
      <Modal title={title} close={close} busy={busy}>
        <form
          className={"stack" + (popup.type === "edit" ? " entryForm" : "")}
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) {
              setLocal("");
              action();
            }
          }}
        >
          {children}
        </form>
      </Modal>
    );
  }
  if (popup.type === "amount" && entry)
    return form(
      "Informar valor",
      () => {
        if (!cents || cents < parts) {
          setLocal("Informe um valor válido. Cada parte deve ter pelo menos R$ 0,01.");
          return;
        }
        submit(
          { op: "save", id: entry.id, entry: { name, date, category, split: parts, cents, paid } },
          paid ? "Valor salvo e conta marcada como paga." : "Valor do mês salvo.",
        );
      },
      <>
        <div className="boxText">
          <CalendarDays size={21} />
          <span>
            <b>{name}</b>
            <small>{dateBR(date)} · Apenas este mês</small>
          </span>
        </div>
        <label className="field">
          Valor do mês (R$)
          <input
            data-focus="amount"
            required
            className="p-field p-field-touch"
            inputMode="decimal"
            value={amount}
            placeholder="0,00"
            maxLength={18}
            onChange={(e) => {
              setAmount(e.target.value);
              if (!e.target.value.trim()) pay(false);
            }}
          />
        </label>
        {parts > 1 && (
          <p className="helper">
            Divisão entre {parts} pessoas. Sua parte fica em{" "}
            {cents >= parts ? money(Math.round(cents / parts)) : "aberto"}.
          </p>
        )}
        <label className={"checkRow" + (cents < parts ? " needsAmount" : "")}>
          <Tick
            label="Já está paga"
            checked={cents >= parts && paid}
            disabled={cents < parts}
            change={() => pay(!paid)}
          />{" "}
          Já está paga
        </label>
        {actions("Salvar valor")}
      </>,
    );
  if (popup.type === "edit")
    return form(
      entry ? "Editar despesa" : "Nova despesa",
      () => {
        if (
          !name.trim() ||
          !valid ||
          (!blank && (!cents || cents < parts)) ||
          !Number.isInteger(parts) ||
          parts < 1 ||
          parts > 100
        ) {
          setLocal("Confira o nome, a data e o valor. Cada parte deve ter pelo menos R$ 0,01.");
          return;
        }
        if (/@|\b(?:\d[. /-]?){11,19}\b/.test(name)) {
          setLocal("Use um nome simples, sem e-mail, documentos ou números bancários.");
          return;
        }
        submit(
          {
            op: "save",
            id: entry?.id,
            entry: {
              name: name.trim(),
              date,
              cents: blank ? null : cents,
              split: parts,
              category,
              paid: !blank && paid,
            },
            ...(schedule ? { recurrence: { mode, until: until || undefined } } : {}),
          },
          schedule ? "Recorrência mensal salva." : entry ? "Despesa atualizada." : "Despesa adicionada.",
          date.slice(0, 7),
        );
      },
      <>
        {demo && (
          <p className="demoInfo">
            Demonstração temporária.{" "}
            <button type="button" className="textBtn" onClick={start}>
              Voltar ao acesso
            </button>
          </p>
        )}
        <label className="field">
          Objeto da despesa
          <input
            required
            autoFocus
            maxLength={64}
            value={name}
            className="p-field p-field-touch"
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex. Supermercado"
            autoComplete="off"
          />
        </label>
        <div className="fieldPair">
          <label className="field">
            Data
            <input
              className="p-field p-field-touch"
              type="date"
              min={plan ? source + "-01" : "1900-01-01"}
              max={plan ? dueDate(source, 31) : "2199-12-31"}
              value={date}
              required
              onChange={(e) => {
                const next = e.target.value;
                setDate(next);
                if (isDate(next) && until && (until <= next.slice(0, 7) || until > increment(next, 36)))
                  setUntil("");
              }}
            />
          </label>
          <label className="field">
            {variable ? "Valor do mês (R$)" : "Valor total (R$)"}
            <input
              required={!variable}
              className="p-field p-field-touch"
              inputMode="decimal"
              value={amount}
              placeholder={variable ? "A preencher" : "0,00"}
              maxLength={18}
              onChange={(e) => {
                setAmount(e.target.value);
                if (!e.target.value.trim()) pay(false);
              }}
            />
          </label>
        </div>
        <label className="field">
          Categoria
          <Select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </label>
        <div className="recurringBox">
          {plan ? (
            <label className="field">
              <span className="planHeading">
                <Repeat2 size={17} /> Todo dia {plan.day} · Valor {plan.cents === null ? "variável" : "fixo"}
              </span>
              <Select
                aria-label="Aplicar alterações"
                value={schedule ? "future" : "one"}
                onChange={(e) => setSchedule(e.target.value === "future")}
              >
                <option value="one">Alterar só este mês</option>
                <option value="future">Alterar este e os próximos meses</option>
              </Select>
            </label>
          ) : (
            <div className="spread lineRow">
              <span>
                <Repeat2 /> Repetir todo mês
              </span>
              <Switch label="Repetir todo mês" on={schedule} change={() => setSchedule(!schedule)} />
            </div>
          )}
          {schedule && (
            <>
              <div className="priceChoice" role="group" aria-label="Valor da recorrência">
                {(["fixed", "variable"] as const).map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={mode === value}
                    onClick={() => setMode(value)}
                  >
                    {value === "fixed" ? "Valor fixo" : "Valor variável"}
                  </button>
                ))}
              </div>
              <p className="helper" aria-live="polite">
                {day ? <b>Todo dia {day}. </b> : null}
                {variable
                  ? "Você pode deixar o valor em branco. Nos próximos meses, preencha quando souber."
                  : "O mesmo valor se repete nos próximos meses."}
                {day && day > 28 ? " Em meses mais curtos, vale o último dia." : ""}
              </p>
              <label className="field planEnd">
                Término
                <Select value={until} onChange={(e) => setUntil(e.target.value)}>
                  <option value="">Sem término</option>
                  {untilOptions.map((m) => (
                    <option key={m} value={m}>
                      Até {period(m, true).toLowerCase()}
                    </option>
                  ))}
                </Select>
              </label>
              {plan && (
                <p className="helper">
                  Nos próximos meses, os pagamentos e as edições manuais serão mantidos.
                </p>
              )}
            </>
          )}
        </div>
        <div className="spread lineRow">
          <span>
            <UsersRound /> Dividir despesa
          </span>
          <Switch label="Dividir despesa" on={dividing} change={() => divide(!dividing)} />
        </div>
        {dividing && (
          <div className="partBox">
            <label className="field">
              Pessoas
              <input
                type="number"
                min={2}
                max={100}
                value={split}
                required
                className="p-field p-field-touch"
                onChange={(e) => setSplit(e.target.value)}
              />
            </label>
            <span>
              Sua parte<b>{blank ? "A preencher" : money(parts >= 2 ? Math.round(cents / parts) : 0)}</b>
            </span>
          </div>
        )}
        <label className={"checkRow" + (blank ? " needsAmount" : "")}>
          <Tick label="Já está paga" checked={!blank && paid} disabled={blank} change={() => pay(!paid)} /> Já
          está paga
          {blank && <small>Informe o valor para pagar.</small>}
        </label>
        <HelpText />
        {actions(entry ? "Salvar alterações" : "Salvar despesa")}
      </>,
    );
  if (popup.type === "remove" && entry)
    return form(
      "Excluir despesa?",
      () =>
        submit(
          { op: "delete", id: entry.id, following },
          following ? "Recorrência encerrada." : "Despesa excluída.",
        ),
      <>
        <p>
          Você vai excluir <b>{entry.name}</b> de {dateBR(entry.date)}{" "}
          {originalShare === null ? "com valor a preencher" : "no valor de " + money(originalShare)}.
        </p>
        {plan && (
          <label className="field">
            Excluir
            <Select
              value={following ? "next" : "one"}
              onChange={(e) => setFollowing(e.target.value === "next")}
            >
              <option value="one">Só este lançamento</option>
              <option value="next">Este e as próximas previsões</option>
            </Select>
          </label>
        )}
        <p className="helper">
          {following
            ? "A recorrência será encerrada. Os próximos lançamentos já pagos ou editados serão mantidos."
            : "Os outros meses serão mantidos."}
        </p>
        {actions(following ? "Excluir e encerrar" : "Excluir despesa", true)}
      </>,
    );
  if (popup.type === "duplicate" || popup.type === "copy")
    return form(
      entry ? "Duplicar despesa" : "Duplicar mês",
      () => {
        submit(
          entry ? { op: "duplicate", id: entry.id, n: +repeat } : { op: "copy", month, n: +repeat },
          "Cópias criadas como pendentes.",
        );
      },
      <>
        <div className="boxText">
          <Repeat2 />
          <span>
            {entry ? (
              <>
                <b>{entry.name}</b>
                <small>
                  {originalShare === null ? "A preencher" : money(originalShare)} · {dateBR(entry.date)}
                </small>
              </>
            ) : (
              <>
                Todas as despesas de <b>{period(month, true).toLowerCase()}</b>
              </>
            )}
          </span>
        </div>
        <label className="field">
          Quantos meses seguintes?
          <input
            className="p-field p-field-touch"
            type="number"
            min="1"
            max="36"
            required
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
        </label>
        {+repeat >= 1 && +repeat <= 36 && (
          <p>
            {+repeat === 1
              ? "Em " + period(increment(source, 1), true).toLowerCase()
              : "De " + period(increment(source, 1)) + " até " + period(increment(source, +repeat))}
            {entry ? " • Primeira cópia em " + dateBR(moveDate(entry.date, 1)) : ""}.
          </p>
        )}
        <p className="helper">
          As cópias começam pendentes. Se o dia não existir, será usado o último dia do mês. Meses já copiados
          serão ignorados.{!entry && " As contas recorrentes seguem a própria regra."}
        </p>
        {actions("Duplicar")}
      </>,
    );
  if (popup.type === "month")
    return form(
      "Adicionar mês",
      () => {
        if (ledger.months.includes(m)) {
          pick(m);
          close();
        } else submit({ op: "addMonth", month: m }, "Mês adicionado.", m);
      },
      <>
        <label className="field">
          Mês e ano
          <input
            type="month"
            className="p-field p-field-touch"
            value={m}
            required
            min="1900-01"
            max="2199-12"
            onChange={(e) => setM(e.target.value)}
          />
        </label>
        {actions(ledger.months.includes(m) ? "Abrir mês" : "Adicionar mês")}
      </>,
    );
  if (popup.type === "export") {
    const list =
      scope === "filtered"
        ? filtered
        : ledger.entries
            .filter((e) => scope === "all" || e.date.startsWith(month))
            .sort((a, b) => a.date.localeCompare(b.date));
    return form(
      "Exportar despesas",
      async () => {
        if (!list.length) {
          setLocal("Não há despesas no período selecionado.");
          return;
        }
        try {
          const mod = await import("@/lib/export");
          mod.download(
            list,
            format,
            (demo ? "exemplo-" : "") + (scope === "all" ? "todos-os-meses" : month),
            scope === "all" ? ledger.months : [month],
          );
          close();
          announce("Arquivo gerado.");
        } catch {
          setLocal("Não foi possível gerar o arquivo. Tente novamente.");
        }
      },
      <>
        <label className="field">
          Período
          <Select value={scope} onChange={(e) => scopeSet(e.target.value)}>
            {!allMonths && <option value="filtered">Tabela atual com filtros</option>}
            <option value="month">{period(month, true)} completo</option>
            <option value="all">Todos os meses</option>
          </Select>
        </label>
        <div className="formats">
          {(
            [
              ["xlsx", "Excel", FileSpreadsheet],
              ["csv", "CSV", FileText],
              ["json", "JSON", FileJson],
            ] as const
          ).map(([key, title, Icon]) => (
            <button
              type="button"
              key={key}
              className={format === key ? "selected" : ""}
              aria-pressed={format === key}
              onClick={() => setFormat(key)}
            >
              <Icon />
              {title}
              {format === key && <Check size={16} />}
            </button>
          ))}
        </div>
        <p>
          {list.length} {list.length === 1 ? "despesa selecionada" : "despesas selecionadas"}
          {demo ? " na demonstração" : ""}. O arquivo inclui os valores completos e a sua parte, sem proteção
          por senha.
        </p>
        {actions("Baixar " + (format === "xlsx" ? "Excel" : format.toUpperCase()))}
      </>,
    );
  }
  return null;
}
export function MonthPicker({
  month,
  months,
  pick,
  add,
}: {
  month: string;
  months: string[];
  pick: (m: string) => void;
  add: () => void;
}) {
  const [open, toggle] = useState(false),
    [year, setYear] = useState(+month.slice(0, 4));
  const list = Array.from(new Set(months.map((m) => Number(m.slice(0, 4))))),
    index = months.indexOf(month);
  function arrow(dir: number) {
    const next = months[index + dir];
    return (
      <button
        className="iconBtn"
        title={dir === 1 ? "Próximo mês" : "Mês anterior"}
        aria-label={dir === 1 ? "Próximo mês" : "Mês anterior"}
        disabled={!next}
        onClick={() => pick(next)}
      >
        {dir === 1 ? <ChevronRight /> : <ChevronLeft />}
      </button>
    );
  }
  return (
    <div className="monthPicker">
      {arrow(-1)}
      <button
        className="middle"
        aria-label={"Selecionar mês, " + period(month, true)}
        onClick={() => {
          setYear(+month.slice(0, 4));
          toggle(true);
        }}
      >
        <CalendarDays size={17} />
        {period(month)}
        <ChevronDown size={15} />
      </button>
      {arrow(1)}
      {open && (
        <Modal title="Selecionar mês" close={() => toggle(false)}>
          <div className="stack">
            <div className="spread">
              <button
                className="iconBtn"
                disabled={year === list[0]}
                onClick={() => setYear(list[list.indexOf(year) - 1])}
                aria-label="Ano anterior"
              >
                <ChevronLeft />
              </button>
              <strong>{year}</strong>
              <button
                className="iconBtn"
                disabled={year === list.at(-1)}
                onClick={() => setYear(list[list.indexOf(year) + 1])}
                aria-label="Próximo ano"
              >
                <ChevronRight />
              </button>
            </div>
            <div className="months">
              {monthsPT.map((label, i) => {
                const val = year + "-" + String(i + 1).padStart(2, "0");
                return (
                  <Button
                    key={label}
                    disabled={!months.includes(val)}
                    kind={month === val ? "primary" : ""}
                    onClick={() => {
                      pick(val);
                      toggle(false);
                    }}
                  >
                    {label.slice(0, 3)}
                  </Button>
                );
              })}
            </div>
            <Button
              onClick={() => {
                toggle(false);
                add();
              }}
            >
              <CalendarPlus />
              Adicionar outro mês
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
