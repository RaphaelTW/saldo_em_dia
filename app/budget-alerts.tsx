import { Bell } from "lucide-react";
import { budgetAlerts } from "@/lib/insights";
import type { Ledger } from "@/lib/ledger";
import { Button,CategoryIcon } from "./ui";
type Props={ledger:Ledger;month:string;show:(n:number)=>string;go?:()=>void};
export function BudgetNotices({ledger,month,show,go}:Props){
  const alerts=budgetAlerts(ledger,month);
  if(!alerts.length)return null;
  return <section className="panel stack financePanel budgetNotices" aria-label="Notificações de orçamento">
    <header className="spread"><h2><Bell/> Alertas de orçamento</h2>{go&&<Button onClick={go}>Ver orçamento</Button>}</header>
    {alerts.map(a=><div className="financeRow" key={a.category}><CategoryIcon category={a.category}/><div className="financeDescription"><strong>{a.category} · {a.level==="limit"?"Limite atingido":"Próximo do limite"}</strong><small>{show(a.spent)} de {show(a.cents)}{a.missing?" · Há valores a preencher":""}</small></div><b>{Math.round(a.ratio*100)}%</b></div>)}
    <small>Os avisos são atualizados no aplicativo conforme você registra gastos.</small>
  </section>;
}
