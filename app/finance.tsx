import { useState, useEffect, lazy, Suspense, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesColumn,
  Pencil,
  Plus,
  Target,
  Trash2,
  Wallet,
  Tag,
  PiggyBank, Repeat2,
} from "lucide-react";
import {
  allCategories, subscriptionCategories,
  categoryIcons,
  dateBR,
  dueDate,
  isDate,
  monthlyBalance,
  parseMoney,
  period,
  projection,
  share,
  sum,
  type Budget,
  type CustomCategory,
  type Goal,
  type Income,
  type Ledger,
  type Op,
  type Entry,
} from "@/lib/ledger";
import {
  Button,
  CategoryIcon,
  customIcons,
  Modal,
  Note,
  Select,
  Tick,
} from "./ui";
const LoansPanel=lazy(()=>import("./loans").then(m=>({default:m.LoansPanel})));
const InsightsPanel=lazy(()=>import("./insights").then(m=>({default:m.InsightsPanel})));
const AccountsPanel=lazy(()=>import("./accounts").then(m=>({default:m.AccountsPanel})));
import { accumulated } from "@/lib/accounts";
import { reserveEstimate } from "@/lib/planning";
import { TagPicker, TagBadges } from "./tags";
import { EntrySuggestions } from "./suggestions";
import { DateField } from "./calendar";

export type FinanceTab =
  | "reports"
  | "income"
  | "goals"
  | "projection"
  | "calendar"
  | "subscriptions"
  | "accounts"
  | "insights"
  | "loans";
export type Submit = (
  op: Op,
  success: string,
  month?: string,
) => Promise<boolean>;
type Props = {
  ledger: Ledger;
  month: string;
  show: (n: number) => string;
  submit: Submit;
  busy: boolean;
};
const tabs: [FinanceTab, string][] = [
  ["reports", "Resumo"],
  ["income", "Receitas"],
  ["goals", "Metas"],
  ["projection", "Projeção"],
  ["calendar", "Calendário"],
  ["subscriptions","Assinaturas"],
  ["accounts","Carteiras e cartões"],
  ["insights","Análises"],
  ["loans","Empréstimos"],
];
// Os segmentos deslizantes do Puppertino são de uma linha. Para oito opções,
 // os botões de toque individuais permitem várias linhas sem sobrepor os rótulos.
