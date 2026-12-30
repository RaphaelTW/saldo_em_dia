import { z } from "zod";
import type { SessionInfo, AccessEvent, FinancialEvent } from "./security.ts";

export const categories = [
  "Moradia",
  "Água e esgoto",
  "Energia elétrica",
  "Internet e telefonia",
  "Internet residencial",
  "Telefonia móvel",
  "Assinaturas de vídeo",
  "Assinaturas de música",
  "Assinaturas de jogos",
  "Outras assinaturas",
  "Cartão de crédito",
  "Alimentação",
  "Transporte",
  "Serviços",
  "Lazer",
  "Saúde",
  "Educação",
  "Compras",
  "Outros",
] as const;
export type Category = string;
export const categoryIcons = ["tag","house","food","car","health","shopping","education","work","travel","gift"] as const;
const safeName = z.string().trim().min(1).max(64).refine(x=>!/@|\b(?:\d[. /-]?){11,19}\b|\p{Cc}/u.test(x));
const positiveCents = z.number().int().positive().max(999999999999);
const tagName = safeName.refine(x=>x.length<=24);
const tagList = z.array(tagName).max(8).refine(x=>new Set(x).size===x.length);
export const tagKey = (name:string)=>name.normalize("NFKC").toLocaleLowerCase("pt-BR");
const categoryName = safeName.refine(x=>x.length<=40);
const customCategory = z.object({name:categoryName,color:z.string().regex(/^#[0-9a-fA-F]{6}$/),icon:z.enum(categoryIcons)}).strict();
export type CustomCategory = z.infer<typeof customCategory>;
export const subscriptionCategories = ["Assinaturas de vídeo","Assinaturas de música","Assinaturas de jogos","Outras assinaturas"] as const;
export function allCategories(ledger:Ledger) { return [...new Set([...categories,...(ledger.customCategories||[]).map(c=>c.name)])]; }
export const monthsPT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
export function period(m: string, full = false) {
  return monthsPT[+m.slice(5) - 1] + (full ? " de " : " ") + m.slice(0, 4);
}
export function dayLabel(d: string) {
  return d.slice(8) + " " + monthsPT[+d.slice(5, 7) - 1].slice(0, 3).toLowerCase();
}
export function dateBR(d: string) {
  return d.split("-").reverse().join("/");
}
export function increment(m: string, n: number) {
  return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
}
export function moveDate(d: string, n: number) {
  const m = increment(d, n);
  const last = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
  return m + "-" + String(Math.min(+d.slice(8), last)).padStart(2, "0");
}
const validMonth = /^(?:19|20|21)\d{2}-(?:0[1-9]|1[012])$/;
export const isMonth = (m: string) => validMonth.test(m);
export function isDate(d: string) {
  return isMonth(d.slice(0, 7)) && /^\d{4}-\d\d-(0[1-9]|[12]\d|3[01])$/.test(d) && moveDate(d, 0) === d;
}
export function money(n: number) {
  return (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
export function parseMoney(raw: string) {
  let s = raw.replace(/^R\$\s*/, "").trim();
  if (/^\d{1,3}(?:\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replaceAll(".", "");
  if (!/^\d{1,10}([,.]\d{1,2})?$/.test(s)) return 0;
  const [w, f = ""] = s.split(/[.,]/);
  return Number(w) * 100 + Number(f.padEnd(2, "0"));
}
export const requirements = [
  ["12 caracteres ou mais", (p: string) => Array.from(p).length >= 12, "12 caracteres"],
  ["Letra maiúscula", (p: string) => /\p{Lu}/u.test(p), "uma letra maiúscula"],
  ["Letra minúscula", (p: string) => /\p{Ll}/u.test(p), "uma letra minúscula"],
  ["Número", (p: string) => /[0-9]/.test(p), "um número"],
  ["Símbolo especial", (p: string) => /[\p{P}\p{S}]/u.test(p), "um símbolo especial (como ! ou #)"],
] as const;

export function passwordProblem(password: string) {
  if (!password) return "Digite uma senha para continuar.";
  const messages: string[] = [];
  if (!requirements[0][1](password)) {
    const left = 12 - Array.from(password).length;
    messages.push(
      left === 1 ? "Falta 1 caractere para chegar a 12." : "Faltam " + left + " caracteres para chegar a 12.",
    );
  }
  const missing = requirements
    .slice(1)
    .filter(([, test]) => !test(password))
    .map(([, , description]) => description);
  if (missing.length === 1) messages.push("Falta " + missing[0] + " na senha.");
  else if (missing.length)
    messages.push("Inclua " + new Intl.ListFormat("pt-BR").format(missing) + " na senha.");
  if (new TextEncoder().encode(password).length > 72)
    messages.push("A senha ficou longa demais. Encurte-a ou use menos acentos e emojis.");
  return messages.join(" ");
}
export const strong = (p: string) => !passwordProblem(p);
export const codeProblem = "Digite os seis números do código.";
export const emailProblem = "Digite um e-mail completo, como nome@exemplo.com.";
export const changeProblems: Record<string, string> = {
  month: "Escolha um mês e um ano entre 1900 e 2199.",
  date: "Escolha uma data válida entre 1900 e 2199.",
  name: "Use um nome de até 64 caracteres, sem e-mail, documentos ou dados bancários.",
  cents: "Digite um valor maior que zero, como 25,90.",
  split: "Informe um número inteiro de 2 a 100 pessoas para dividir a despesa.",
  category: "Escolha uma categoria para a despesa.",
  tags: "Escolha até 8 etiquetas existentes.",
  n: "Escolha de 1 a 36 meses para fazer a cópia.",
  until: "Escolha um dos próximos 36 meses para encerrar a repetição.",
  entry: "Informe um valor que deixe pelo menos R$ 0,01 para cada pessoa.",
};
const fieldsBase = z
  .object({
    date: z.string().refine(isDate),
    name: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((x) => !/@|\b(?:\d[. \/-]?){11,19}\b/.test(x))
      .refine((x) => !/\p{Cc}/u.test(x)),
    cents: z.number().int().positive().max(999999999999).nullable(),
    split: z.number().int().min(1).max(100),
    category: categoryName,
    paid: z.boolean(),
    tags: tagList.optional(),
    walletId: z.string().min(1).max(52).nullable().optional(),
    cardId: z.string().min(1).max(52).nullable().optional(),
  })
  .strict();
const fields = fieldsBase.refine((x) => (x.cents === null ? !x.paid : x.cents >= x.split));
const id = z.string().min(1).max(52);
const repeat = z.number().int().min(1).max(36);
const incomeFields=z.object({name:safeName,date:z.string().refine(isDate),cents:positiveCents,received:z.boolean(),walletId:id.nullable().optional(),tags:tagList.optional()}).strict();
const incomeSchema=incomeFields.extend({id}).strict();
const budgetSchema=z.object({month:z.string().refine(isMonth),category:categoryName,cents:positiveCents}).strict();
const goalFields=z.object({name:safeName,target:positiveCents,saved:z.number().int().min(0).max(999999999999),deadline:z.string().refine(isDate).optional()}).strict();
const goalSchema=goalFields.extend({id}).strict();
const walletFields=z.object({name:safeName,kind:z.enum(["available","cash","reserve"]),opening:z.number().int().min(-999999999999).max(999999999999),start:z.string().refine(isMonth)}).strict();
const walletSchema=walletFields.extend({id}).strict();
const cardFields=z.object({name:safeName,limit:positiveCents,closing:z.number().int().min(1).max(31),due:z.number().int().min(1).max(31)}).strict();
const cardSchema=cardFields.extend({id}).strict();
const transferFields=z.object({from:id,to:id,date:z.string().refine(isDate),cents:positiveCents}).strict().refine(t=>t.from!==t.to);
const transferSchema=z.object({id,from:id,to:id,date:z.string().refine(isDate),cents:positiveCents}).strict().refine(t=>t.from!==t.to);
export type WalletAccount=z.infer<typeof walletSchema>;
export type CreditCardAccount=z.infer<typeof cardSchema>;
export type Transfer=z.infer<typeof transferSchema>;

const loanFields=z.object({name:safeName,direction:z.enum(["lent","borrowed"]),date:z.string().refine(isDate),cents:positiveCents,due:z.string().refine(isDate).optional(),cash:z.boolean(),walletId:id.nullable().optional()}).strict();
const loanPaymentFields=z.object({date:z.string().refine(isDate),cents:positiveCents}).strict();
const loanPaymentSchema=loanPaymentFields.extend({id}).strict();
const loanSchema=loanFields.extend({id,payments:z.array(loanPaymentSchema).max(100)}).strict();
export type Loan=z.infer<typeof loanSchema>;
export const loanPaid=(l:Loan)=>l.payments.reduce((n,p)=>n+p.cents,0);
export const loanRemaining=(l:Loan)=>l.cents-loanPaid(l);
function validLoan(l:Loan){
  return (!l.due||l.due>=l.date)&&loanPaid(l)<=l.cents&&l.payments.every(p=>p.date>=l.date)&&new Set(l.payments.map(p=>p.id)).size===l.payments.length&&(!l.walletId||l.cash);
}
export function loanMovements(ledger:Ledger){
  return (ledger.loans||[]).filter(l=>l.cash).flatMap(l=>{
    const sign=l.direction==="lent"?-1:1;
    return [{date:l.date,cents:l.cents*sign,walletId:l.walletId},...l.payments.map(p=>({date:p.date,cents:-sign*p.cents,walletId:l.walletId}))];
  });
}
const installmentSchema=z.object({index:z.number().int().min(1).max(36),total:z.number().int().min(2).max(36)}).strict().refine(x=>x.index<=x.total);
export type Income=z.infer<typeof incomeSchema>;
export type Budget=z.infer<typeof budgetSchema>;
export type Goal=z.infer<typeof goalSchema>;

const recurrence = z
  .object({
    mode: z.enum(["fixed", "variable"]),
    until: z.string().regex(validMonth).optional(),
  })
  .strict();
const importExpense=fieldsBase.pick({name:true,date:true,cents:true,category:true,split:true,paid:true}).strict().refine(e=>e.cents!==null&&e.cents>=e.split);
export const importRowSchema=z.discriminatedUnion("kind",[z.object({kind:z.literal("expense"),entry:importExpense}).strict(),z.object({kind:z.literal("income"),income:incomeFields.omit({walletId:true,tags:true})}).strict()]);
export type ImportedRow=z.infer<typeof importRowSchema>;
export function importKey(row:ImportedRow){
  const normalized=(v:string)=>v.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
  if(row.kind==="expense"){const e=row.entry;return JSON.stringify(["expense",normalized(e.name),e.date,e.cents,e.split,normalized(e.category)]);}
  const e=row.income;return JSON.stringify(["income",normalized(e.name),e.date,e.cents]);
}
export function knownImportKeys(ledger:Ledger){
  return new Set([...ledger.entries.map(e=>importKey({kind:"expense",entry:e})),...(ledger.incomes||[]).map(e=>importKey({kind:"income",income:e}))]);
}
export const command = z.discriminatedUnion("op", [
  z.object({op:z.literal("restoreTrash"),id}).strict(),
  z.object({op:z.literal("purgeTrash"),id}).strict(),
  z.object({op:z.literal("importRows"),rows:z.array(importRowSchema).min(1).max(200),allowDuplicates:z.boolean().optional()}).strict(),
  z.object({op:z.literal("saveWallet"),id:id.optional(),wallet:walletFields}).strict(),
  z.object({op:z.literal("deleteWallet"),id}).strict(),
  z.object({op:z.literal("saveCard"),id:id.optional(),card:cardFields}).strict(),
  z.object({op:z.literal("deleteCard"),id}).strict(),
  z.object({op:z.literal("saveTransfer"),transfer:transferFields}).strict(),
  z.object({op:z.literal("deleteTransfer"),id}).strict(),
  z.object({op:z.literal("payInvoice"),id,month:z.string().refine(isMonth),paid:z.boolean()}).strict(),
  z.object({op:z.literal("saveIncome"),id:id.optional(),income:incomeFields,repeat:repeat.optional()}).strict(),
  z.object({op:z.literal("deleteIncome"),id}).strict(),
  z.object({op:z.literal("saveLoan"),id:id.optional(),loan:loanFields}).strict(),
  z.object({op:z.literal("deleteLoan"),id}).strict(),
  z.object({op:z.literal("loanPayment"),id,payment:loanPaymentFields}).strict(),
  z.object({op:z.literal("removeLoanPayment"),id,paymentId:id}).strict(),
  z.object({op:z.literal("saveTag"),name:tagName,previous:tagName.optional()}).strict(),
  z.object({op:z.literal("deleteTag"),name:tagName}).strict(),
  z.object({op:z.literal("saveCategory"),category:customCategory,previous:categoryName.optional()}).strict(),
  z.object({op:z.literal("deleteCategory"),name:categoryName}).strict(),
  z.object({op:z.literal("setBudget"),month:z.string().refine(isMonth),category:categoryName,cents:positiveCents.nullable()}).strict(),
  z.object({op:z.literal("saveGoal"),id:id.optional(),goal:goalFields}).strict(),
  z.object({op:z.literal("deleteGoal"),id}).strict(),
  z.object({op:z.literal("installments"),entry:fields,n:z.number().int().min(2).max(36)}).strict(),
  z.object({ op: z.literal("addMonth"), month: z.string().regex(validMonth) }).strict(),
  z
    .object({ op: z.literal("save"), id: id.optional(), entry: fields, recurrence: recurrence.optional() })
    .strict(),
  z.object({ op: z.literal("pay"), id, paid: z.boolean() }).strict(),
  z.object({ op: z.literal("delete"), id, following: z.boolean().optional() }).strict(),
  z.object({ op: z.literal("duplicate"), id, n: repeat }).strict(),
  z.object({ op: z.literal("copy"), month: z.string().regex(validMonth), n: repeat }).strict(),
]);
export type Op = z.infer<typeof command>;
export type Fields = z.infer<typeof fields>;
export type Mode = z.infer<typeof recurrence>["mode"];
export type Entry = Fields & { id: string; series: string; monthly?: Mode; automatic?: boolean; installment?:z.infer<typeof installmentSchema> };
export type Plan = Pick<Fields, "name" | "category" | "split" | "cents" | "walletId" | "cardId" | "tags"> & {
  series: string;
  start: string;
  day: number;
  until?: string;
};
export type Trashed = {id:string;removedAt:number;kind:"expense";entry:Entry}|{id:string;removedAt:number;kind:"income";income:Income};
export type Ledger = { trash?:Trashed[]; months: string[]; entries: Entry[]; plans?: Plan[]; incomes?:Income[]; customCategories?:CustomCategory[]; customTags?:string[]; loans?:Loan[]; budgets?:Budget[]; goals?:Goal[]; wallets?:WalletAccount[]; cards?:CreditCardAccount[]; transfers?:Transfer[] };
export function empty(): Ledger {
  return { months: Array.from({ length: 13 }, (_, i) => increment("2026-12", i)), entries: [] };
}
export const share = (e: Fields) => (e.cents === null ? null : Math.round(e.cents / e.split));
export const sum = (items: Entry[]) => items.reduce((total, x) => total + (share(x) ?? 0), 0);
export function stats(items: Entry[]) {
  const total = sum(items),
    paid = items.filter((x) => x.paid),
    amount = sum(paid);
  return {
    total,
    amount,
    pending: total - amount,
    missing: items.filter((e) => e.cents === null).length,
    paid: paid.length,
    len: items.length,
    ratio: total ? Math.round((100 * amount) / total) : 0,
  };
}
export function breakdown(items: Entry[]) {
  return [...new Set([...categories,...items.map(e=>e.category)])]
    .map((category) => {
      const records = items.filter((x) => x.category === category);
      return { category, ...stats(records) };
    })
    .filter((g) => g.len)
    .sort((a, b) => b.total - a.total);
}
export class InputError extends Error {}
function active(plan: Plan, month: string) {
  return plan.start <= month && (!plan.until || month <= plan.until);
}
export function planFor(ledger: Ledger, entry: Entry) {
  return ledger.plans?.find((p) => p.series === entry.series && active(p, entry.date.slice(0, 7)));
}
export function dueDate(month: string, day: number) {
  return moveDate(month + "-" + String(day).padStart(2, "0"), 0);
}
function scheduled(plan: Plan, month: string): Entry {
  const { series, name, split, cents, category, walletId, cardId, tags } = plan;
  // O ID continua igual entre a leitura da conta e a primeira edição do mês.
  return {
    id: series + "@" + month,
    series,
    name,
    split,
    cents,
    category,
    ...(walletId?{walletId}:{}),...(cardId?{cardId}:{}),...(tags?{tags}:{}),
    date: dueDate(month, plan.day),
    paid: false,
    automatic: true,
    monthly: cents === null ? "variable" : "fixed",
  };
}
const fits = (l: Ledger) => new TextEncoder().encode(JSON.stringify(l)).length <= 1350000;
const backupEntry = fieldsBase.extend({
  id, series: id, monthly: z.enum(["fixed", "variable"]).optional(), automatic: z.boolean().optional(), installment:installmentSchema.optional(),
}).strict().refine(x => x.cents === null ? !x.paid : x.cents >= x.split);
const backupPlan = fieldsBase.pick({name:true, category:true, cents:true, split:true,walletId:true,cardId:true,tags:true}).extend({
  series:id, start:z.string().refine(isMonth), day:z.number().int().min(1).max(31),
  until:z.string().refine(isMonth).optional(),
}).strict().refine(x => (!x.until || x.until >= x.start) && (x.cents === null || x.cents >= x.split));
const trashSchema=z.discriminatedUnion("kind",[z.object({id,removedAt:z.number().int().nonnegative(),kind:z.literal("expense"),entry:backupEntry}).strict(),z.object({id,removedAt:z.number().int().nonnegative(),kind:z.literal("income"),income:incomeSchema}).strict()]);
const archiveSchema = z.object({
  format:z.literal("saldo-em-dia-backup"), version:z.union([z.literal(1),z.literal(2)]), exportedAt:z.string().datetime(),
  ledger:z.object({trash:z.array(trashSchema).max(500).optional(),months:z.array(z.string().refine(isMonth)).min(1).max(3600),
    entries:z.array(backupEntry).max(12000), plans:z.array(backupPlan).max(12000).optional(),incomes:z.array(incomeSchema).max(12000).optional(),customCategories:z.array(customCategory).max(50).optional(),customTags:z.array(tagName).max(50).optional(),loans:z.array(loanSchema).max(100).optional(),budgets:z.array(budgetSchema).max(3600).optional(),goals:z.array(goalSchema).max(100).optional(),wallets:z.array(walletSchema).max(50).optional(),cards:z.array(cardSchema).max(50).optional(),transfers:z.array(transferSchema).max(12000).optional()}).strict(),
}).strict();
export type BackupArchive = z.infer<typeof archiveSchema>;
export function backupArchive(ledger:Ledger): BackupArchive {
  return {format:"saldo-em-dia-backup",version:2, exportedAt:new Date().toISOString(),ledger};
}
export function parseBackup(raw:unknown): BackupArchive {
  const parsed = archiveSchema.safeParse(raw);
  const invalid = () => new InputError("Este arquivo não é um backup válido do Saldo em Dia.");
  if (!parsed.success) throw invalid();
  const l = parsed.data.ledger, months = new Set(l.months), ids = new Set<string>(), occurrences = new Set<string>();
  if (months.size !== l.months.length || !fits(l) || new Set((l.trash||[]).map(x=>x.id)).size!==(l.trash||[]).length) throw invalid();
  for (const e of l.entries) {
    const m=e.date.slice(0,7), k=e.series+"@"+m;
    if (!months.has(m) || ids.has(e.id) || occurrences.has(k)) throw invalid();
    ids.add(e.id); occurrences.add(k);
  }
  const ends = new Map<string,string>();
  for(const p of [...(l.plans || [])].sort((a,b)=>a.start.localeCompare(b.start))) {
    if (!months.has(p.start) || (ends.get(p.series) || "") >= p.start) throw invalid();
    ends.set(p.series,p.until || "2199-12");
  }
  const names=allCategories(l), normalized=names.map(x=>x.toLocaleLowerCase("pt-BR"));
  if(new Set((l.customCategories||[]).map(c=>c.name.toLocaleLowerCase("pt-BR"))).size!==(l.customCategories||[]).length || l.entries.some(e=>!names.includes(e.category)) || l.plans?.some(p=>!names.includes(p.category))) throw invalid();
  if(l.incomes?.some(e=>!months.has(e.date.slice(0,7))) || l.budgets?.some(b=>!months.has(b.month)||!names.includes(b.category))) throw invalid();
  const unique=(values:string[])=>new Set(values).size===values.length;
  if(!unique((l.incomes||[]).map(x=>x.id))||!unique((l.goals||[]).map(x=>x.id))||!unique((l.budgets||[]).map(x=>x.month+"@"+x.category)))throw invalid();
  const walletIds=new Set((l.wallets||[]).map(w=>w.id)),cardIds=new Set((l.cards||[]).map(c=>c.id));
  if(walletIds.size!==(l.wallets||[]).length||cardIds.size!==(l.cards||[]).length||!unique((l.transfers||[]).map(t=>t.id)))throw invalid();
  if([...l.entries,...(l.plans||[])].some(e=>(e.walletId&&!walletIds.has(e.walletId))||(e.cardId&&!cardIds.has(e.cardId)))||(l.incomes||[]).some(e=>e.walletId&&!walletIds.has(e.walletId))||(l.transfers||[]).some(t=>!walletIds.has(t.from)||!walletIds.has(t.to)||!months.has(t.date.slice(0,7))))throw invalid();
  if(!unique((l.loans||[]).map(x=>x.id))||(l.loans||[]).some(x=>!validLoan(x)||!months.has(x.date.slice(0,7))||x.payments.some(p=>!months.has(p.date.slice(0,7)))||(x.walletId&&!l.wallets?.some(w=>w.id===x.walletId&&w.start<=x.date.slice(0,7)))))throw invalid();
  const tags = l.customTags||[];
  if(!unique(tags.map(tagKey))||[...l.entries,...(l.incomes||[]),...(l.plans||[]),...(l.trash||[]).map(t=>t.kind==="expense"?t.entry:t.income)].some(e=>e.tags?.some(t=>!tags.includes(t))))throw invalid();
  l.months.sort();
  return parsed.data;
}
export function financialEvent(before: Ledger, after: Ledger, action: FinancialEvent["action"], revision:number, at:number):FinancialEvent {
  const records=(l:Ledger):[string,unknown][]=>[
    ...l.entries.map(e=>["expense:"+e.id,e] as [string,unknown]),
    ...(l.incomes||[]).map(e=>["income:"+e.id,e] as [string,unknown]),
    ...(l.loans||[]).map(e=>["loan:"+e.id,e] as [string,unknown]),
    ...(l.customTags||[]).map(e=>["tag:"+e,e] as [string,unknown]),
    ...(l.customCategories||[]).map(e=>["category:"+e.name,e] as [string,unknown]),
    ...(l.budgets||[]).map(e=>["budget:"+e.month+"@"+e.category,e] as [string,unknown]),
    ...(l.goals||[]).map(e=>["goal:"+e.id,e] as [string,unknown]),...(l.wallets||[]).map(e=>["wallet:"+e.id,e] as [string,unknown]),...(l.cards||[]).map(e=>["card:"+e.id,e] as [string,unknown]),...(l.transfers||[]).map(e=>["transfer:"+e.id,e] as [string,unknown])];
  const old = new Map(records(before)), next = new Map(records(after));
  let added=0,removed=0,changed=0;
  for(const [id,e] of next) { if (!old.has(id)) added++; else if(JSON.stringify(old.get(id))!==JSON.stringify(e)) changed++; }
  for(const id of old.keys()) if(!next.has(id)) removed++;
  return {at,action,revision,added,removed,changed};
}
export function withCurrentMonth(ledger: Ledger, month: string): Ledger {
  if (!ledger.plans?.length || !isMonth(month)) return ledger;
  const last = ledger.months.findLast((m) => m <= month);
  if (!last || last === month) return ledger;
  const months = ledger.months.slice(),
    entries = ledger.entries.slice();
  for (let m = increment(last, 1); m <= month; m = increment(m, 1)) {
    const applicable = ledger.plans.filter((p) => active(p, m));
    if (!applicable.length) continue;
    months.push(m);
    for (const p of applicable) entries.push(scheduled(p, m));
  }
  const next = { ...ledger, months: months.sort(), entries };
  // Mesmo no limite de armazenamento é preciso conseguir abrir e exportar os dados.
  return fits(next) ? next : ledger;
}
export function applyOp(ledger: Ledger, raw: Op): Ledger {
  const parsed = command.safeParse(raw);
  if (!parsed.success) {
    const key = String(parsed.error.issues[0].path.at(-1));
    throw new InputError(
      changeProblems[key] ?? "Não foi possível salvar. Confira os campos e tente de novo.",
    );
  }
  const c = parsed.data,
    periods = new Set(ledger.months),
    newMonths = new Set<string>();
  let entries = ledger.entries.slice(),
    plans = ledger.plans?.slice() || [],
    incomes = (ledger.incomes||[]).slice(), customCategories=(ledger.customCategories||[]).slice(),
    budgets=(ledger.budgets||[]).slice(), goals=(ledger.goals||[]).slice(), wallets=(ledger.wallets||[]).slice(), cards=(ledger.cards||[]).slice(), transfers=(ledger.transfers||[]).slice();
  let trash=(ledger.trash||[]).slice(), customTags=(ledger.customTags||[]).slice(), loans=(ledger.loans||[]).slice();
  const validTags=(e:{tags?:string[]})=>{if(e.tags?.some(t=>!customTags.includes(t)))throw new InputError(changeProblems.tags);};
  const validateLinks=(e:{walletId?:string|null;cardId?:string|null})=>{if(e.walletId&&!wallets.some(w=>w.id===e.walletId))throw new InputError("Escolha uma carteira existente.");if(e.cardId&&!cards.some(w=>w.id===e.cardId))throw new InputError("Escolha um cartão existente.");};
  const validCategory=(name:string)=> {if(!allCategories({ ...ledger,customCategories }).includes(name))throw new InputError(changeProblems.category);};
  function addMonth(m: string) {
    if (!isMonth(m)) throw new InputError("Use um período entre 1900 e 2199.");
    if (!periods.has(m)) newMonths.add(m);
    periods.add(m);
  }
  function find(id: string) {
    const i = entries.findIndex((e) => e.id === id);
    if (i < 0) throw new InputError("Esta despesa não aparece mais na lista. Atualize a página.");
    return i;
  }
  // Os lançamentos pagos ou editados à mão são exceções e não podem ser apagados pela regra.
  function cut(series: string, from: string, next?: Plan) {
    plans = plans
      .filter((p) => p.series !== series || p.start < from)
      .map((p) => (p.series === series && active(p, from) ? { ...p, until: increment(from, -1) } : p));
    entries = entries.flatMap((e): Entry[] => {
      const m = e.date.slice(0, 7);
      if (e.series !== series || m <= from) return [e];
      if (e.automatic && !e.paid) return [];
      if (next && active(next, m)) return [{ ...e, monthly: next.cents === null ? "variable" : "fixed" }];
      if (!e.monthly) return [e];
      const id = crypto.randomUUID();
      return [{ ...e, id, series: id, monthly: undefined, automatic: undefined }];
    });
  }
  let changed: Plan | undefined;
  const skipped = new Set<string>();
  if(c.op==="restoreTrash"||c.op==="purgeTrash"){
    const item=trash.find(x=>x.id===c.id);if(!item)throw new InputError("Lançamento não encontrado na lixeira.");
    if(c.op==="restoreTrash"){
      if(item.kind==="expense"){const e=item.entry;const {monthly,automatic,installment,...base}=e;const restored={...base,id:crypto.randomUUID(),series:crypto.randomUUID(),category:allCategories({...ledger,customCategories}).includes(e.category)?e.category:"Outros",walletId:wallets.some(w=>w.id===e.walletId)?e.walletId:undefined,cardId:cards.some(w=>w.id===e.cardId)?e.cardId:undefined};addMonth(e.date.slice(0,7));entries.push(restored);}
      else{const e=item.income;addMonth(e.date.slice(0,7));incomes.push({...e,id:crypto.randomUUID(),walletId:wallets.some(w=>w.id===e.walletId)?e.walletId:undefined});}
    }
    trash=trash.filter(x=>x.id!==c.id);
  }else if(c.op==="importRows"){
    const known=knownImportKeys(ledger);
    for(const row of c.rows){
      const key=importKey(row);
      if(!c.allowDuplicates&&known.has(key))continue;
      known.add(key);
      const id=crypto.randomUUID();
      if(row.kind==="expense"){
        const e=row.entry;validCategory(e.category);addMonth(e.date.slice(0,7));
        entries.push({...e,id,series:id});
      }else{
        addMonth(row.income.date.slice(0,7));incomes.push({...row.income,id});
      }
    }
    if(entries.length===ledger.entries.length&&incomes.length===(ledger.incomes||[]).length)throw new InputError("Nenhum lançamento novo. Confira as duplicidades.");
  }else if(c.op==="saveWallet"||c.op==="saveCard"){
    if(c.op==="saveWallet"){
      const i=c.id?wallets.findIndex(w=>w.id===c.id):-1;
      if(c.id&&i<0)throw new InputError("Carteira não encontrada.");
      if(wallets.some((w,j)=>j!==i&&w.name.toLocaleLowerCase("pt-BR")===c.wallet.name.toLocaleLowerCase("pt-BR")))throw new InputError("Já existe uma carteira com esse nome.");
      const w={...c.wallet,id:c.id||crypto.randomUUID()};
      if(loans.some(l=>l.walletId===w.id&&l.date.slice(0,7)<w.start))throw new InputError("A carteira começa depois de um empréstimo vinculado.");
      addMonth(w.start);
      if(i<0)wallets.push(w);else wallets[i]=w;
    }else{
      const i=c.id?cards.findIndex(w=>w.id===c.id):-1;
      if(c.id&&i<0)throw new InputError("Cartão não encontrado.");
      if(cards.some((w,j)=>j!==i&&w.name.toLocaleLowerCase("pt-BR")===c.card.name.toLocaleLowerCase("pt-BR")))throw new InputError("Já existe um cartão com esse nome.");
      const w={...c.card,id:c.id||crypto.randomUUID()};
      if(i<0)cards.push(w);else cards[i]=w;
    }
  }else if(c.op==="deleteWallet"){
    if(!wallets.some(w=>w.id===c.id))throw new InputError("Carteira não encontrada.");
    if([...entries,...plans,...incomes].some(e=>e.walletId===c.id)||transfers.some(t=>t.from===c.id||t.to===c.id)||loans.some(l=>l.walletId===c.id))throw new InputError("Remova os vínculos e transferências desta carteira antes de excluí-la.");
    wallets=wallets.filter(w=>w.id!==c.id);
  }else if(c.op==="deleteCard"){
    if(!cards.some(w=>w.id===c.id))throw new InputError("Cartão não encontrado.");
    if([...entries,...plans].some(e=>e.cardId===c.id))throw new InputError("Remova os vínculos deste cartão antes de excluí-lo.");
    cards=cards.filter(w=>w.id!==c.id);
  }else if(c.op==="saveTransfer"){
    const t=c.transfer;
    if(!wallets.some(w=>w.id===t.from&&w.start<=t.date.slice(0,7))||!wallets.some(w=>w.id===t.to&&w.start<=t.date.slice(0,7)))throw new InputError("Escolha duas carteiras disponíveis na data.");
    addMonth(t.date.slice(0,7));transfers.push({...t,id:crypto.randomUUID()});
  }else if(c.op==="deleteTransfer"){
    if(!transfers.some(t=>t.id===c.id))throw new InputError("Transferência não encontrada.");
    transfers=transfers.filter(t=>t.id!==c.id);
  }else if(c.op==="payInvoice"){
    if(!cards.some(w=>w.id===c.id))throw new InputError("Cartão não encontrado.");
    const linked=entries.filter(e=>e.cardId===c.id&&e.date.startsWith(c.month));
    if(!linked.length||c.paid&&linked.some(e=>e.cents===null))throw new InputError("Confira os valores da fatura antes de marcar como paga.");
    entries=entries.map(e=>e.cardId===c.id&&e.date.startsWith(c.month)?{...e,paid:c.paid,automatic:false}:e);
  }else if(c.op==="saveIncome") {
    const i=c.id?incomes.findIndex(e=>e.id===c.id):-1;
    if(c.id&&i<0)throw new InputError("Receita não encontrada.");
    if(c.id&&c.repeat)throw new InputError("Repita somente receitas novas.");
    const n=c.repeat||1;
    for(let j=0;j<n;j++){
      const date=moveDate(c.income.date,j);addMonth(date.slice(0,7));
      const e={...c.income,...(c.income.walletId===undefined&&i>=0&&incomes[i].walletId!==undefined?{walletId:incomes[i].walletId}:{}),...(c.income.tags===undefined&&i>=0&&incomes[i].tags!==undefined?{tags:incomes[i].tags}:{}),date,id:c.id||crypto.randomUUID(),received:j===0&&c.income.received};validateLinks(e);validTags(e);
      if(i<0)incomes.push(e);else incomes[i]=e;
    }
  } else if(c.op==="deleteIncome") {
    if(!incomes.some(e=>e.id===c.id))throw new InputError("Receita não encontrada.");
    incomes=incomes.filter(e=>e.id!==c.id);
  } else if(c.op==="saveLoan"||c.op==="deleteLoan"||c.op==="loanPayment"||c.op==="removeLoanPayment") {
    const i=c.id?loans.findIndex(l=>l.id===c.id):-1;
    if(c.id&&i<0)throw new InputError("Empréstimo não encontrado.");
    if(c.op==="saveLoan"){
      const loan:Loan={...c.loan,id:c.id||crypto.randomUUID(),payments:i>=0?loans[i].payments:[]};
      if(!validLoan(loan))throw new InputError("Confira o vencimento, a data e os valores já devolvidos.");
      if(loan.walletId&&!wallets.some(w=>w.id===loan.walletId&&w.start<=loan.date.slice(0,7)))throw new InputError("Escolha uma carteira disponível na data.");
      addMonth(loan.date.slice(0,7));
      if(i<0){if(loans.length>=100)throw new InputError("Limite de 100 empréstimos.");loans.push(loan);}else loans[i]=loan;
    }else if(c.op==="deleteLoan")loans.splice(i,1);
    else if(c.op==="loanPayment"){
      const loan=loans[i];
      if(c.payment.date<loan.date)throw new InputError("A devolução não pode ocorrer antes do empréstimo.");
      if(c.payment.cents>loanRemaining(loan))throw new InputError("O valor excede o saldo restante do empréstimo.");
      if(loan.payments.length>=100)throw new InputError("Limite de 100 devoluções neste empréstimo.");
      addMonth(c.payment.date.slice(0,7));
      loans[i]={...loan,payments:[...loan.payments,{...c.payment,id:crypto.randomUUID()}]};
    }else{
      const loan=loans[i];
      if(!loan.payments.some(p=>p.id===c.paymentId))throw new InputError("Devolução não encontrada.");
      loans[i]={...loan,payments:loan.payments.filter(p=>p.id!==c.paymentId)};
    }
  } else if(c.op==="saveTag"||c.op==="deleteTag") {
    const old=c.op==="saveTag"?c.previous:c.name;
    const i=old===undefined?-1:customTags.indexOf(old);
    if(old!==undefined&&i<0)throw new InputError("Etiqueta não encontrada.");
    if(c.op==="saveTag"){
      if(customTags.some((t,j)=>j!==i&&tagKey(t)===tagKey(c.name)))throw new InputError("Já existe uma etiqueta com esse nome.");
      if(i<0){if(customTags.length>=50)throw new InputError("Limite de 50 etiquetas.");customTags.push(c.name);}
      else customTags[i]=c.name;
    }else customTags.splice(i,1);
    if(old!==undefined){
      const update=<T extends {tags?:string[]}>(e:T):T=>e.tags?.includes(old)?{...e,tags:e.tags.flatMap(t=>t===old?(c.op==="saveTag"?[c.name]:[]):[t])}:e;
      entries=entries.map(update);incomes=incomes.map(update);plans=plans.map(update);
      trash=trash.map(t=>t.kind==="expense"?{...t,entry:update(t.entry)}:{...t,income:update(t.income)});
    }
  } else if(c.op==="saveCategory") {
    const i=c.previous?customCategories.findIndex(e=>e.name===c.previous):-1;
    if(c.previous&&i<0)throw new InputError("Categoria não encontrada.");
    if(c.category.name!==c.previous && [...categories,...customCategories.filter((_,j)=>j!==i).map(x=>x.name)].some(x=>x.toLocaleLowerCase("pt-BR")===c.category.name.toLocaleLowerCase("pt-BR")))throw new InputError("Já existe uma categoria com esse nome.");
    if(i<0){if(customCategories.length>=50)throw new InputError("Limite de 50 categorias personalizadas.");customCategories.push(c.category);}
    else {
      customCategories[i]=c.category;
      entries=entries.map(e=>e.category===c.previous?{...e,category:c.category.name}:e);
      plans=plans.map(e=>e.category===c.previous?{...e,category:c.category.name}:e);
      budgets=budgets.map(e=>e.category===c.previous?{...e,category:c.category.name}:e);
    }
  } else if(c.op==="deleteCategory") {
    if(!customCategories.some(ca=>ca.name===c.name))throw new InputError("Categoria personalizada não encontrada.");
    if(entries.some(e=>e.category===c.name)||plans.some(p=>p.category===c.name)||budgets.some(b=>b.category===c.name))throw new InputError("Esta categoria está em uso. Remova os vínculos antes de excluí-la.");
    customCategories=customCategories.filter(e=>e.name!==c.name);
  } else if(c.op==="setBudget") {
    validCategory(c.category);addMonth(c.month);
    budgets=budgets.filter(b=>b.month!==c.month||b.category!==c.category);
    if(c.cents!==null)budgets.push({month:c.month,category:c.category,cents:c.cents});
  } else if(c.op==="saveGoal") {
    const i=c.id?goals.findIndex(g=>g.id===c.id):-1;
    if(c.id&&i<0)throw new InputError("Meta não encontrada.");
    const goal={...c.goal,id:c.id||crypto.randomUUID()};
    if(i<0)goals.push(goal);else goals[i]=goal;
  } else if(c.op==="deleteGoal") {
    if(!goals.some(g=>g.id===c.id))throw new InputError("Meta não encontrada.");
    goals=goals.filter(g=>g.id!==c.id);
  } else if(c.op==="installments") {
    validCategory(c.entry.category);validateLinks(c.entry);validTags(c.entry);
    if(c.entry.cents===null||c.entry.cents<c.n*c.entry.split)throw new InputError("O valor total precisa permitir pelo menos um centavo por pessoa em cada parcela.");
    const each=Math.floor(c.entry.cents/c.n),extra=c.entry.cents%c.n,series=crypto.randomUUID();
    for(let j=0;j<c.n;j++){
      const date=moveDate(c.entry.date,j);addMonth(date.slice(0,7));
      entries.push({...c.entry,date,cents:each+(j<extra?1:0),paid:j===0&&c.entry.paid,id:crypto.randomUUID(),series,installment:{index:j+1,total:c.n}});
    }
  } else if (c.op === "addMonth") addMonth(c.month);
  else if (c.op === "save") {
    const i = c.id ? find(c.id) : -1,
      previous = entries[i],
      month = c.entry.date.slice(0, 7);
    const id = previous?.id || crypto.randomUUID(),
      series = previous?.series || id;
    const old = previous && planFor(ledger, previous);
    if (old && !previous.date.startsWith(month))
      throw new InputError("Altere apenas o dia do vencimento dentro deste mês.");
    if (entries.some((e, j) => j !== i && e.series === series && e.date.startsWith(month)))
      throw new InputError("Já existe uma cópia desta despesa nesse mês.");
    validCategory(c.entry.category);
    if(previous?.installment&&c.recurrence)throw new InputError("Uma parcela não pode virar recorrência.");
    const monthly = c.recurrence?.mode || previous?.monthly;
    if (c.entry.cents === null && monthly !== "variable" && !(previous?.cents === null && !c.recurrence))
      throw new InputError("Informe o valor ou escolha “Valor variável” para preencher depois.");
    addMonth(month);
    const saved: Entry = { ...c.entry, ...(c.entry.walletId===undefined&&previous?.walletId!==undefined?{walletId:previous.walletId}:{}),...(c.entry.cardId===undefined&&previous?.cardId!==undefined?{cardId:previous.cardId}:{}), ...(c.entry.tags===undefined&&previous?.tags!==undefined?{tags:previous.tags}:{}), id, series, ...(monthly ? { monthly } : {}), ...(previous?.installment?{installment:previous.installment}:{}) };
    validateLinks(saved);validTags(saved);
    if (i < 0) entries.push(saved);
    else entries[i] = saved;
    if (c.recurrence) {
      const { until, mode } = c.recurrence;
      if (until && (until <= month || until > increment(month, 36)))
        throw new InputError(changeProblems.until);
      if (old) {
        const kept = new Set(entries.filter((e) => e.series === series).map((e) => e.date.slice(0, 7)));
        for (const m of periods)
          if (m > month && !kept.has(m) && plans.some((p) => p.series === series && active(p, m)))
            skipped.add(m);
      }
      const { name, category, split, cents, date, walletId, cardId, tags } = saved;
      const day = old && date === dueDate(month, old.day) ? old.day : +date.slice(8);
      changed = {
        name,
        category,
        ...(walletId?{walletId}:{}),...(cardId?{cardId}:{}),...(tags?{tags}:{}),
        split,
        series,
        start: month,
        day,
        until,
        cents: mode === "variable" ? null : cents,
      };
      cut(series, month, changed);
      plans.push(changed);
      if (until) for (let m = increment(month, 1); m <= until; m = increment(m, 1)) addMonth(m);
    }
  } else if (c.op === "copy" || c.op === "duplicate") {
    const sources = entries.filter((x) => (c.op === "copy" ? x.date.startsWith(c.month) : x.id === c.id));
    if (!sources.length) throw new InputError("Não há despesas para duplicar.");
    const seen = new Set(entries.map((e) => e.series + e.date.slice(0, 7)));
    const planned = new Map<string, Plan[]>();
    for (const p of plans) {
      if (!planned.has(p.series)) planned.set(p.series, []);
      planned.get(p.series)!.push(p);
    }
    for (const source of sources) {
      if(source.installment)continue;
      for (let i = 1; i <= c.n; i++) {
        const date = moveDate(source.date, i),
          month = date.slice(0, 7),
          key = source.series + month;
        if (seen.has(key)) continue;
        const covered = planned.get(source.series)?.some((p) => active(p, month));
        if (source.monthly || covered) {
          if (covered) addMonth(month);
          continue;
        }
        addMonth(month);
        seen.add(key);
        entries.push({ ...source, id: crypto.randomUUID(), paid: false, date });
      }
    }
    if (entries.length === ledger.entries.length && !newMonths.size)
      throw new InputError(
        "Nenhuma cópia foi criada. As contas já estão nesses meses ou seguem a repetição que você escolheu.",
      );
  } else {
    const index = find(c.id),
      entry = entries[index];
    if (c.op === "delete") {
      entries.splice(index, 1);
      if (c.following && entry.monthly) cut(entry.series, entry.date.slice(0, 7));
    } else {
      if (entry.cents === null && c.paid) throw new InputError("Informe o valor antes de marcar como paga.");
      entries[index] = { ...entry, paid: c.paid, automatic: false };
    }
  }
  if (changed || newMonths.size) {
    const seen = new Set(entries.map((e) => e.series + e.date.slice(0, 7)));
    for (const plan of plans) {
      for (const m of plan === changed ? periods : newMonths) {
        if (!active(plan, m) || seen.has(plan.series + m) || (plan === changed && skipped.has(m))) continue;
        entries.push(scheduled(plan, m));
        seen.add(plan.series + m);
      }
    }
  }
  if(c.op==="delete"||c.op==="deleteIncome"){
    const existing=new Set(entries.map(x=>x.id)), existingIncome=new Set(incomes.map(x=>x.id)), removedAt=Date.now();
    if(c.op==="delete")for(const entry of ledger.entries)if(!existing.has(entry.id))trash.push({kind:"expense",id:crypto.randomUUID(),removedAt,entry});
    if(c.op==="deleteIncome")for(const income of ledger.incomes||[])if(!existingIncome.has(income.id))trash.push({kind:"income",id:crypto.randomUUID(),removedAt,income});
    // Não descarte automaticamente a lixeira; o usuário decide quando esvaziá-la.
    if(trash.length>500)throw new InputError("A lixeira está cheia. Exclua definitivamente alguns lançamentos antes de continuar.");
  }
  const next: Ledger = { ...(trash.length?{trash}:{}), months: Array.from(periods).sort(), entries, ...(plans.length ? { plans } : {}),
    ...(incomes.length?{incomes}:{}),...(customCategories.length?{customCategories}:{}),...(customTags.length?{customTags}:{}),...(loans.length?{loans}:{}),...(budgets.length?{budgets}:{}),...(goals.length?{goals}:{}),...(wallets.length?{wallets}:{}),...(cards.length?{cards}:{}),...(transfers.length?{transfers}:{}) };
  if(entries.length>12000||incomes.length>12000||budgets.length>3600||goals.length>100||wallets.length>50||cards.length>50||transfers.length>12000)throw new InputError("Limite de registros atingido.");
  if (!fits(next))
    throw new InputError("Sua lista está cheia. Exporte uma cópia antes de excluir despesas antigas.");
  return next;
}
export function monthlyBalance(ledger:Ledger,month:string){
  const expenses=ledger.entries.filter(e=>e.date.startsWith(month)), incomes=(ledger.incomes||[]).filter(e=>e.date.startsWith(month));
  const revenue=incomes.reduce((n,e)=>n+e.cents,0),received=incomes.filter(e=>e.received).reduce((n,e)=>n+e.cents,0),cost=sum(expenses),paid=sum(expenses.filter(e=>e.paid));
  const loanNet=loanMovements(ledger).filter(m=>m.date.startsWith(month)).reduce((n,m)=>n+m.cents,0);
  return {revenue,received,cost,paid,loanNet,balance:revenue-cost+loanNet,cash:received-paid+loanNet,missing:expenses.filter(e=>e.cents===null).length};
}
export function projection(ledger:Ledger,start:string,count=6){
  return Array.from({length:count},(_,i)=>increment(start,i+1)).filter(isMonth).map(month=>{
    const virtual=ledger.months.includes(month)?ledger:{...ledger,entries:[...ledger.entries,...(ledger.plans||[]).filter(p=>active(p,month)).map(p=>scheduled(p,month))]};
    return {month,...monthlyBalance(virtual,month)};
  });
}
export type Access = {
  state: "anonymous" | "new" | "pending" | "locked" | "open" | "blocked" | "offline" | "mfa";
  mfaEnabled?: boolean;
  tourSeen?: boolean;
  googleEnabled?:boolean;
  providers?:("google"|"discord"|"github"|"facebook"|"linkedin")[];
  googleOnly?:boolean;
  oauthURL?:string;
  linked?:boolean;
  linkedProviders?:("google"|"discord"|"github"|"facebook"|"linkedin")[];
  captchaSiteKey?:string;
  remindersAvailable?:boolean;
  remindersEnabled?:boolean;
  idleEnds?: number;
  mfaExpires?: number;
  sessions?: SessionInfo[];
  accessHistory?: AccessEvent[];
  financialHistory?: FinancialEvent[];
  deleted?: boolean;
  deletionExpires?: number;
  purpose?: "activate"|"recover"|"delete";
  blocked?: number;
  serverTime?: number;
  lockReason?: "login" | "code" | "extended" | null;
  recoverable?: boolean;
  unlocked?: boolean;
  revision?: number;
  ledger?: Ledger;
  push?: boolean;
  totp?: boolean;
  publicKey?: string;
  backup?: string;
  uri?: string;
  secret?: string;
  error?: string;
  feedback?: boolean;
  attempts?: number;
  ends?: number;
  canResume?: boolean;
  maskedEmail?: string;
  emailVerified?: boolean;
  codeAvailable?: boolean;
  activated?: boolean;
  viaLink?: boolean;
  changed?: boolean;
  resumeRecovery?: boolean;
  verification?: string;
  resendAt?: number;
  sent?: boolean;
};
