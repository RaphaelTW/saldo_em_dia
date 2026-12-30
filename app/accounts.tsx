import { useState } from "react";
import { Wallet, CreditCard, ArrowLeftRight, Pencil, Trash2, Plus } from "lucide-react";
import { cardInvoice, walletBalance } from "@/lib/accounts";
import { dateBR, isDate, isMonth, parseMoney, period, share, type Ledger, type Entry, type WalletAccount, type CreditCardAccount, type Op } from "@/lib/ledger";
import { Button, Modal, Note, Select } from "./ui";
import { DateField } from "./calendar";
import type { Submit } from "./finance";
type Edit={kind:"wallet";item?:WalletAccount}|{kind:"card";item?:CreditCardAccount}|{kind:"transfer"}|{kind:"confirm";op:Op;label:string};
type Props={ledger:Ledger;month:string;show:(n:number)=>string;submit:Submit;busy:boolean;openExpense:(e:Entry)=>void;openCardExpense?:(id:string)=>void};
const labels={available:"Disponível",cash:"Dinheiro",reserve:"Reserva"};
const dec=(n:number)=>String((n/100).toFixed(2)).replace(".",",");
function Editor({edit,ledger,month,submit,busy,close}:Props&{edit:Edit;close:()=>void}){
  const w=edit.kind==="wallet"?edit.item:undefined,c=edit.kind==="card"?edit.item:undefined;
  const [name,setName]=useState(w?.name||c?.name||""),[kind,setKind]=useState<WalletAccount["kind"]>(w?.kind||"available"),[amount,setAmount]=useState(w?dec(w.opening):c?dec(c.limit):edit.kind==="wallet"?"0,00":""),[start,setStart]=useState(w?.start||month),[closing,setClosing]=useState(c?.closing||5),[due,setDue]=useState(c?.due||10),[from,setFrom]=useState(ledger.wallets?.[0]?.id||""),[to,setTo]=useState(ledger.wallets?.[1]?.id||""),[date,setDate]=useState(month+"-01"),[error,setError]=useState("");
  const signed=()=>amount.trim().startsWith("-")?-parseMoney(amount.trim().slice(1)):parseMoney(amount);
  const moneyValid=()=>/^-?\d{1,10}([,.]\d{1,2})?$/.test(amount.trim());
  async function save(){
    let op:Op;
    if(edit.kind==="confirm")op=edit.op;
    else if(edit.kind==="wallet"){
      if(!name.trim()||!moneyValid()||!isMonth(start))return setError("Informe o nome, saldo inicial e mês de início.");
      op={op:"saveWallet",id:w?.id,wallet:{name,kind,opening:signed(),start}};
    }else if(edit.kind==="card"){
      if(!name.trim()||!parseMoney(amount)||!Number.isInteger(closing)||closing<1||closing>31||!Number.isInteger(due)||due<1||due>31)return setError("Informe nome, limite e dias de fechamento e vencimento entre 1 e 31.");
      op={op:"saveCard",id:c?.id,card:{name,limit:parseMoney(amount),closing,due}};
    }else{
      if(!isDate(date)||!parseMoney(amount)||!from||!to||from===to)return setError("Escolha duas carteiras diferentes, data e valor.");
      op={op:"saveTransfer",transfer:{from,to,date,cents:parseMoney(amount)}};
    }
    if(await submit(op,"Registro atualizado."))close();else setError("Não foi possível concluir. Confira os campos e vínculos.");
  }
  const title=edit.kind==="confirm"?"Confirmar ação":edit.kind==="wallet"?(w?"Editar carteira":"Nova carteira"):edit.kind==="card"?(c?"Editar cartão":"Novo cartão"):"Transferir entre carteiras";
  return <Modal title={title} close={close} busy={busy}><form className="stack" onSubmit={e=>{e.preventDefault();void save();}}>
    {(edit.kind==="wallet"||edit.kind==="card")&&<label className="field">Apelido<input className="p-field p-field-touch" value={name} onChange={e=>setName(e.target.value)} maxLength={64} placeholder={edit.kind==="wallet"?"Ex.: Reserva":"Ex.: Cartão principal"}/><small>Não informe dados bancários ou número de cartão.</small></label>}
    {edit.kind==="wallet"&&<><label className="field">Tipo<Select value={kind} onChange={e=>setKind(e.target.value as WalletAccount["kind"])}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></label><label className="field">Mês de início<input className="p-field p-field-touch" type="month" min="1900-01" max="2199-12" value={start} onChange={e=>setStart(e.target.value)}/></label><p className="helper">Saldo inicial antes dos lançamentos desse mês. Pode ser negativo.</p></>}
    {edit.kind==="card"&&<div className="fieldPair"><label className="field">Dia do fechamento<input type="number" min={1} max={31} className="p-field p-field-touch" value={closing} onChange={e=>setClosing(+e.target.value)}/></label><label className="field">Dia do vencimento<input type="number" min={1} max={31} className="p-field p-field-touch" value={due} onChange={e=>setDue(+e.target.value)}/></label></div>}
    {edit.kind==="transfer"&&<><label className="field">Origem<Select value={from} onChange={e=>setFrom(e.target.value)}>{ledger.wallets?.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</Select></label><label className="field">Destino<Select value={to} onChange={e=>setTo(e.target.value)}>{ledger.wallets?.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</Select></label><DateField value={date} change={setDate} min="1900-01-01" max="2199-12-31"/><p className="helper">Apenas um registro do controle pessoal: não faz transferência bancária nem altera o saldo global.</p></>}
    {edit.kind!=="confirm"&&<label className="field">{edit.kind==="wallet"?"Saldo inicial":edit.kind==="card"?"Limite":"Valor"} (R$)<input className="p-field p-field-touch" inputMode="decimal" maxLength={18} value={amount} onChange={e=>setAmount(e.target.value)}/></label>}
    {edit.kind==="confirm"&&<p>{edit.label}</p>}
    <Note error={error}/><Button kind={edit.kind==="confirm"?"danger":"primary"} type="submit" disabled={busy}>{edit.kind==="confirm"?"Confirmar":"Salvar"}</Button><Button onClick={close} disabled={busy}>Cancelar</Button>
  </form></Modal>
}
export function AccountsPanel(props:Props){
  const {ledger,month,show,submit,busy,openExpense,openCardExpense}=props;
  const [edit,setEdit]=useState<Edit|null>(null);
  const wallets=ledger.wallets||[],cards=ledger.cards||[],transfers=(ledger.transfers||[]).filter(t=>t.date.startsWith(month));
  const total=wallets.reduce((n,w)=>n+walletBalance(ledger,w,month).balance,0);
  const del=(op:Op,label:string)=>setEdit({kind:"confirm",op,label});
  return <div className="stack">
    <section className="panel stack financePanel"><header className="spread"><h2><Wallet/> Carteiras financeiras</h2><Button kind="primary" onClick={()=>setEdit({kind:"wallet"})}><Plus/> Carteira</Button></header>
      <div className="balanceGrid"><div><small>Saldo das carteiras · {period(month)}</small><strong>{show(total)}</strong></div><div><small>Em reservas</small><strong>{show(wallets.filter(w=>w.kind==="reserve").reduce((n,w)=>n+walletBalance(ledger,w,month).balance,0))}</strong></div></div>
      <p className="helper">Vincule receitas e despesas às carteiras nos formulários. Recebimentos, pagamentos confirmados e empréstimos vinculados movimentam o saldo. Lançamentos sem carteira continuam no balanço geral.</p>
      <div className="financeTwo">{wallets.map(w=><article className="progressCard" key={w.id}><header className="spread"><h3>{w.name}</h3><small>{labels[w.kind]}</small></header><strong>{show(walletBalance(ledger,w,month).balance)}</strong><small>Início: {period(w.start)} · saldo inicial {show(w.opening)}</small><div className="financeActions"><Button onClick={()=>setEdit({kind:"wallet",item:w})}><Pencil/> Editar</Button><Button aria-label={"Excluir "+w.name} onClick={()=>del({op:"deleteWallet",id:w.id},"Excluir a carteira "+w.name+"?")}><Trash2/></Button></div></article>)}</div>
      {!wallets.length&&<p>Crie uma carteira para organizar dinheiro disponível, espécie ou reservas.</p>}
      <Button disabled={wallets.length<2} onClick={()=>setEdit({kind:"transfer"})}><ArrowLeftRight/> Registrar transferência interna</Button>
      {transfers.map(t=><div className="financeRow" key={t.id}><ArrowLeftRight/><div className="financeDescription"><strong>{wallets.find(w=>w.id===t.from)?.name} → {wallets.find(w=>w.id===t.to)?.name}</strong><small>{dateBR(t.date)}</small></div><b>{show(t.cents)}</b><Button aria-label="Excluir transferência" onClick={()=>del({op:"deleteTransfer",id:t.id},"Remover o registro de transferência?")}><Trash2/></Button></div>)}
    </section>
    <section className="panel stack financePanel"><header className="spread"><h2><CreditCard/> Cartões e faturas</h2><Button kind="primary" onClick={()=>setEdit({kind:"card"})}><Plus/> Cartão</Button></header>
      <p className="helper">Apenas apelido, limite e datas. Vincule compras a um cartão e use o vencimento da fatura como data do lançamento. O limite disponível é estimado pelos lançamentos pendentes cadastrados; não é consultado no banco.</p>
      {!cards.length&&<p>Cadastre um cartão para organizar as faturas.</p>}
      {cards.map(c=>{const a=cardInvoice(ledger,c,month);return <article className="progressCard stack" key={c.id}><header className="spread"><h3>{c.name}</h3><small>{period(month)}</small></header>
        <div className="balanceGrid"><div><small>Limite cadastrado</small><strong>{show(c.limit)}</strong></div><div><small>Limite disponível estimado</small><strong>{show(a.available)}</strong></div><div><small>Fatura do mês</small><strong>{show(a.total)}</strong></div><div><small>Pendente</small><strong>{show(a.pending)}</strong></div></div>
        <progress max={c.limit} value={Math.min(c.limit,a.outstanding)} aria-label="Limite utilizado"/>
        <small>Fechamento {dateBR(a.closing)} · Vencimento {dateBR(a.due)}</small>{!!a.missing&&<p className="helper">Fatura parcial: {a.missing} lançamento(s) sem valor.</p>}
        <div className="financeActions"><Button onClick={()=>openCardExpense?.(c.id)}><Plus/> Compra</Button><Button onClick={()=>setEdit({kind:"card",item:c})}><Pencil/> Editar</Button><Button aria-label={"Excluir "+c.name} onClick={()=>del({op:"deleteCard",id:c.id},"Excluir o cartão "+c.name+"?")}><Trash2/></Button></div>
        {a.items.map(e=><button className="p-button p-button-touch financeRow" key={e.id} onClick={()=>openExpense(e)}><span className="financeDescription"><strong>{e.name}</strong><small>{dateBR(e.date)} · {e.paid?"Pago":"Pendente"}</small></span><b>{share(e)===null?"A preencher":show(share(e)!)}</b><Pencil size={16}/></button>)}
        {a.items.length>0&&<Button disabled={busy||!!a.missing} onClick={()=>del({op:"payInvoice",id:c.id,month,paid:a.items.some(e=>!e.paid)},a.items.some(e=>!e.paid)?"Marcar todos os lançamentos desta fatura como pagos?":"Reabrir todos os lançamentos desta fatura?")}>{a.items.some(e=>!e.paid)?"Marcar fatura paga":"Reabrir fatura"}</Button>}
      </article>})}
    </section>
    {edit&&<Editor {...props} edit={edit} close={()=>setEdit(null)}/>}
  </div>
}
