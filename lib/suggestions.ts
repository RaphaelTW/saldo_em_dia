import {allCategories,type Ledger} from "./ledger.ts";

const normalize=(value:string)=>value.normalize("NFD").replace(/\p{M}/gu,"").trim().replace(/\s+/g," ").toLocaleLowerCase("pt-BR");
export type Suggestion={name:string;category?:string};
/** Sugestões locais, limitadas, derivadas dos lançamentos ativos da própria conta. */
export function suggestEntries(ledger:Ledger,query:string,kind:"expense"|"income"):Suggestion[]{
 const q=normalize(query);
 if(q.length<2||q.length>64)return [];
 const categories=new Set(allCategories(ledger));
 const candidates=new Map<string,{suggestion:Suggestion;count:number;date:string;rank:number}>();
 for(const entry of kind==="expense"?ledger.entries:ledger.incomes||[]){
  const name=normalize(entry.name);
  if(!name.includes(q))continue;
  const category="category" in entry&&categories.has(entry.category)?entry.category:undefined;
  const key=JSON.stringify([name,category]);
  const rank=name===q?0:name.startsWith(q)?1:2;
  const previous=candidates.get(key);
  if(previous){previous.count++;if(entry.date>previous.date){previous.date=entry.date;previous.suggestion={name:entry.name,category};}}
  else candidates.set(key,{suggestion:{name:entry.name,category},count:1,date:entry.date,rank});
 }
 return [...candidates.values()].sort((a,b)=>a.rank-b.rank||b.count-a.count||b.date.localeCompare(a.date)||a.suggestion.name.localeCompare(b.suggestion.name,"pt-BR")).slice(0,5).map(c=>c.suggestion);
}
