import { useEffect, useId, useState, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, History, RefreshCw, ShieldCheck } from "lucide-react";
import type { Access } from "@/lib/ledger";
import { dateBR } from "@/lib/ledger";
import { accessHistoryPage, MAX_ACCESS_EVENTS, MAX_FINANCIAL_EVENTS, type AccessEvent, type FinancialEvent } from "@/lib/security";
import { filterHistory, historyRangeError, type HistoryRange } from "@/lib/history";
import { saoPauloDay } from "@/lib/reminders";
import { type Call, friendlyError } from "./access";
import { DateField } from "./calendar";
import { Button, Note } from "./ui";

const accessLabels: Record<AccessEvent["event"],string> = {login:"Entrada confirmada",logout:"Sessão encerrada",revoked:"Outras sessões encerradas",blocked:"Acesso bloqueado",password:"Senha redefinida",mfa:"Autenticação em dois fatores configurada",mfaDisabled:"Autenticação em dois fatores desativada",socialUnlinked:"Conta social desvinculada"};
const actions: Record<FinancialEvent["action"],string> = {save:"Despesa cadastrada ou alterada",pay:"Pagamento atualizado",delete:"Despesa excluída",duplicate:"Despesa duplicada",copy:"Despesas copiadas",addMonth:"Mês adicionado",restore:"Backup restaurado",saveIncome:"Receita cadastrada ou alterada",deleteIncome:"Receita excluída",saveLoan:"Empréstimo salvo",deleteLoan:"Empréstimo excluído",loanPayment:"Devolução registrada",removeLoanPayment:"Devolução removida",saveTag:"Etiqueta salva",deleteTag:"Etiqueta removida",saveCategory:"Categoria personalizada salva",deleteCategory:"Categoria excluída",setBudget:"Orçamento atualizado",saveGoal:"Meta atualizada",deleteGoal:"Meta excluída",installments:"Parcelas criadas",saveWallet:"Carteira salva",deleteWallet:"Carteira excluída",saveCard:"Cartão salvo",deleteCard:"Cartão excluído",saveTransfer:"Transferência registrada",deleteTransfer:"Transferência excluída",payInvoice:"Pagamento de fatura atualizado",importRows:"Lançamentos importados",restoreTrash:"Lançamento restaurado da lixeira",purgeTrash:"Lançamento excluído definitivamente"};
const time = (at: number) => new Date(at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});

