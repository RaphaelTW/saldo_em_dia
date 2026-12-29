import { InputError, parseBackup } from "./ledger.ts";

type LocalFile = Pick<File,"name"|"size"|"arrayBuffer">;
async function bytes(file:LocalFile, extensions:RegExp, max:number, message:string) {
  if(!extensions.test(file.name))throw new InputError(message);
  if(!Number.isSafeInteger(file.size)||file.size<=0)throw new InputError("O arquivo está vazio.");
  if(file.size>max)throw new InputError("Este arquivo é grande demais. Escolha um arquivo menor.");
  const data=new Uint8Array(await file.arrayBuffer());
  if(data.length!==file.size||data.length>max)throw new InputError("Não foi possível ler o arquivo completo.");
  return data;
}
function utf8(data:Uint8Array,message:string) {
  try{return new TextDecoder("utf-8",{fatal:true}).decode(data);}
  catch{throw new InputError(message);}
}
export async function readSpreadsheet(file:LocalFile){
  const data=await bytes(file,/\.(csv|xlsx)$/i,2_000_000,"Escolha um arquivo CSV ou Excel .xlsx.");
  try{
    const {csvRows,xlsxRows}=await import("./import.ts");
    return /\.xlsx$/i.test(file.name)?xlsxRows(data):csvRows(utf8(data,"Escolha um CSV de texto válido, em UTF-8."));
  }catch(e){
    if(e instanceof InputError)throw e;
    throw new InputError("Não conseguimos ler a planilha. Confira o formato e tente novamente.");
  }
}
export async function readBackup(file:LocalFile){
  const message="Escolha um arquivo JSON de backup do Saldo em Dia.";
  const data=await bytes(file,/\.json$/i,1_400_000,message);
  let raw:unknown;
  try{raw=JSON.parse(utf8(data,message));}catch{throw new InputError(message);}
  return parseBackup(raw);
}
