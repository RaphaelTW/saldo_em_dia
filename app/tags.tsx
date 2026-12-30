import { useState } from "react";
import { Tag, Plus, Pencil, Trash2 } from "lucide-react";
import { Button, Modal, Note } from "./ui";
import type { Ledger, Op } from "@/lib/ledger";

export function TagBadges({tags}:{tags?:string[]}){
  return tags?.length?<span className="tagBadges">{tags.map(t=><span className="tagBadge" key={t}>#{t}</span>)}</span>:null;
}
export function TagPicker({ledger,tags,change}:{ledger:Ledger;tags:string[];change:(v:string[])=>void}){
  if(!ledger.customTags?.length)return null;
  return <fieldset className="tagPicker"><legend>Etiquetas (opcional)</legend><div className="tagBadges">{ledger.customTags.map(t=><button type="button" className="p-button p-button-touch tagChoice" key={t} aria-pressed={tags.includes(t)} disabled={!tags.includes(t)&&tags.length>=8} onClick={()=>change(tags.includes(t)?tags.filter(x=>x!==t):[...tags,t])}>#{t}</button>)}</div><small>Selecione até 8 etiquetas.</small></fieldset>;
}
export function TagTools({ledger,busy,submit}:{ledger:Ledger;busy:boolean;submit:(op:Op,message:string)=>Promise<boolean>}){
  const [edit,setEdit]=useState<{previous?:string;remove?:boolean}|null>(null);
  const [name,setName]=useState("");const [error,setError]=useState("");
  function open(previous?:string,remove=false){setName(previous||"");setError("");setEdit({previous,remove});}
  return <section className="panel stack financePanel"><header className="spread"><h2><Tag/> Minhas etiquetas</h2><Button className="compact" onClick={()=>open()}><Plus/> Nova</Button></header>
    <p className="helper">Organize receitas e despesas por contexto, como Família, Trabalho ou Viagem. Você pode buscar pelo nome da etiqueta.</p>
    {ledger.customTags?.map(t=><div className="financeRow" key={t}><TagBadges tags={[t]}/><div className="financeActions"><Button className="compact" aria-label={"Editar etiqueta "+t} onClick={()=>open(t)}><Pencil size={16}/></Button><Button className="compact" aria-label={"Remover etiqueta "+t} onClick={()=>open(t,true)}><Trash2 size={16}/></Button></div></div>)}
    {edit&&<Modal title={edit.remove?"Remover etiqueta":edit.previous?"Editar etiqueta":"Nova etiqueta"} busy={busy} close={()=>setEdit(null)}>
      <form className="stack" onSubmit={async e=>{e.preventDefault();if(busy)return;const value=name.trim();if(!value){setError("Digite um nome para a etiqueta.");return;}const op:Op=edit.remove?{op:"deleteTag",name:edit.previous!}:{op:"saveTag",name:value,previous:edit.previous};if(await submit(op,edit.remove?"Etiqueta removida. Seus lançamentos foram mantidos.":"Etiqueta salva."))setEdit(null);else setError("Não foi possível salvar. Confira a mensagem e tente de novo.");}}>
        {edit.remove?<p>Remover #{name} dos lançamentos? Nenhuma receita ou despesa será excluída.</p>:<label className="p-label field">Nome da etiqueta<input className="p-field p-field-touch" value={name} onChange={e=>{setName(e.target.value);setError("");}} maxLength={24} required placeholder="Ex.: Família" autoComplete="off"/></label>}
        <Note error={error}/><div className="actions"><Button onClick={()=>setEdit(null)} disabled={busy}>Cancelar</Button><Button type="submit" kind={edit.remove?"danger":"primary"} disabled={busy}>{edit.remove?"Remover":"Salvar"}</Button></div>
      </form></Modal>}
  </section>;
}
