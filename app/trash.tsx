import {useState} from "react";
import {Trash2, RotateCcw} from "lucide-react";
import {dateBR, type Ledger} from "@/lib/ledger";
import type {Submit} from "./finance";
import {Button,Modal} from "./ui";
export function TrashPanel({ledger,submit,busy,show}:{ledger:Ledger;submit:Submit;busy:boolean;show:(n:number)=>string}){
 const [open,setOpen]=useState(false),[confirm,setConfirm]=useState<string|null>(null);
 const items=[...(ledger.trash||[])].reverse();
 return <><Button onClick={()=>setOpen(true)}><Trash2/> Lixeira ({items.length})</Button>{open&&<Modal title="Lixeira de lançamentos" close={()=>{setOpen(false);setConfirm(null);}} busy={busy} wide><div className="stack">
 <p>Despesas e receitas excluídas ficam aqui até você restaurá-las ou apagá-las definitivamente. Restaurar uma despesa recorrente recupera apenas o lançamento, sem reativar sua repetição.</p>
 {!items.length&&<p className="helper">Nenhum lançamento na lixeira.</p>}
 {items.map(item=>{const e=item.kind==="expense"?item.entry:item.income;return <div className="financeRow" key={item.id}><div className="financeDescription"><strong>{e.name}</strong><small>{dateBR(e.date)} · {item.kind==="expense"?"Despesa":"Receita"}</small><b>{e.cents===null?"Valor a definir":show(e.cents)}</b></div><div className="stack"><Button disabled={busy} onClick={()=>{void submit({op:"restoreTrash",id:item.id},"Lançamento restaurado.");}}><RotateCcw size={16}/> Restaurar</Button>{confirm===item.id?<><Button kind="danger" disabled={busy} onClick={async()=>{if(await submit({op:"purgeTrash",id:item.id},"Lançamento excluído definitivamente."))setConfirm(null);}}>Confirmar exclusão</Button><Button onClick={()=>setConfirm(null)}>Cancelar</Button></>:<Button disabled={busy} onClick={()=>setConfirm(item.id)}><Trash2 size={16}/> Apagar</Button>}</div></div>})}
 </div></Modal>}</>;
}
