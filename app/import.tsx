import { useState } from "react";
import { Upload, FileSpreadsheet } from "lucide-react";
import { Button, Modal, Note, Select, Tick } from "./ui";
import { csvRows,xlsxRows,previewImport,type PreviewRow } from "@/lib/import";
import { dateBR, type Ledger } from "@/lib/ledger";
import type { Submit } from "./finance";
export function ImportPanel({ledger,show,busy,submit}:{ledger:Ledger;show:(n:number)=>string;busy:boolean;submit:Submit}){
  const [kind,setKind]=useState<"expense"|"income">("expense"),[rows,setRows]=useState<(string|number)[][]>([]),[open,setOpen]=useState(false),[duplicates,setDuplicates]=useState(false),[error,setError]=useState(""),[loading,setLoading]=useState(false),[selected,setSelected]=useState<Set<number>>(new Set());
  const [preview,setPreview]=useState<PreviewRow[]>([]);
  function prepare(data:(string|number)[][],type:"expense"|"income"){
    const result=previewImport(data,ledger,type);setPreview(result);setSelected(new Set(result.filter(x=>x.row&&!x.duplicate).map(x=>x.line)));setDuplicates(false);
  }
  async function choose(file?:File){
    if(!file)return;setLoading(true);setError("");setRows([]);setPreview([]);
    try{
      if(file.size>2_000_000)throw new Error("Escolha um arquivo de até 2 MB.");
      const data=file.name.toLowerCase().endsWith(".xlsx")?xlsxRows(new Uint8Array(await file.arrayBuffer())):file.name.toLowerCase().endsWith(".csv")?csvRows(await file.text()):null;
      if(!data)throw new Error("Escolha um arquivo CSV ou Excel .xlsx.");
      prepare(data,kind);setRows(data);
    }catch(e){setError(e instanceof Error&&e.name!=="TypeError"&&e.message.length<180?e.message:"Não conseguimos ler este arquivo. Verifique o formato e tente de novo.");}finally{setLoading(false);}
  }
  const eligible=preview.filter(x=>x.row&&(!x.duplicate||duplicates)),chosen=eligible.filter(x=>selected.has(x.line));
  async function save(){
    if(!chosen.length||chosen.length>200)return;
    const ok=await submit({op:"importRows",rows:chosen.map(x=>x.row!),allowDuplicates:duplicates},chosen.length+" lançamento(s) importado(s).");
    if(ok){setOpen(false);setRows([]);setPreview([]);}else setError("A importação não foi salva. Confira as duplicidades ou atualize os dados e tente novamente.");
  }
  return <><Button onClick={()=>{setOpen(true);setError("");setRows([]);setPreview([]);}}><Upload/> Importar planilha</Button>{open&&<Modal title="Importar lançamentos" close={()=>setOpen(false)} busy={busy||loading} wide><div className="stack">
    <p>Importe a primeira aba de um Excel .xlsx ou um CSV. Use Data, Objeto/Descrição e Valor; Tipo, Categoria, Divisão e Situação são opcionais.</p>
    <small>Datas DD/MM/AAAA ou AAAA-MM-DD. Valores positivos. Tipo: Receita ou Despesa. Não inclua dados bancários. Máximo de 200 lançamentos por confirmação; arquivos até 2 MB.</small>
    <label className="field">Tipo quando a coluna Tipo estiver ausente<Select value={kind} onChange={e=>{const v=e.target.value as typeof kind;setKind(v);if(rows.length)prepare(rows,v);}}><option value="expense">Despesa</option><option value="income">Receita</option></Select></label>
    <label className="field"><FileSpreadsheet size={18}/> Escolher arquivo CSV ou Excel<input type="file" className="p-field p-field-touch" accept=".csv,.xlsx" disabled={busy||loading} onChange={e=>{void choose(e.target.files?.[0]);e.target.value="";}}/></label>
    {loading&&<p role="status">Preparando a prévia…</p>}
    {!!preview.length&&<><p aria-live="polite">{chosen.length} selecionado(s) · {preview.filter(x=>x.issue).length} inválido(s) · {preview.filter(x=>x.duplicate).length} possível(is) duplicado(s).</p>
      <Tick label="Permitir registros duplicados" checked={duplicates} change={()=>{setDuplicates(!duplicates);if(duplicates)setSelected(new Set([...selected].filter(i=>!preview.find(x=>x.line===i)?.duplicate)));}}>Permitir selecionar possíveis duplicados</Tick>
      <div className="financeActions"><Button onClick={()=>setSelected(new Set(eligible.slice(0,200).map(x=>x.line)))}>Selecionar até 200</Button><Button onClick={()=>setSelected(new Set())}>Limpar seleção</Button></div>
      <div className="importPreview">{preview.map(x=>{const e=x.row?(x.row.kind==="expense"?x.row.entry:x.row.income):null;return <div className="financeRow" key={x.line}>
      {e?<Tick label={"Selecionar linha "+x.line} checked={selected.has(x.line)&&(!x.duplicate||duplicates)} disabled={(!duplicates&&!!x.duplicate)||busy} change={()=>setSelected(old=>{const n=new Set(old);if(n.has(x.line))n.delete(x.line);else if(n.size<200)n.add(x.line);return n;})}/>:null}
      <div className="financeDescription"><strong>{e?e.name:"Linha "+x.line}</strong><small>{e?dateBR(e.date)+" · "+(x.row?.kind==="income"?"Receita":"Despesa"):x.issue}</small>{x.duplicate&&<small>Possível duplicado</small>}{x.warning&&<small>{x.warning}</small>}</div>{e&&<b>{show(e.cents??0)}</b>}</div>})}</div>
      {chosen.length>200&&<p className="helper">Selecione no máximo 200 registros por vez.</p>}
      <Button kind="primary" disabled={busy||loading||!chosen.length||chosen.length>200} onClick={save}>Confirmar importação de {chosen.length} lançamento(s)</Button></>}
    <Note error={error}/><Button disabled={busy||loading} onClick={()=>setOpen(false)}>Cancelar</Button>
  </div></Modal>}</>
}
