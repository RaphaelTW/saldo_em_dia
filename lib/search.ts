import { dateBR, period, type Entry, type Income, type Ledger } from "./ledger.ts";
export type SearchResult = { kind: "expense"; item: Entry } | { kind: "income"; item: Income };
export type SearchKind = "all" | SearchResult["kind"];
const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
export function searchLedger(ledger: Ledger, query: string, kind: SearchKind = "all"): SearchResult[] {
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const results: SearchResult[] = [
    ...ledger.entries.map(item => ({kind:"expense" as const, item})),
    ...(ledger.incomes || []).map(item => ({kind:"income" as const, item})),
  ];
  return results.filter(result => {
    if (kind !== "all" && result.kind !== kind) return false;
    const item = result.item;
    const status = result.kind === "expense"
      ? result.item.paid ? "despesa paga" : "despesa pendente"
      : result.item.received ? "receita recebida" : "receita pendente";
    const haystack = normalize([item.name, ...(item.tags||[]), item.date, dateBR(item.date), period(item.date.slice(0,7),true), status, result.kind === "expense" ? result.item.category : ""].join(" "));
    return words.every(word => haystack.includes(word));
  }).sort((a,b) => b.item.date.localeCompare(a.item.date) || a.item.name.localeCompare(b.item.name,"pt-BR"));
}