export function FinanceTabs({tab,setTab}:{tab:FinanceTab;setTab:(tab:FinanceTab)=>void}){
  return <nav className="financeTabs" aria-label="Gestão financeira">
    {tabs.map(([k,label])=><Button key={k} kind={tab===k?"primary":""} aria-current={tab===k?"page":undefined} className="financeTab" onClick={()=>setTab(k)}>{label}</Button>)}
  </nav>;
}
const iconsPT = {
  tag: "Etiqueta",
  house: "Casa",
  food: "Alimentação",
  car: "Transporte",
  health: "Saúde",
  shopping: "Compras",
  education: "Educação",
  work: "Trabalho",
  travel: "Viagem",
  gift: "Presente",
};
const decimal = (n: number) => (n / 100).toFixed(2).replace(".", ",");
const currencies = (
  label: string,
  value: string,
  change: (v: string) => void,
) => (
  <label className="p-label field">
    {label}
    <input
      className="p-field p-field-touch"
      inputMode="decimal"
      value={value}
      onChange={(e) => change(e.target.value)}
      placeholder="0,00"
      maxLength={18}
      required
    />
  </label>
);
export function BalanceCard({
  ledger,
  month,
  show,
  go,
}: {
  ledger: Ledger;
  month: string;
  show: Props["show"];
  go: (tab: FinanceTab) => void;
}) {
  const b = monthlyBalance(ledger, month);
  const a=accumulated(ledger,month);
  return (
    <section className="panel financeBalance stack">
      <header className="spread">
        <h2>
          <Wallet size={21} /> Saldo do mês
        </h2>
        <Button className="compact" onClick={() => go("income")}>
          <Plus size={17} /> Receita
        </Button>
      </header>
      <div className="balanceGrid">
        <div>
          <small>
            <ArrowDownLeft /> Receitas previstas
          </small>
          <strong>{show(b.revenue)}</strong>
        </div>
        <div>
          <small>
            <ArrowUpRight /> Despesas previstas
          </small>
          <strong>{show(b.cost)}</strong>
        </div>
        <div className="balanceResult">
          <small>Saldo previsto</small>
          <strong>{show(b.balance)}</strong>
        </div>
        <div>
          <small>Saldo realizado</small>
          <strong>{show(b.cash)}</strong>
          <small>Recebido menos pago{b.loanNet!==0?" e empréstimos":""}</small>
        </div>
      </div>
      {b.loanNet!==0&&<p className="helper">Movimentação de empréstimos neste mês: {show(b.loanNet)}. Não é receita nem despesa.</p>}
      <div className="balanceGrid"><div><small>Saldo anterior realizado</small><strong>{show(a.previous)}</strong></div><div><small>Saldo acumulado realizado</small><strong>{show(a.realized)}</strong></div><div><small>Acumulado previsto</small><strong>{show(a.forecast)}</strong></div></div>
      <p className="helper">O acumulado soma os lançamentos realizados dos meses anteriores, sem incluir saldos iniciais das carteiras.</p>
      {!!b.missing && (
        <p className="helper">
          Saldo parcial: {b.missing} despesa(s) sem valor informado.
        </p>
      )}
      <div className="financeQuick">
        <Button onClick={() => go("calendar")}>
          <CalendarDays /> Calendário
        </Button>
        <Button onClick={()=>go("insights")}><ChartNoAxesColumn/> Análises e simulador</Button>
        <Button onClick={()=>go("accounts")}><Wallet/> Carteiras e cartões</Button>
        <Button onClick={()=>go("loans")}><ArrowDownLeft/> Empréstimos</Button>
        <Button onClick={() => go("goals")}>
          <Target /> Metas
        </Button>
        <Button onClick={() => go("projection")}>
          <ChartNoAxesColumn /> Projeção
        </Button>
      </div>
    </section>
  );
}
type Edit =
  | { type: "income"; item?: Income }
  | { type: "goal"; item?: Goal; preset?: {name:string; target:number|null} }
  | { type: "category"; item?: CustomCategory }
  | { type: "budget"; item?: Budget }
  | { type: "remove"; op: Op; label: string };
