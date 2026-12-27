import { useMemo, useState } from "react";
import { Search, ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import { searchLedger, type SearchKind, type SearchResult } from "@/lib/search";
import { dateBR, share, type Ledger } from "@/lib/ledger";
import { Modal, Select } from "./ui";
export function GlobalSearch({ledger,show,close,choose}:{ledger:Ledger;show:(n:number)=>string;close:()=>void;choose:(result:SearchResult)=>void}) {
  const [query,setQuery]=useState(""),[kind,setKind]=useState<SearchKind>("all");
  const results=useMemo(()=>searchLedger(ledger,query,kind),[ledger,query,kind]);
  return <Modal title="Buscar lançamentos" close={close}>
    <div className="stack globalSearch">
      <label className="field">Pesquisar em todos os meses
        <input className="p-field p-field-touch" data-focus="amount" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ex.: salário, internet, janeiro" maxLength={100}/>
      </label>
      <label className="field">Tipo de lançamento
        <Select value={kind} onChange={e=>setKind(e.target.value as SearchKind)}>
          <option value="all">Todos</option><option value="expense">Despesas</option><option value="income">Receitas</option>
        </Select>
      </label>
      <p className="helper" aria-live="polite">{!query.trim()?"Digite um nome, categoria, mês, data ou situação.":results.length===0?"Nenhum lançamento encontrado.":results.length+" lançamento(s) encontrado(s)."+(results.length>100?" Exibindo os 100 mais recentes.":"")}</p>
      <div className="searchResults">
      {results.slice(0,100).map(result=>{
        const {item}=result, cents=result.kind==="expense"?share(result.item):result.item.cents;
        return <button key={result.kind+item.id} type="button" className="p-button p-button-touch financeRow globalSearchResult" onClick={()=>choose(result)}>
          {result.kind==="expense"?<ArrowUpRight/>:<ArrowDownLeft/>}
          <span className="financeDescription"><strong>{item.name}</strong><small>{dateBR(item.date)} · {result.kind==="expense"?result.item.category:"Receita"} · {result.kind==="expense"?(result.item.paid?"Paga":"Pendente"):(result.item.received?"Recebida":"Pendente")}</small></span>
          <b>{cents===null?"A preencher":show(cents)}</b><ChevronRight/>
        </button>;
      })}
      </div>
      {!query.trim()&&<Search aria-hidden="true" className="searchHint"/>}
    </div>
  </Modal>;
}