function HistoryCard<T extends { at: number }>({title,icon,events,today,limit,render}:{
 title:string;icon:ReactNode;events:T[]|undefined;today:string;limit:number;render:(event:T)=>ReactNode;
}) {
 const id=useId(),[range,setRange]=useState<HistoryRange|null>(null),[draft,setDraft]=useState<HistoryRange>({start:today,end:today});
 const [filtering,setFiltering]=useState(false),[page,setPage]=useState(1),[error,setError]=useState("");
 const applied=range??{start:today,end:today};
 const history=accessHistoryPage(filterHistory(events??[],applied),page);
 useEffect(()=>{if(page!==history.page)setPage(history.page);},[page,history.page]);
 useEffect(()=>{if(!range)setPage(1);},[today,range]);
 function toggle(){
  if(!filtering){setDraft(applied);setError("");}
  setFiltering(!filtering);
 }
 function apply(e:React.FormEvent){
  e.preventDefault();const problem=historyRangeError(draft,today);if(problem){setError(problem);return;}
  setRange({...draft});setPage(1);setFiltering(false);setError("");
 }
 function reset(){setRange(null);setPage(1);setDraft({start:today,end:today});setFiltering(false);setError("");}
 const label=range?(range.start===range.end?dateBR(range.start):dateBR(range.start)+" a "+dateBR(range.end)):"Hoje · "+dateBR(today);
 return <article className="panel setting stack historyCard" aria-labelledby={id}>
  <h2 id={id}>{icon}{title}</h2>
  <div className="historyFilterBar">
   <span className="historyPeriod">{label}</span>
   <Button className="compact historyFilterButton" aria-expanded={filtering} aria-controls={id+"-filter"} onClick={toggle}><CalendarDays size={17}/>{filtering?"Fechar filtro":"Filtrar período"}</Button>
  </div>
  {filtering&&<form id={id+"-filter"} className="historyFilter stack" onSubmit={apply}>
   <div className="historyDates"><DateField label="Data inicial" value={draft.start} min="1900-01-01" max={today} change={start=>{setDraft({...draft,start});setError("");}}/><DateField label="Data final" value={draft.end} min="1900-01-01" max={today} change={end=>{setDraft({...draft,end});setError("");}}/></div>
   <Note error={error}/><div className="historyFilterActions"><Button onClick={reset}>Somente hoje</Button><Button kind="primary" type="submit">Buscar</Button></div>
  </form>}
  {range&&!filtering&&<button className="p-button p-button-borderless textBtn historyToday" type="button" onClick={reset}>Voltar para hoje</button>}
  {events===undefined?<p className="helper">Aguardando atualização do histórico.</p>:history.total?<><ul className="p-list p-list-touch p-list-inset securityEvents historyEvents" aria-label={"Registros do "+title.toLocaleLowerCase("pt-BR")}>{history.items.map((event,i)=><li className="p-list-row" key={event.at+":"+(history.first+i)}>{render(event)}</li>)}</ul>
   <div className="historyPagination"><p className="helper" role="status">Mostrando {history.first}–{history.last} de {history.total} registros</p>
   {history.pageCount>1&&<nav aria-label={"Paginação do "+title.toLocaleLowerCase("pt-BR")} className="historyPageControls"><Button className="historyPageButton" aria-label="Página anterior" disabled={history.page===1} onClick={()=>setPage(history.page-1)}><ChevronLeft size={18} aria-hidden="true"/><span>Anterior</span></Button><span className="historyPageNumber" aria-live="polite">Página {history.page} de {history.pageCount}</span><Button className="historyPageButton" aria-label="Próxima página" disabled={history.page===history.pageCount} onClick={()=>setPage(history.page+1)}><span>Próxima</span><ChevronRight size={18} aria-hidden="true"/></Button></nav>}</div></>:<p className="historyEmpty">Nenhum registro {range?"neste período":"de hoje"}.</p>}
  <small className="helper">Últimos {limit} registros disponíveis.</small>
 </article>;
}
export function Histories({account,call}:{account:Access;call:Call}){
 const [today,setToday]=useState(()=>saoPauloDay()),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState("");
 useEffect(()=>{const update=()=>setToday(saoPauloDay());const timer=setInterval(update,30000);document.addEventListener("visibilitychange",update);return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",update);};},[]);
 async function refresh(){setBusy(true);setError("");setSuccess("");try{await call("securityOverview");setSuccess("Históricos atualizados.");}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 return <section className="settingsWide historiesGroup" aria-label="Históricos da conta">
  <div className="historyGroupHeading"><h2>Históricos</h2><Button className="compact" disabled={busy} onClick={refresh}><RefreshCw size={16}/> {busy?"Atualizando…":"Atualizar históricos"}</Button></div>
  <Note error={error} success={success}/>
  <div className="historyCards">
   <HistoryCard title="Histórico de acessos" icon={<ShieldCheck/>} events={account.accessHistory} today={today} limit={MAX_ACCESS_EVENTS} render={event=><span className="p-list-title">{accessLabels[event.event]}<small>{time(event.at)} · {event.device}</small></span>}/>
   <HistoryCard title="Histórico financeiro" icon={<History/>} events={account.financialHistory} today={today} limit={MAX_FINANCIAL_EVENTS} render={event=><span className="p-list-title">{actions[event.action]}<small>{time(event.at)} · {event.added} incluída(s), {event.changed} alterada(s), {event.removed} excluída(s)</small></span>}/>
  </div>
 </section>;
}
