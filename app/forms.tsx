"use client";
import { useState } from "react";
import {
  UsersRound,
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
import { invoiceDate } from "@/lib/accounts";
import { TagPicker } from "./tags";
import { EntrySuggestions } from "./suggestions";
import { DateField } from "./calendar";
import {
  changeProblems,
  type Entry,
  type Op,
  type Ledger,
  type Mode,
  planFor,
  dueDate,
  isMonth,
  type Category,
  allCategories,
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
  subscription?: boolean;
  cardId?:string;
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
    [category, setCategory] = useState<Category>(entry?.category || (popup.subscription?"Outras assinaturas":"Moradia")),
    [paid, pay] = useState(!!entry?.paid),
    [amount, setAmount] = useState(
      entry?.cents != null ? (entry.cents / 100).toFixed(2).replace(".", ",") : "",
    );
  const [tags,setTags]=useState<string[]>(entry?.tags||[]);
  const [suggestionClosed,setSuggestionClosed]=useState(false);
  const [walletId,setWalletId]=useState(entry?.walletId||"");
  const [cardId,setCardId]=useState(entry?.cardId||popup.cardId||"");
  const [purchase,setPurchase]=useState("");
  const card=ledger.cards?.find(c=>c.id===cardId);
  const plan = entry && planFor(ledger, entry);
  const [installments,setInstallments]=useState("1");
  const [schedule, setSchedule] = useState(!!popup.editPlan || !!popup.subscription),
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
  const [exporting, setExporting] = useState(false);
  const working = busy || exporting;
  const cents = parseMoney(amount),
    parts = dividing ? +split : 1,
    source = entry?.date.slice(0, 7) || month;
  function actions(title: string, danger = false) {
    return (
      <>
        <Note error={local || error} />
        <div className="actions">
          <Button disabled={working} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" kind={danger ? "danger" : "primary"} disabled={working}>
            {exporting ? "Preparando…" : busy ? "Aguarde…" : title}
          </Button>
        </div>
      </>
    );
  }
  function form(title: string, action: () => void, children: React.ReactNode) {
    return (
      <Modal title={title} close={close} busy={working}>
        <form
          noValidate
          onChange={() => setLocal("")}
          className={"stack" + (popup.type === "edit" ? " entryForm" : "")}
          onSubmit={(e) => {
            e.preventDefault();
            if (!working) {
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
        if (!cents) return setLocal(changeProblems.cents);
        if (cents < parts) return setLocal(changeProblems.entry);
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
        <label className="p-label field">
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
        <Tick
          className={"checkRow" + (cents < parts ? " needsAmount" : "")}
          label="Já está paga"
          checked={cents >= parts && paid}
          disabled={cents < parts}
          change={() => pay(!paid)}
        />
        {actions("Salvar valor")}
      </>,
    );
  if (popup.type === "edit")
    return form(
      entry ? "Editar despesa" : "Nova despesa",
      () => {
        if (!name.trim()) return setLocal("Digite o nome da despesa, como Luz ou Internet.");
        if (/@|\b(?:\d[. /-]?){11,19}\b/.test(name)) return setLocal(changeProblems.name);
        if (!valid) return setLocal(changeProblems.date);
        if (plan && base !== source) return setLocal("Escolha um dia dentro do mês desta despesa.");
        if (dividing && (!Number.isInteger(parts) || parts < 2 || parts > 100))
          return setLocal(changeProblems.split);
        if (!blank && !cents) return setLocal(changeProblems.cents);
        if (!blank && cents < parts) return setLocal(changeProblems.entry);
        if(!entry&&+installments>1){
          if(!Number.isInteger(+installments)||+installments>36||cents<parts*+installments)return setLocal("Informe um valor suficiente e de 2 a 36 parcelas.");
          void submit({op:"installments",n:+installments,entry:{name:name.trim(),date,cents,split:parts,category,paid,tags,walletId:walletId||null,cardId:cardId||null}},installments+" parcelas criadas.",base);return;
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
              category, tags,
              paid: !blank && paid,
              walletId:walletId||null,cardId:cardId||null,
            },
            ...(schedule ? { recurrence: { mode, until: until || undefined } } : {}),
          },
          schedule
            ? variable
              ? "Despesa salva. Preencha o valor a cada mês."
              : "Despesa salva. O valor se repetirá todo mês."
            : entry
              ? "Despesa atualizada."
              : "Despesa adicionada.",
          date.slice(0, 7),
        );
      },
      <>
        {demo && (
          <p className="demoInfo">
            Demonstração temporária.{" "}
            <button type="button" className="p-button p-button-borderless textBtn" onClick={start}>
              Voltar ao acesso
            </button>
          </p>
        )}
        <label className="p-label field">
          Objeto da despesa
          <input
            required
            autoFocus
            maxLength={64}
            value={name}
            className="p-field p-field-touch"
            onChange={(e) => {setName(e.target.value);setSuggestionClosed(false);}}
            placeholder="Ex. Supermercado"
            autoComplete="off"
          />
        </label>
        {!entry&&!suggestionClosed&&<EntrySuggestions ledger={ledger} query={name} kind="expense" choose={s=>{setName(s.name);if(s.category)setCategory(s.category);setSuggestionClosed(true);}}/>}
        <div className="fieldPair">
          <DateField
            min={plan ? source + "-01" : "1900-01-01"}
            max={plan ? dueDate(source, 31) : "2199-12-31"}
            value={date}
            change={(next) => {
              setDate(next);
              setLocal("");
              if (isDate(next) && until && (until <= next.slice(0, 7) || until > increment(next, 36)))
                setUntil("");
            }}
          />
          <label className="p-label field">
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
        <label className="p-label field">
          Categoria
          <Select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {allCategories(ledger).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          {category === "Cartão de crédito" && (
            <small className="p-sublabel">Se registrar a fatura inteira, não registre as mesmas compras separadamente.</small>
          )}
        </label>
        <TagPicker ledger={ledger} tags={tags} change={setTags}/>
        {!!ledger.wallets?.length&&<label className="p-label field">Carteira do pagamento<Select value={walletId} onChange={e=>setWalletId(e.target.value)}><option value="">Sem carteira</option>{ledger.wallets.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</Select></label>}
        {!!ledger.cards?.length&&<label className="p-label field">Cartão / fatura<Select value={cardId} onChange={e=>setCardId(e.target.value)}><option value="">Sem cartão vinculado</option>{ledger.cards.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</Select></label>}
        {card&&!entry&&<div className="recurringBox stack"><div className="field"><span>Data da compra (opcional)</span><DateField value={purchase} change={setPurchase} min="1900-01-01" max="2199-12-31"/></div><Button disabled={!isDate(purchase)} onClick={()=>{const d=invoiceDate(purchase,card);if(isDate(d))setDate(d);}}>Calcular data de vencimento</Button><small>A data do lançamento representa o vencimento da fatura. Confira a data antes de salvar; não registre a fatura inteira novamente.</small></div>}
        {!entry && <label className="p-label field">Parcelamento
          <Select value={installments} onChange={e=>{setInstallments(e.target.value);if(e.target.value!=="1")setSchedule(false);}}>
            <option value="1">À vista (1 parcela)</option>
            {Array.from({length:35},(_,i)=>i+2).map(n=><option key={n} value={n}>{n} parcelas mensais</option>)}
          </Select>
          {+installments>1&&<small className="p-sublabel">Informe o valor total da compra. {cents>0?money(Math.floor(cents/+installments))+" por parcela, com eventual ajuste de centavos.":""} Apenas a primeira pode começar paga.</small>}
        </label>}
        {(!entry?.installment && +installments===1) && <div className="recurringBox">
          {plan ? (
            <label className="p-label field">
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
              <div
                className="p-segmented p-segmented-touch p-segmented-touch-xlarge priceChoice"
                role="group"
                aria-label="Valor da recorrência"
              >
                {(["fixed", "variable"] as const).map((value) => (
                  <label className="p-segment" key={value}>
                    <input
                      type="radio"
                      name="recorrencia"
                      value={value}
                      checked={mode === value}
                      onChange={() => setMode(value)}
                    />
                    <span>{value === "fixed" ? "Valor fixo" : "Valor variável"}</span>
                  </label>
                ))}
              </div>
              <p className="helper" aria-live="polite">
                {day ? <b>Todo dia {day}. </b> : null}
                {variable
                  ? "Você pode deixar o valor em branco. Nos próximos meses, preencha quando souber."
                  : "O mesmo valor se repete nos próximos meses."}
                {day && day > 28 ? " Em meses mais curtos, vale o último dia." : ""}
              </p>
              <label className="p-label field planEnd">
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
        </div>}
        {entry?.installment&&<p className="helper">Parcela {entry.installment.index} de {entry.installment.total}. As outras parcelas não serão alteradas.</p>}
        <div className="spread lineRow">
          <span>
            <UsersRound /> Dividir despesa
          </span>
          <Switch label="Dividir despesa" on={dividing} change={() => divide(!dividing)} />
        </div>
        {dividing && (
          <div className="partBox">
            <label className="p-label field">
              Pessoas
              <input
                type="number"
                inputMode="numeric"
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
        <Tick
          className={"checkRow" + (blank ? " needsAmount" : "")}
          label="Já está paga"
          checked={!blank && paid}
          disabled={blank}
          change={() => pay(!paid)}
        >
          Já está paga
          {blank && <small>Informe o valor para pagar.</small>}
        </Tick>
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
          following ? "Despesa excluída e repetição mensal encerrada." : "Despesa excluída.",
        ),
      <>
        <p>
          Você vai excluir <b>{entry.name}</b> de {dateBR(entry.date)}{" "}
          {originalShare === null ? "com valor a preencher" : "no valor de " + money(originalShare)}.
        </p>
        {plan && (
          <label className="p-label field">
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
        <p className="helper">Você terá 15 segundos para desfazer antes de confirmar a exclusão. Se fechar ou recarregar a página nesse prazo, ela será cancelada.</p>
        {actions(following ? "Excluir e encerrar" : "Excluir despesa", true)}
      </>,
    );
  if (popup.type === "duplicate" || popup.type === "copy")
    return form(
      entry ? "Duplicar despesa" : "Duplicar mês",
      () => {
        if (!Number.isInteger(+repeat) || +repeat < 1 || +repeat > 36) return setLocal(changeProblems.n);
        if (!isMonth(increment(source, +repeat)))
          return setLocal("Escolha um período que termine até dezembro de 2199.");
        submit(
          entry ? { op: "duplicate", id: entry.id, n: +repeat } : { op: "copy", month, n: +repeat },
          entry && +repeat === 1
            ? "Despesa copiada para o próximo mês como pendente."
            : "Cópias criadas. Elas ficam pendentes até você marcar o pagamento.",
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
        <label className="p-label field">
          Quantos meses seguintes?
          <input
            className="p-field p-field-touch"
            type="number"
            inputMode="numeric"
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
          serão ignorados.{!entry && " Contas parceladas são ignoradas e as recorrentes seguem a própria regra."}
        </p>
        {actions("Duplicar")}
      </>,
    );
  if (popup.type === "month")
    return form(
      "Adicionar mês",
      () => {
        if (!isMonth(m)) return setLocal(changeProblems.month);
        if (ledger.months.includes(m)) {
          pick(m);
          close();
        } else submit({ op: "addMonth", month: m }, period(m, true) + " foi adicionado ao calendário.", m);
      },
      <>
        <label className="p-label field">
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
          setLocal("Não há despesas para exportar. Escolha outro período ou ajuste os filtros.");
          return;
        }
        setExporting(true);
        try {
          const mod = await import("@/lib/export");
          await mod.download(
            list,
            format,
            (demo ? "exemplo-" : "") + (scope === "all" ? "todos-os-meses" : month),
            scope === "all" ? ledger.months : [month],
          );
          close();
          announce(
            "Arquivo " +
              (format === "xlsx" ? "Excel" : format.toUpperCase()) +
              " pronto. Confira os downloads do navegador.",
          );
        } catch {
          setLocal("Não conseguimos criar o arquivo. Tente de novo ou escolha outro formato.");
        } finally {
          setExporting(false);
        }
      },
      <>
        <label className="p-label field">
          Período
          <Select value={scope} disabled={exporting} onChange={(e) => scopeSet(e.target.value)}>
            {!allMonths && <option value="filtered">Tabela atual com filtros</option>}
            <option value="month">{period(month, true)} completo</option>
            <option value="all">Todos os meses</option>
          </Select>
        </label>
        <div className="formats" role="group" aria-label="Formato do arquivo">
          {(
            [
              ["xlsx", "Excel", FileSpreadsheet],
              ["csv", "CSV", FileText],
              ["pdf", "PDF editável", FileText],
              ["json", "JSON", FileJson],
            ] as const
          ).map(([key, title, Icon]) => (
            <label className="p-radio" key={key}>
              <input
                type="radio"
                name="formato"
                value={key}
                checked={format === key}
                disabled={exporting}
                onChange={() => setFormat(key)}
              />
              <span />
              <Icon aria-hidden="true" />
              {title}
            </label>
          ))}
        </div>
        <p className="p-sublabel">
          {format === "xlsx" ? "Tabela editável com filtros, cabeçalho roxo e linhas alternadas." : format === "csv" ? "Arquivo de texto separado por ponto e vírgula; não mantém cores nem estilos." : format === "pdf" ? "Relatório com campos preenchíveis. Use um leitor de PDF compatível e salve a cópia. Alterações não voltam ao sistema nem recalculam os valores. Alguns símbolos especiais podem ser substituídos." : "Dados estruturados para integração."}
        </p>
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
        className="p-button p-button-borderless p-button-icon-only iconBtn"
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
                className="p-button p-button-borderless p-button-icon-only iconBtn"
                disabled={year === list[0]}
                onClick={() => setYear(list[list.indexOf(year) - 1])}
                aria-label="Ano anterior"
              >
                <ChevronLeft />
              </button>
              <strong>{year}</strong>
              <button
                className="p-button p-button-borderless p-button-icon-only iconBtn"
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
