import { unzipSync,strFromU8 } from "fflate";
import { allCategories, importRowSchema, importKey, knownImportKeys, isDate, parseMoney, type Ledger, type ImportedRow, InputError } from "./ledger.ts";
const header=(v:unknown)=>String(v??"").trim().normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
export function csvRows(text:string):string[][] {
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))throw new InputError("Escolha um CSV de texto válido, em UTF-8.");
  const source=text.replace(/^\uFEFF/,"");
  const first=source.split(/\r?\n/,1)[0];
  const sep=first.includes(";")?";":first.includes("\t")?"\t":",";
  let row:string[]=[],cell="",quoted=false;const rows:string[][]=[];
  for(let i=0;i<source.length;i++){
    const c=source[i];
    if(c==='"'){
      if(quoted&&source[i+1]==='"'){cell+='"';i++;}
      else if(quoted||!cell)quoted=!quoted;
      else cell+=c;
    }else if(!quoted&&c===sep){row.push(cell);cell="";}
    else if(!quoted&&(c==="\n"||c==="\r")){
      if(c==="\r"&&source[i+1]==="\n")i++;
      row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell="";
    }else cell+=c;
    if(cell.length>20000||row.length>100||rows.length>1000)throw new InputError("A planilha ultrapassa o limite de linhas ou colunas.");
  }
  if(quoted)throw new InputError("O CSV contém aspas sem fechamento.");
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
  return rows;
}
type Cell=string|number;
const nodes=(node:Document|Element,name:string)=>Array.from(node.getElementsByTagNameNS("*",name));
function xml(s:string){
  if(/<!DOCTYPE|<!ENTITY/i.test(s))throw new InputError("Este arquivo contém um formato XML não aceito.");
  const doc=new DOMParser().parseFromString(s,"application/xml");
  if(doc.getElementsByTagName("parsererror").length)throw new InputError("Não foi possível ler a planilha.");
  return doc;
}
export function xlsxRows(data:Uint8Array):Cell[][] {
  if(data.length<22||data[0]!==0x50||data[1]!==0x4b||data[2]!==3||data[3]!==4)throw new InputError("Escolha uma pasta de trabalho Excel .xlsx válida.");
  let size=0,count=0,total=0;
  const names=new Set<string>();
  const files=unzipSync(data,{filter:f=>{
    if(++count>512||names.has(f.name)||!Number.isSafeInteger(f.originalSize)||f.originalSize<0||f.size>data.length)throw new InputError("A estrutura da planilha não é compatível.");
    names.add(f.name);
    total+=f.originalSize;
    if(total>20_000_000)throw new InputError("Planilha muito grande. Use um arquivo menor.");
    if(/(?:^|\/)(?:vbaProject[^/]*|activeX|embeddings|externalLinks|macrosheets)(?:\/|\.|$)/i.test(f.name))throw new InputError("Use um Excel .xlsx sem macros, objetos incorporados ou vínculos externos.");
    const allowed=f.name==="[Content_Types].xml"||/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(f.name);
    if(allowed){size+=f.originalSize;if(size>8_000_000)throw new InputError("Planilha muito grande. Use um arquivo menor.");}
    return allowed;
  }});
  const get=(path:string)=>files[path]?xml(strFromU8(files[path])):null;
  const types=get("[Content_Types].xml");
  if(!types||!nodes(types,"Override").some(e=>e.getAttribute("PartName")==="/xl/workbook.xml"&&e.getAttribute("ContentType")==="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml")||nodes(types,"Override").some(e=>/macroenabled|vba|activex|oleobject/i.test(e.getAttribute("ContentType")||"")))throw new InputError("Escolha um Excel .xlsx sem macros.");
  const book=get("xl/workbook.xml"),rels=get("xl/_rels/workbook.xml.rels");
  if(!book||!rels)throw new InputError("Escolha uma pasta de trabalho Excel .xlsx válida.");
  if(nodes(book,"workbookPr")[0]?.getAttribute("date1904")==="1"||nodes(book,"workbookPr")[0]?.getAttribute("date1904")==="true")throw new InputError("A planilha utiliza calendário de 1904. Exporte como CSV antes de importar.");
  const first=nodes(book,"sheet").find(s=>s.getAttribute("state")!=="hidden"&&s.getAttribute("state")!=="veryHidden");
  const id=first?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")||first?.getAttribute("r:id");
  const relation=nodes(rels,"Relationship").find(e=>e.getAttribute("Id")===id&&e.getAttribute("TargetMode")!=="External");
  const target=relation?.getAttribute("Target")||"";
  const path=target.startsWith("/")?target.slice(1):"xl/"+target;
  if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))throw new InputError("A primeira aba não é uma planilha compatível.");
  const sheet=get(path),shared=get("xl/sharedStrings.xml");
  if(!sheet)throw new InputError("Não encontramos a primeira aba.");
  const strings=shared?nodes(shared,"si").map(s=>nodes(s,"t").map(t=>t.textContent||"").join("")):[];
  const result:Cell[][]=[];
  for(const row of nodes(sheet,"row")){
    const cells:Cell[]=[];
    for(const c of nodes(row,"c")){
      const ref=c.getAttribute("r")||"",letter=ref.match(/^[A-Z]+/)?.[0]||"";
      let index=0;for(const ch of letter)index=index*26+ch.charCodeAt(0)-64;index=index?index-1:cells.length;
      if(index>=100)continue;
      const type=c.getAttribute("t"),v=nodes(c,"v")[0]?.textContent||"";
      // Nunca avaliamos fórmulas, macros, links nem conteúdo executável.
      if(nodes(c,"f").length){cells[index]="";continue;}
      cells[index]=type==="s"?strings[+v]||"":type==="inlineStr"?nodes(c,"t").map(t=>t.textContent||"").join(""):type==="str"?v:v!==""&&Number.isFinite(+v)?+v:v;
    }
    if(cells.some(x=>String(x??"").trim()))result.push(cells);
    if(result.length>1001)throw new InputError("Divida a planilha em arquivos menores.");
  }
  return result;
}
function readDate(cell:Cell|undefined):string {
  if(typeof cell==="number"||/^\d{5}$/.test(String(cell??""))){
    const n=Number(cell);if(!Number.isInteger(n)||n<1||n>109574||n===60)return "";
    return new Date((n-(n<60?25568:25569))*86400000).toISOString().slice(0,10);
  }
  const raw=String(cell??"").trim();
  const m=raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  return m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):raw;
}
function readMoney(cell:Cell|undefined){
  if(typeof cell==="number")return Number.isFinite(cell)?Math.round(cell*100):0;
  const raw=String(cell??"").trim().replace(/^R\$\s*/,"").replace(/\s/g,"");
  if(/^\d+\.\d{1,2}$/.test(raw))return Math.round(Number(raw)*100);
  return parseMoney(raw);
}
export type PreviewRow={line:number;row?:ImportedRow;issue?:string;duplicate?:boolean;warning?:string};
export function previewImport(rows:Cell[][],ledger:Ledger,defaultKind:"expense"|"income"):PreviewRow[]{
  if(rows.length<2)throw new InputError("Inclua um cabeçalho e ao menos um lançamento.");
  const heads=rows[0].map(header),col=(...names:string[])=>heads.findIndex(h=>names.includes(h));
  const date=col("data","vencimento","datadevencimento","datadepagamento"),name=col("objeto","nome","descricao","lancamento","conta"),value=col("valorintegralrs","valorintegralr","valorintegral","valortotal","valorrs","valorr","valor","total"),category=col("categoria"),split=col("divisao","pessoas"),state=col("situacao","status","pago","recebido"),type=col("tipo","natureza");
  if([date,name,value].some(x=>x<0))throw new InputError("Use as colunas Data, Objeto (ou Descrição) e Valor. Categoria, Tipo e Situação são opcionais.");
  const keys=knownImportKeys(ledger),categories=allCategories(ledger);
  return rows.slice(1).map((cells,index)=>{
    const line=index+2,rawType=header(cells[type]),kind=type<0||!rawType?defaultKind:["receita","entrada","income"].includes(rawType)?"income":["despesa","saida","expense"].includes(rawType)?"expense":null;
    const d=readDate(cells[date]),n=String(cells[name]??"").trim(),cents=readMoney(cells[value]);
    if(!kind||!isDate(d)||!n||!cents)return {line,issue:"Confira tipo, data, descrição e valor positivo."};
    const st=header(cells[state]),done=["pago","paga","recebido","recebida","sim","true","1","concluido"].includes(st);
    const rawCategory=String(cells[category]??"").trim(),cat=categories.find(c=>header(c)===header(rawCategory))||"Outros";
    const parts=split>=0&&String(cells[split]??"").trim()?Number(cells[split]):1;
    const candidate=kind==="income"?{kind,income:{name:n,date:d,cents,received:done}}:{kind,entry:{name:n,date:d,cents,category:cat,split:parts,paid:done}};
    const validated=importRowSchema.safeParse(candidate);
    if(!validated.success)return {line,issue:"Dados inválidos ou descrição com informações não permitidas."};
    const key=importKey(validated.data),duplicate=keys.has(key);keys.add(key);
    return {line,row:validated.data,duplicate,...(kind==="expense"&&rawCategory&&cat==="Outros"&&header(rawCategory)!=="outros"?{warning:"Categoria não encontrada; será usada Outros."}:{})};
  });
}
