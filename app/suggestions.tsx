import {useMemo} from "react";
import {Sparkles} from "lucide-react";
import {Button} from "./ui";
import {suggestEntries,type Suggestion} from "@/lib/suggestions";
import type {Ledger} from "@/lib/ledger";
export function EntrySuggestions({ledger,query,kind,choose}:{ledger:Ledger;query:string;kind:"expense"|"income";choose:(value:Suggestion)=>void}){
 const results=useMemo(()=>suggestEntries(ledger,query,kind),[ledger,query,kind]);
 if(!results.length)return null;
 return <div className="suggestions p-list p-list-touch p-list-inset" aria-label="Sugestões do seu histórico">
  <p className="helper"><Sparkles size={15} aria-hidden="true"/> Sugestões do seu histórico</p>
  {results.map(s=><Button className="suggestionChoice" key={JSON.stringify([s.name,s.category])} onClick={()=>choose(s)}><span>{s.name}</span>{s.category&&<small>{s.category}</small>}</Button>)}
 </div>;
}