function FinanceEditor({
  edit,
  ledger,
  month,
  submit,
  busy,
  close,
}: { edit: Edit; close: () => void } & Omit<Props, "show">) {
  const item =
    edit.type === "income" ||
    edit.type === "goal" ||
    edit.type === "category" ||
    edit.type === "budget"
      ? edit.item
      : undefined;
  const [name, setName] = useState(item && "name" in item ? item.name : edit.type==="goal" ? edit.preset?.name||"" : "");
  const [amount, setAmount] = useState(
    item && "cents" in item
      ? decimal(item.cents)
      : item && "target" in item
        ? decimal(item.target)
        : edit.type==="goal" && edit.preset?.target ? decimal(edit.preset.target) : "",
  );
  const [saved, setSaved] = useState(
    edit.type === "goal" && edit.item ? decimal(edit.item.saved) : "0,00",
  );
  const [date, setDate] = useState(
    edit.type === "income"
      ? edit.item?.date || month + "-01"
      : edit.type === "goal"
        ? edit.item?.deadline || ""
        : "",
  );
  const [tags,setTags]=useState<string[]>(edit.type==="income"?edit.item?.tags||[]:[]);
  const [suggestionClosed,setSuggestionClosed]=useState(false);
  const [walletId,setWalletId]=useState(edit.type==="income"?edit.item?.walletId||"":"");
  const [received, setReceived] = useState(
    edit.type === "income" && !!edit.item?.received,
  );
  const [repeat, setRepeat] = useState("1");
  const [category, setCategory] = useState(
    edit.type === "budget"
      ? edit.item?.category || allCategories(ledger)[0]
      : "",
  );
  const [color, setColor] = useState(
    edit.type === "category" ? edit.item?.color || "#784bf3" : "#784bf3",
  );
  const [icon, setIcon] = useState<CustomCategory["icon"]>(
    edit.type === "category" ? edit.item?.icon || "tag" : "tag",
  );
  const [error, setError] = useState("");
  const titles = {
    income:
      edit.type === "income" && edit.item ? "Editar receita" : "Nova receita",
    goal: edit.type === "goal" && edit.item ? "Editar meta" : "Nova meta",
    category:
      edit.type === "category" && edit.item
        ? "Editar categoria"
        : "Nova categoria",
    budget: "Limite por categoria",
    remove: "Confirmar exclusão",
  };
  async function perform() {
    let op: Op;
    let message = "Alteração salva.";
    if (edit.type === "remove") {
      op = edit.op;
      message = "Registro excluído.";
    } else if (edit.type === "income") {
      if (!name.trim() || !isDate(date) || !parseMoney(amount))
        return setError("Informe o nome, a data e um valor maior que zero.");
      op = {
        op: "saveIncome",
        id: edit.item?.id,
        income: { name, date, cents: parseMoney(amount), received,tags,walletId:walletId||null },
        ...(!edit.item && +repeat > 1 ? { repeat: +repeat } : {}),
      };
      message = "Receita salva.";
    } else if (edit.type === "goal") {
      if (
        !name.trim() ||
        !parseMoney(amount) ||
        (date && !isDate(date)) ||
        (saved.trim() && !/^\d{1,10}([,.]\d{1,2})?$/.test(saved.trim()))
      )
        return setError("Informe o nome, o objetivo e valores válidos.");
      op = {
        op: "saveGoal",
        id: edit.item?.id,
        goal: {
          name,
          target: parseMoney(amount),
          saved: parseMoney(saved),
          ...(date ? { deadline: date } : {}),
        },
      };
      message = "Meta salva.";
    } else if (edit.type === "category") {
      if (!name.trim()) return setError("Digite o nome da categoria.");
      op = {
        op: "saveCategory",
        previous: edit.item?.name,
        category: { name, color, icon },
      };
      message = "Categoria salva.";
    } else {
      if (!parseMoney(amount))
        return setError("Informe um limite maior que zero.");
      op = { op: "setBudget", month, category, cents: parseMoney(amount) };
      message = "Limite salvo.";
    }
    setError("");
    if (await submit(op, message)) close();
    else
      setError(
        "Não foi possível salvar. Confira a mensagem na tela e tente novamente.",
      );
  }
  return (
    <Modal title={titles[edit.type]} close={close} busy={busy}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void perform();
        }}
      >
        {edit.type === "remove" ? (
          <p>
            Excluir {edit.label}? Esta alteração será permanente, a menos que
            restaure um backup.
          </p>
        ) : (
          <>
            {edit.type !== "budget" && (
              <label className="p-label field">
                Nome
                <input
                  className="p-field p-field-touch"
                  autoComplete="off"
                  maxLength={edit.type === "category" ? 40 : 64}
                  required
                  value={name}
                  onChange={(e) => {setName(e.target.value);setSuggestionClosed(false);}}
                  placeholder={
                    edit.type === "income"
                      ? "Ex.: Salário"
                      : edit.type === "goal"
                        ? "Ex.: Reserva de emergência"
                        : "Ex.: Pets"
                  }
                />
              </label>
            )}
            {edit.type === "income" && (
              <>
                {!edit.item&&!suggestionClosed&&<EntrySuggestions ledger={ledger} query={name} kind="income" choose={s=>{setName(s.name);setSuggestionClosed(true);}}/>}
                <DateField
                  value={date}
                  min="1900-01-01"
                  max="2199-12-31"
                  change={setDate}
                />
                {currencies("Valor da receita (R$)", amount, setAmount)}
                {!edit.item && (
                  <label className="p-label field">
                    Repetir recebimento
                    <Select
                      value={repeat}
                      onChange={(e) => setRepeat(e.target.value)}
                    >
                      <option value="1">Uma vez</option>
                      {Array.from({ length: 35 }, (_, i) => i + 2).map((n) => (
                        <option key={n} value={n}>
                          {n} meses
                        </option>
                      ))}
                    </Select>
                    <small>
                      As receitas futuras serão criadas como pendentes.
                    </small>
                  </label>
                )}
                <TagPicker ledger={ledger} tags={tags} change={setTags}/>
                {!!ledger.wallets?.length&&<label className="p-label field">Carteira do recebimento<Select value={walletId} onChange={e=>setWalletId(e.target.value)}><option value="">Sem carteira</option>{ledger.wallets.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</Select></label>}
                <Tick
                  label="Já recebi"
                  checked={received}
                  change={() => setReceived(!received)}
                >
                  Já recebi
                </Tick>
              </>
            )}
            {edit.type === "goal" && (
              <>
                {currencies("Valor objetivo (R$)", amount, setAmount)}
                {currencies("Valor já guardado (R$)", saved, setSaved)}
                <label className="p-label field">
                  Prazo (opcional)
                  <input
                    type="date"
                    min="1900-01-01"
                    max="2199-12-31"
                    className="p-field p-field-touch"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <p className="helper">
                  Atualize o valor guardado manualmente. A meta não gera uma
                  despesa nem movimenta seu saldo.
                </p>
              </>
            )}
            {edit.type === "category" && (
              <>
                <label className="p-label field">
                  Cor
                  <input
                    type="color"
                    className="p-field p-field-touch categoryColor"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                  />
                </label>
                <fieldset className="financeIconPicker">
                  <legend>Ícone</legend>
                  {categoryIcons.map((key) => {
                    const Icon = customIcons[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-label={iconsPT[key]}
                        aria-pressed={icon === key}
                        onClick={() => setIcon(key)}
                      >
                        <Icon />
                        <small>{iconsPT[key]}</small>
                      </button>
                    );
                  })}
                </fieldset>
              </>
            )}
            {edit.type === "budget" && (
              <>
                <p>{period(month, true)}</p>
                <label className="p-label field">
                  Categoria
                  <Select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {allCategories(ledger).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </label>
                {currencies("Limite mensal (R$)", amount, setAmount)}
              </>
            )}
          </>
        )}
        <Note error={error} />
        <div className="actions">
          <Button disabled={busy} onClick={close}>
            Cancelar
          </Button>
          <Button
            type="submit"
            kind={edit.type === "remove" ? "danger" : "primary"}
            disabled={busy}
          >
            {busy ? "Aguarde…" : edit.type === "remove" ? "Excluir" : "Salvar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function CategoryTools(props: Props) {
  const { ledger, month, show, busy } = props;
  const [edit, setEdit] = useState<Edit | null>(null);
  const budgets = (ledger.budgets || []).filter((b) => b.month === month);
  return (
    <div className="financeTwo">
      <section className="panel stack financePanel">
        <header className="spread">
          <h2>
            <Tag /> Minhas categorias
          </h2>
          <Button
            className="compact"
            onClick={() => setEdit({ type: "category" })}
          >
            <Plus /> Nova
          </Button>
        </header>
        {!ledger.customCategories?.length && (
          <p className="helper">
            Crie categorias com suas próprias cores e ícones.
          </p>
        )}
        {ledger.customCategories?.map((c) => (
          <div className="financeRow" key={c.name}>
            <CategoryIcon category={c.name} />
            <strong>{c.name}</strong>
            <div className="financeActions">
              <Button
                className="compact"
                aria-label={"Editar " + c.name}
                onClick={() => setEdit({ type: "category", item: c })}
              >
                <Pencil size={16} />
              </Button>
              <Button
                className="compact"
                aria-label={"Excluir " + c.name}
                onClick={() =>
                  setEdit({
                    type: "remove",
                    label: c.name,
                    op: { op: "deleteCategory", name: c.name },
                  })
                }
              >
                <Trash2 size={16} />
              </Button>
            </div>
          </div>
        ))}
      </section>
      <section className="panel stack financePanel">
        <header className="spread">
          <h2>
            <Wallet /> Orçamento mensal
          </h2>
          <Button
            className="compact"
            onClick={() => setEdit({ type: "budget" })}
          >
            <Plus /> Limite
          </Button>
        </header>
        {!budgets.length && (
          <p className="helper">
            Defina quanto pretende gastar por categoria neste mês.
          </p>
        )}
        {budgets.map((b) => {
          const items = ledger.entries.filter(
              (e) => e.date.startsWith(month) && e.category === b.category,
            ),
            spent = sum(items),
            ratio = spent / b.cents;
          return (
            <div className="progressCard" key={b.category}>
              <div className="spread">
                <strong>{b.category}</strong>
                <span>
                  {show(spent)} / {show(b.cents)}
                </span>
              </div>
              <progress
                max={b.cents}
                value={Math.min(spent, b.cents)}
                aria-label={"Orçamento de " + b.category}
              />
              <div className="spread">
                <small>
                  {ratio > 1
                    ? "Limite excedido em " + show(spent - b.cents)
                    : "Disponível: " + show(b.cents - spent)}
                  {items.some((e) => e.cents === null) ? " · parcial" : ""}
                </small>
                <div className="financeActions">
                  <Button
                    className="compact"
                    aria-label={"Editar limite de " + b.category}
                    onClick={() => setEdit({ type: "budget", item: b })}
                  >
                    <Pencil size={16} />
                  </Button>
                  <Button
                    className="compact"
                    aria-label={"Remover limite de " + b.category}
                    onClick={() =>
                      setEdit({
                        type: "remove",
                        label: "o limite de " + b.category,
                        op: {
                          op: "setBudget",
                          month,
                          category: b.category,
                          cents: null,
                        },
                      })
                    }
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
        <small>Considera despesas pagas e pendentes, pela sua parte.</small>
      </section>
      {edit && (
        <FinanceEditor {...props} edit={edit} close={() => setEdit(null)} />
      )}
    </div>
  );
}
export function FinanceWorkspace({
  tab,
  setTab,
  children,
  openExpense,
  openSubscription, openCardExpense,
  searchIncome, clearSearchIncome,
  ...props
}: Props & {
  tab: FinanceTab;
  setTab: (v: FinanceTab) => void;
  children: ReactNode;
  openExpense: (e: Entry) => void;
  openSubscription?:()=>void;
  openCardExpense?:(id:string)=>void;
  searchIncome?: Income|null;
  clearSearchIncome?: ()=>void;
}) {
  const { ledger, month, show, submit, busy } = props;
  const [edit, setEdit] = useState<Edit | null>(null);
  const [day, setDay] = useState("");
  const [reserveMonths,setReserveMonths]=useState(3);
  const reserve=reserveEstimate(ledger,month,reserveMonths);
  const existingReserve=(ledger.goals||[]).find(g=>g.name.trim().toLocaleLowerCase("pt-BR")==="reserva de emergência");
  useEffect(()=>{if(searchIncome){setEdit({type:"income",item:searchIncome});clearSearchIncome?.();}},[searchIncome,clearSearchIncome]);
  const received = (ledger.incomes || [])
    .filter((e) => e.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));
  const expenses = ledger.entries.filter((e) => e.date.startsWith(month));
  const maxDay = +dueDate(month, 31).slice(-2),
    offset = new Date(month + "-01T12:00:00Z").getUTCDay();
  const selected = day.startsWith(month) ? day : month + "-01",
    events = [
      ...expenses.map((e) => ({
        id: e.id,
        date: e.date,
        name: e.name,
        cents: share(e),
        done: e.paid,
        kind: "expense" as const,
        entry: e,
      })),
      ...received.map((e) => ({
        id: e.id,
        date: e.date,
        name: e.name,
        cents: e.cents,
        done: e.received,
        kind: "income" as const,
        entry: e,
      })),
    ];
  return (
    <div className="stack financeWorkspace">
      <FinanceTabs tab={tab} setTab={setTab}/>
      {tab === "reports" && (
        <>
          <section className="panel stack financePanel">
            <h2>
              <Wallet /> Balanço por mês · {month.slice(0, 4)}
            </h2>
            <div className="projectionGrid">
              {ledger.months
                .filter((m) => m.slice(0, 4) === month.slice(0, 4))
                .map((m) => {
                  const b = monthlyBalance(ledger, m);
                  return (
                    <article key={m} className="progressCard">
                      <h3>{period(m)}</h3>
                      <div className="spread">
                        <span>Receitas</span>
                        <b>{show(b.revenue)}</b>
                      </div>
                      <div className="spread">
                        <span>Despesas</span>
                        <b>{show(b.cost)}</b>
                      </div>
                      {!!b.loanNet&&<div className="spread"><span>Empréstimos</span><b>{show(b.loanNet)}</b></div>}
                      <div className="spread">
                        <span>Saldo previsto</span>
                        <b>{show(b.balance)}</b>
                      </div>
                      <div className="spread">
                        <span>Saldo realizado</span>
                        <b>{show(b.cash)}</b>
                      </div>
                      {b.missing > 0 && (
                        <small>Saldo parcial · {b.missing} a preencher</small>
                      )}
                    </article>
                  );
                })}
            </div>
          </section>
          {children}
        </>
      )}
      {tab==="loans"&&<Suspense fallback={<p className="helper">Carregando empréstimos…</p>}><LoansPanel {...props}/></Suspense>}
      {tab === "income" && (
        <section className="panel stack financePanel">
          <header className="spread">
            <h2>
              <ArrowDownLeft /> Receitas · {period(month)}
            </h2>
            <Button kind="primary" onClick={() => setEdit({ type: "income" })}>
              <Plus /> Nova receita
            </Button>
          </header>
          <div className="balanceGrid">
            <div>
              <small>Previsto</small>
              <strong>{show(monthlyBalance(ledger, month).revenue)}</strong>
            </div>
            <div>
              <small>Recebido</small>
              <strong>{show(monthlyBalance(ledger, month).received)}</strong>
            </div>
          </div>
          {!received.length && (
            <p className="helper">
              Nenhuma receita cadastrada neste mês. Registre salários e outros
              recebimentos.
            </p>
          )}
          {received.map((e) => (
            <div className="financeRow" key={e.id}>
              <Tick
                label={
                  "Marcar " +
                  e.name +
                  " como " +
                  (e.received ? "pendente" : "recebida")
                }
                checked={e.received}
                disabled={busy}
                className="financeTick"
                change={() =>
                  void submit(
                    {
                      op: "saveIncome",
                      id: e.id,
                      income: {
                        name: e.name,
                        date: e.date,
                        cents: e.cents,
                        received: !e.received,
                      },
                    },
                    "Recebimento atualizado.",
                  )
                }
              >
                {""}
              </Tick>
              <div className="financeDescription">
                <strong>{e.name}</strong>
                <TagBadges tags={e.tags}/>
                <small>
                  {dateBR(e.date)} · {e.received ? "Recebido" : "Pendente"}
                </small>
              </div>
              <b>{show(e.cents)}</b>
              <div className="financeActions">
                <Button
                  className="compact"
                  aria-label={"Editar " + e.name}
                  onClick={() => setEdit({ type: "income", item: e })}
                >
                  <Pencil size={16} />
                </Button>
                <Button
                  className="compact"
                  aria-label={"Excluir " + e.name}
                  onClick={() =>
                    setEdit({
                      type: "remove",
                      label: e.name,
                      op: { op: "deleteIncome", id: e.id },
                    })
                  }
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}
      {tab==="insights"&&<Suspense fallback={<p role="status" className="panel">Preparando análises…</p>}><InsightsPanel ledger={ledger} month={month} show={show}/></Suspense>}
      {tab==="accounts"&&<Suspense fallback={<p role="status" className="panel">Carregando carteiras…</p>}><AccountsPanel {...props} openExpense={openExpense} openCardExpense={openCardExpense}/></Suspense>}
      {tab === "subscriptions" && (
        <section className="panel stack financePanel">
          <header className="spread"><h2><Repeat2/> Assinaturas · {period(month)}</h2><Button kind="primary" onClick={openSubscription}><Plus/> Nova assinatura</Button></header>
          <p className="helper">Acompanhe streaming de filmes e séries, música, jogos e outras mensalidades. Cadastre como despesa recorrente, sem duplicar valores.</p>
          <div className="balanceGrid"><div><small>Total conhecido do mês</small><strong>{show(sum(expenses.filter(e=>subscriptionCategories.some(c=>c===e.category))))}</strong></div><div><small>Assinaturas pendentes</small><strong>{show(sum(expenses.filter(e=>!e.paid&&subscriptionCategories.some(c=>c===e.category))))}</strong></div></div>
          {!expenses.some(e=>subscriptionCategories.some(c=>c===e.category))&&<p>Nenhuma assinatura neste mês. Para uma mensalidade existente, edite a categoria da despesa.</p>}
          {expenses.filter(e=>subscriptionCategories.some(c=>c===e.category)).map(e=><button key={e.id} className="p-button p-button-touch financeRow" onClick={()=>openExpense(e)}><CategoryIcon category={e.category}/><span className="financeDescription"><strong>{e.name}</strong><small>{dateBR(e.date)} · {e.monthly?"Mensal":"Avulsa"} · {e.paid?"Paga":"Pendente"}</small></span><b>{share(e)===null?"A preencher":show(share(e)!)}</b><Pencil size={16}/></button>)}
        </section>
      )}
      {tab === "goals" && (
        <section className="panel stack financePanel">
          <header className="spread">
            <h2>
              <PiggyBank /> Metas financeiras
            </h2>
            <Button kind="primary" onClick={() => setEdit({ type: "goal" })}>
              <Plus /> Nova meta
            </Button>
          </header>
          <p className="helper">
            Acompanhe seus objetivos de economia atualizando o valor já
            guardado.
          </p>
          <div className="progressCard reservePlanner">
            <header className="spread"><h3><PiggyBank size={19}/> Reserva de emergência</h3><small>{period(month,true)}</small></header>
            <p className="helper">Estime uma meta usando as despesas conhecidas do mês selecionado. Escolha quantos meses quer cobrir e ajuste o valor ao criar a meta.</p>
            <div className="balanceGrid">
              <div><small>Despesas conhecidas do mês</small><strong>{show(reserve.monthly)}</strong></div>
              <div><small>Objetivo estimado</small><strong>{reserve.target===null?"A definir":show(reserve.target)}</strong></div>
            </div>
            {!!reserve.missing&&<p className="helper">Estimativa parcial: {reserve.missing} despesa(s) sem valor. Revise o objetivo antes de salvar.</p>}
            <label className="field">Meses de despesas a cobrir
              <Select value={reserveMonths} onChange={e=>setReserveMonths(+e.target.value)}>
                {Array.from({length:24},(_,i)=><option key={i+1} value={i+1}>{i+1} {i===0?"mês":"meses"}</option>)}
              </Select>
            </label>
            <Button kind="primary" onClick={()=>setEdit(existingReserve?{type:"goal",item:existingReserve}:{type:"goal",preset:{name:"Reserva de emergência",target:reserve.target}})}><Target size={18}/>{existingReserve?"Atualizar minha reserva":"Criar meta de reserva"}</Button>
            <small>A estimativa não movimenta dinheiro. O valor guardado é atualizado por você.</small>
          </div>
          {!ledger.goals?.length && <p>Nenhuma meta cadastrada.</p>}
          <div className="financeTwo">
            {ledger.goals?.map((g) => (
              <div className="progressCard" key={g.id}>
                <div className="spread">
                  <h3>{g.name}</h3>
                  <small>{Math.round((g.saved / g.target) * 100)}%</small>
                </div>
                <progress
                  max={g.target}
                  value={Math.min(g.target, g.saved)}
                  aria-label={"Progresso de " + g.name}
                />
                <div className="spread">
                  <strong>
                    {show(g.saved)} / {show(g.target)}
                  </strong>
                  <small>
                    {g.saved >= g.target
                      ? "Meta atingida!"
                      : "Faltam " + show(g.target - g.saved)}
                  </small>
                </div>
                {g.deadline && <small>Prazo: {dateBR(g.deadline)}</small>}
                <div className="financeActions">
                  <Button onClick={() => setEdit({ type: "goal", item: g })}>
                    <Pencil /> Atualizar
                  </Button>
                  <Button
                    className="compact"
                    aria-label={"Excluir " + g.name}
                    onClick={() =>
                      setEdit({
                        type: "remove",
                        label: g.name,
                        op: { op: "deleteGoal", id: g.id },
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === "projection" && (
        <section className="panel stack financePanel">
          <h2>
            <ChartNoAxesColumn /> Próximos 6 meses
          </h2>
          <p className="helper">
            A partir de {period(month, true)}. Estimativa baseada nas despesas e
            receitas cadastradas, parcelas e recorrências conhecidas. Valores
            variáveis sem preenchimento não entram no cálculo.
          </p>
          <div className="projectionGrid">
            {projection(ledger, month).map((b) => (
              <article className="progressCard" key={b.month}>
                <h3>{period(b.month, true)}</h3>
                <div className="spread">
                  <span>Receitas</span>
                  <b>{show(b.revenue)}</b>
                </div>
                <div className="spread">
                  <span>Despesas</span>
                  <b>{show(b.cost)}</b>
                </div>
                <div className="spread">
                  <strong>Saldo previsto</strong>
                  <strong
                    className={
                      b.balance < 0 ? "financeNegative" : "financePositive"
                    }
                  >
                    {show(b.balance)}
                  </strong>
                </div>
                {b.missing > 0 && (
                  <small>
                    {b.missing} valor(es) a preencher · saldo parcial
                  </small>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {tab === "calendar" && (
        <section className="panel stack financePanel">
          <header className="spread">
            <h2>
              <CalendarDays /> {period(month, true)}
            </h2>
            <Button
              className="compact"
              onClick={() => setEdit({ type: "income" })}
            >
              <Plus /> Receita
            </Button>
          </header>
          <div className="calendarLegend">
            <span>↓ Recebimentos</span>
            <span>↑ Vencimentos</span>
          </div>
          <div className="financeCalendar">
            {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
              <small key={i} className="calendarWeek">
                {d}
              </small>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={"empty" + i} />
            ))}
            {Array.from({ length: maxDay }, (_, i) => {
              const d = month + "-" + String(i + 1).padStart(2, "0"),
                list = events.filter((x) => x.date === d),
                ins = list.filter((x) => x.kind === "income").length,
                outs = list.length - ins;
              return (
                <button
                  type="button"
                  key={d}
                  aria-pressed={selected === d}
                  aria-label={
                    dateBR(d) + ", " + ins + " receitas, " + outs + " despesas"
                  }
                  onClick={() => setDay(d)}
                >
                  <b>{i + 1}</b>
                  <span>
                    {ins > 0 && (
                      <small className="financePositive">↓{ins}</small>
                    )}
                    {outs > 0 && (
                      <small className="financeNegative">↑{outs}</small>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <h3>{dateBR(selected)}</h3>
          {!events.some((x) => x.date === selected) && (
            <p className="helper">Nenhum lançamento neste dia.</p>
          )}
          {events
            .filter((x) => x.date === selected)
            .map((x) => (
              <button
                key={x.kind + x.id}
                className="financeRow calendarEvent"
                onClick={() =>
                  x.kind === "expense"
                    ? openExpense(x.entry)
                    : setEdit({ type: "income", item: x.entry })
                }
              >
                {x.kind === "income" ? <ArrowDownLeft /> : <ArrowUpRight />}
                <div className="financeDescription">
                  <strong>{x.name}</strong>
                  <small>
                    {x.kind === "income" ? "Receita" : "Despesa"} ·{" "}
                    {x.done ? "Concluída" : "Pendente"}
                  </small>
                </div>
                <b>{x.cents === null ? "A preencher" : show(x.cents)}</b>
              </button>
            ))}
        </section>
      )}
      {edit && (
        <FinanceEditor {...props} edit={edit} close={() => setEdit(null)} />
      )}
    </div>
  );
}
