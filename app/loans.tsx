import { useState } from "react";
import { ArrowLeftRight, ArrowDownLeft, ArrowUpRight, Plus, Pencil, Trash2, CircleCheck } from "lucide-react";
import { dateBR, isDate, loanPaid, loanRemaining, parseMoney, type Ledger, type Loan, type Op } from "@/lib/ledger";
import { saoPauloDay } from "@/lib/reminders";
import { Button, Modal, Note, Select, Switch } from "./ui";
import { DateField } from "./calendar";
import type { Submit } from "./finance";

type Props={ledger:Ledger;month:string;show:(n:number)=>string;busy:boolean;submit:Submit};
type Edit={kind:"loan";item?:Loan}|{kind:"payment";item:Loan}|{kind:"remove";op:Op;label:string};
const decimal=(n:number)=>(n/100).toFixed(2).replace(".",",");
function LoanEditor({edit,ledger,month,show,busy,submit,close}:Props&{edit:Edit;close:()=>void}){
  const item=edit.kind==="remove"?undefined:edit.item;
  const [name,setName]=useState(item?.name||""),[direction,setDirection]=useState<Loan["direction"]>(item?.direction||"lent"),[date,setDate]=useState(edit.kind==="payment"?[item!.date,saoPauloDay()].sort()[1]:item?.date||(saoPauloDay().startsWith(month)?saoPauloDay():month+"-01")),[due,setDue]=useState(item?.due||""),[amount,setAmount]=useState(edit.kind==="payment"?decimal(loanRemaining(item!)):item?decimal(item.cents):""),[cash,setCash]=useState(item?.cash??true),[walletId,setWalletId]=useState(item?.walletId||""),[error,setError]=useState("");
  const title=edit.kind==="remove"?"Confirmar exclusão":edit.kind==="payment"?"Registrar devolução":item?"Editar empréstimo":"Novo empréstimo";
  async function save(){
    if(busy)return;
    let op:Op, message="Empréstimo salvo.";
    if(edit.kind==="remove"){op=edit.op;message="Registro removido.";}
    else{
      const cents=parseMoney(amount);
      if(!isDate(date)||!cents||cents>999999999999)return setError("Informe uma data válida e um valor maior que zero.");
      if(edit.kind==="payment"){
        if(date<edit.item.date||cents>loanRemaining(edit.item))return setError("Confira a data e o valor restante.");
        op={op:"loanPayment",id:edit.item.id,payment:{date,cents}};message="Devolução registrada.";
      }else{
        if(!name.trim()||due&&(!isDate(due)||due<date))return setError("Informe um apelido e confira o vencimento.");
        if(item&&cents<loanPaid(item))return setError("O valor não pode ser menor que as devoluções registradas.");
        if(cash&&walletId&&!ledger.wallets?.some(w=>w.id===walletId&&w.start<=date.slice(0,7)))return setError("Escolha uma carteira disponível na data.");
        op={op:"saveLoan",id:item?.id,loan:{name:name.trim(),direction,date,cents,...(due?{due}:{}),cash,walletId:cash&&walletId?walletId:null}};
      }
    }
    if(await submit(op,message))close();else setError("Não foi possível concluir. Confira a mensagem e tente novamente.");
  }
  return <Modal title={title} close={close} busy={busy}><form className="stack" onSubmit={e=>{e.preventDefault();void save();}}>
    {edit.kind==="remove"?<p>{edit.label}</p>:<>
      {edit.kind==="loan"?<>
        <label className="p-label field">Identificação<input className="p-field p-field-touch" autoComplete="off" value={name} maxLength={64} onChange={e=>setName(e.target.value)} placeholder="Ex.: Empréstimo familiar" required/><small>Use um apelido; não informe documentos, dados bancários ou informações sensíveis.</small></label>
        <label className="p-label field">Tipo<Select value={direction} onChange={e=>setDirection(e.target.value as Loan["direction"])}><option value="lent">Emprestei dinheiro · vou receber</option><option value="borrowed">Peguei emprestado · vou pagar</option></Select></label>
      </>:<div className="boxText"><ArrowLeftRight/><span><b>{item!.name}</b><small>Restante: {show(loanRemaining(item!))}</small></span></div>}
      <DateField value={date} change={setDate} min={edit.kind==="payment"?item!.date:"1900-01-01"} max="2199-12-31"/>
      <label className="p-label field">Valor (R$)<input className="p-field p-field-touch" inputMode="decimal" maxLength={18} value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0,00" required/></label>
      {edit.kind==="loan"&&<>
        <div className="field"><DateField label="Vencimento (opcional)" value={due} change={setDue} min={isDate(date)?date:"1900-01-01"} max="2199-12-31"/>{due&&<Button className="compact" onClick={()=>setDue("")}>Remover vencimento</Button>}</div>
        <div className="spread"><span>Considerar no saldo</span><Switch label="Considerar empréstimo no saldo" on={cash} change={()=>setCash(!cash)}/></div>
        <p className="helper">Ative apenas se ainda não registrou essas movimentações nas receitas ou despesas. O valor emprestado e as devoluções entram no saldo, sem serem classificados como renda ou gasto.</p>
        {cash&&!!ledger.wallets?.length&&<label className="p-label field">Carteira das movimentações<Select value={walletId} onChange={e=>setWalletId(e.target.value)}><option value="">Sem carteira</option>{ledger.wallets.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</Select></label>}
        {item&&<p className="helper">Alterar o tipo, data ou opção de saldo recalcula as movimentações anteriores deste empréstimo.</p>}
      </>}
    </>}
    <Note error={error}/><div className="actions"><Button onClick={close} disabled={busy}>Cancelar</Button><Button kind={edit.kind==="remove"?"danger":"primary"} type="submit" disabled={busy}>{edit.kind==="remove"?"Excluir":"Salvar"}</Button></div>
  </form></Modal>;
}
export function LoansPanel(props:Props){
  const {ledger,show,busy}=props;
  const [edit,setEdit]=useState<Edit|null>(null),[filter,setFilter]=useState("open"),[query,setQuery]=useState("");
  const loans=ledger.loans||[],today=saoPauloDay();
  const toReceive=loans.filter(l=>l.direction==="lent").reduce((n,l)=>n+loanRemaining(l),0),toPay=loans.filter(l=>l.direction==="borrowed").reduce((n,l)=>n+loanRemaining(l),0);
  const visible=loans.filter(l=>(filter==="all"||filter==="open"&&loanRemaining(l)>0||filter==="closed"&&loanRemaining(l)===0)&&l.name.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR"))).sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999")||b.date.localeCompare(a.date));
  return <section className="panel stack financePanel">
    <header className="spread"><h2><ArrowLeftRight/> Empréstimos</h2><Button kind="primary" onClick={()=>setEdit({kind:"loan"})} disabled={busy}><Plus/> Novo</Button></header>
    <div className="balanceGrid"><div><small><ArrowDownLeft/> A receber</small><strong>{show(toReceive)}</strong></div><div><small><ArrowUpRight/> A devolver</small><strong>{show(toPay)}</strong></div></div>
    <p className="helper">Acompanhe valores que emprestou ou recebeu, datas e devoluções parciais. O aplicativo não realiza empréstimos ou pagamentos.</p>
    <div className="fieldPair"><label className="p-label field">Buscar<input className="p-field p-field-touch" value={query} onChange={e=>setQuery(e.target.value)} maxLength={64} placeholder="Identificação"/></label><label className="p-label field">Situação<Select value={filter} onChange={e=>setFilter(e.target.value)}><option value="open">Em aberto</option><option value="closed">Quitados</option><option value="all">Todos</option></Select></label></div>
    {!visible.length&&<p className="helper">Nenhum empréstimo nesta lista.</p>}
    {visible.map(l=>{const remaining=loanRemaining(l),paid=loanPaid(l);return <article className="progressCard stack" key={l.id}>
      <header className="spread"><h3>{l.name}</h3><small>{remaining===0?<><CircleCheck size={15}/> Quitado</>:l.due&&l.due<today?"Vencido":l.due===today?"Vence hoje":"Em aberto"}</small></header>
      <small>{l.direction==="lent"?"Emprestei dinheiro":"Peguei emprestado"} · {dateBR(l.date)}{l.due?" · Vence "+dateBR(l.due):""}</small>
      <div className="balanceGrid"><div><small>Valor original</small><strong>{show(l.cents)}</strong></div><div><small>Restante</small><strong>{show(remaining)}</strong></div></div>
      <progress value={paid} max={l.cents} aria-label={"Valor devolvido de "+l.name}/><small>Devolvido: {show(paid)} · {l.cash?"Considerado no saldo":"Só acompanhamento"}{l.walletId?" · "+ledger.wallets?.find(w=>w.id===l.walletId)?.name:""}</small>
      <div className="financeActions">{remaining>0&&<Button kind="primary" disabled={busy} onClick={()=>setEdit({kind:"payment",item:l})}><Plus/> Devolução</Button>}<Button disabled={busy} onClick={()=>setEdit({kind:"loan",item:l})}><Pencil/> Editar</Button><Button disabled={busy} aria-label={"Excluir empréstimo "+l.name} onClick={()=>setEdit({kind:"remove",op:{op:"deleteLoan",id:l.id},label:"Excluir este empréstimo e suas devoluções? As movimentações vinculadas também sairão do saldo."})}><Trash2/></Button></div>
      {!!l.payments.length&&<details><summary>Histórico de devoluções ({l.payments.length})</summary>{[...l.payments].sort((a,b)=>b.date.localeCompare(a.date)).map(p=><div className="financeRow" key={p.id}><span className="financeDescription"><strong>{dateBR(p.date)}</strong><small>{show(p.cents)}</small></span><Button disabled={busy} aria-label={"Excluir devolução de "+dateBR(p.date)} onClick={()=>setEdit({kind:"remove",op:{op:"removeLoanPayment",id:l.id,paymentId:p.id},label:"Remover esta devolução? O valor restante será recalculado."})}><Trash2 size={16}/></Button></div>)}</details>}
    </article>;})}
    {edit&&<LoanEditor {...props} edit={edit} close={()=>setEdit(null)}/>}
  </section>;
}
