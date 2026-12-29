import { useState, useRef } from "react";
import { Upload, Download, FileSpreadsheet } from "lucide-react";
import { Button, Modal, Note, Select, Tick } from "./ui";
import { previewImport,type PreviewRow } from "@/lib/import";
import { readSpreadsheet } from "@/lib/upload";
import { download } from "@/lib/export";
import { InputError } from "@/lib/ledger";
import { dateBR, type Ledger } from "@/lib/ledger";
import type { Submit } from "./finance";
export function ImportPanel({ledger,show,busy,submit}:{ledger:Ledger;show:(n:number)=>string;busy:boolean;submit:Submit}){
  const [kind,setKind]=useState<"expense"|"income">("expense"),[rows,setRows]=useState<(string|number)[][]>([]),[open,setOpen]=useState(false),[duplicates,setDuplicates]=useState(false),[error,setError]=useState(""),[loading,setLoading]=useState(false),[selected,setSelected]=useState<Set<number>>(new Set());
  const [preview,setPreview]=useState<PreviewRow[]>([]);
  const fileInput=useRef<HTMLInputElement>(null);
  function prepare(data:(string|number)[][],type:"expense"|"income"){
    const result=previewImport(data,ledger,type);setPreview(result);setSelected(new Set(result.filter(x=>x.row&&!x.duplicate).map(x=>x.line)));setDuplicates(false);
  }
  async function choose(file?:File){
    if(!file)return;setLoading(true);setError("");setRows([]);setPreview([]);
    try{
      const data=await readSpreadsheet(file);
      prepare(data,kind);setRows(data);
    }catch(e){setError(e instanceof InputError?e.message:"Não conseguimos ler este arquivo. Verifique o formato e tente de novo.");}finally{setLoading(false);}
  }
  const eligible=preview.filter(x=>x.row&&(!x.duplicate||duplicates)),chosen=eligible.filter(x=>selected.has(x.line));
  async function save(){
    if(!chosen.length||chosen.length>200)return;
    const ok=await submit({op:"importRows",rows:chosen.map(x=>x.row!),allowDuplicates:duplicates},chosen.length+" lançamento(s) importado(s).");
    if(ok){setOpen(false);setRows([]);setPreview([]);}else setError("A importação não foi salva. Confira as duplicidades ou atualize os dados e tente novamente.");
  }
  return <><Button onClick={()=>{setOpen(true);setError("");setRows([]);setPreview([]);}}><Upload/> Importar planilha</Button>{open&&<Modal title="Importar lançamentos" close={()=>setOpen(false)} busy={busy||loading} wide><div className="stack">
    <p>Use o Excel ou CSV exportado pelo Saldo em Dia, ou baixe o modelo vazio e preencha suas despesas. São importados os lançamentos com valor preenchido, não as regras de recorrência ou os vínculos com carteiras e cartões.</p>
    <Button disabled={busy||loading} onClick={()=>{void download([], "xlsx", "modelo-importacao", []);}}><Download/> Baixar modelo Excel</Button>
    <small>Colunas obrigatórias: Data, Objeto (ou Descrição) e Valor. Tipo, Categoria, Divisão e Situação são opcionais. Para restaurar todos os dados, use o backup em Ajustes.</small>
    <small>Datas DD/MM/AAAA ou AAAA-MM-DD. Valores positivos. Tipo: Receita ou Despesa. Não inclua dados bancários. Máximo de 200 lançamentos por confirmação; arquivos até 2 MB.</small>
    <label className="field">Tipo quando a coluna Tipo estiver ausente<Select value={kind} onChange={e=>{const v=e.target.value as typeof kind;setKind(v);if(rows.length)prepare(rows,v);}}><option value="expense">Despesa</option><option value="income">Receita</option></Select></label>
    <input ref={fileInput} type="file" accept=".csv,.xlsx" hidden disabled={busy||loading} onChange={e=>{void choose(e.target.files?.[0]);e.target.value="";}}/>
    <Button disabled={busy||loading} onClick={()=>fileInput.current?.click()}><FileSpreadsheet size={18}/> Escolher arquivo CSV ou Excel</Button>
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
