import test from "node:test";
import assert from "node:assert/strict";
import {csvRows,previewImport} from "../lib/import.ts";
import {empty,applyOp,financialEvent,backupArchive,parseBackup} from "../lib/ledger.ts";
import {csv} from "../lib/export.ts";
test("Importação CSV trata valores, aspas, datas, categorias, duplicidades e linhas inválidas",()=>{
 const l=empty(),rows=csvRows('\uFEFFData;Objeto;Valor;Categoria;Tipo;Situação\r\n01/01/2027;"Conta, ""teste""";15,90;Internet residencial;Despesa;Pago\r\n02/01/2027;Salário;1000,00;;Receita;Recebido\r\n01/01/2027;"Conta, ""teste""";15,90;Internet residencial;Despesa;Pago\r\n32/01/2027;Inválido;12,00;Outros;Despesa;Pendente');
 const p=previewImport(rows,l,"expense");
 assert.equal(p[0].row.entry.cents,1590);assert.equal(p[0].row.entry.paid,true);assert.equal(p[1].row.income.received,true);assert.equal(p[2].duplicate,true);assert.ok(p[3].issue);
 const next=applyOp(l,{op:"importRows",rows:p.filter(x=>x.row).map(x=>x.row)});
 assert.equal(next.entries.length,1);assert.equal(next.incomes.length,1);
 assert.equal(financialEvent(l,next,"importRows",1,0).added,2);
 assert.throws(()=>applyOp(next,{op:"importRows",rows:[p[0].row]}));
 assert.equal(previewImport(rows,next,"expense")[0].duplicate,true);
 assert.deepEqual(parseBackup(backupArchive(next)).ledger,JSON.parse(JSON.stringify(next)));
});
test("CSV gerado pelo sistema pode ser reimportado sem duplicar divisão, datas ou valores",()=>{
 const l=applyOp(empty(),{op:"save",entry:{date:"2027-02-01",name:"Conta fictícia",cents:25001,split:2,category:"Moradia",paid:true}});
 const exported=csv(l.entries);
 const p=previewImport(csvRows(typeof exported==="string"?exported:new TextDecoder().decode(exported)),empty(),"expense");
 assert.equal(p[0].row.entry.split,2);assert.equal(p[0].row.entry.cents,25001);assert.equal(p[0].row.entry.paid,true);
});
test("Linhas com categoria desconhecida, identificadores pessoais ou fórmulas em valores são sinalizadas",()=>{
 const p=previewImport(csvRows("Data,Descrição,Valor,Categoria\n2027-01-01,Teste,10.25,Nova\n2027-01-01,1234567890123456,50,Outros\n2027-01-01,Teste,=1+1,Outros"),empty(),"expense");
 assert.equal(p[0].row.entry.category,"Outros");assert.ok(p[0].warning);assert.ok(p[1].issue);assert.ok(p[2].issue);
});

import { readSpreadsheet, readBackup } from "../lib/upload.ts";
import { zipSync, strToU8 } from "fflate";
import { xlsx } from "../lib/export.ts";
const file=(name,content)=>new File([content],name);
test("Importação valida extensão e conteúdo, e não confia no MIME fornecido",async()=>{
 const text="Data;Objeto;Valor\n01/01/2027;Conta fictícia;20,00";
 assert.equal((await readSpreadsheet(file("contas.csv",text))).length,2);
 await assert.rejects(readSpreadsheet(file("contas.exe",text)),/CSV ou Excel/);
 await assert.rejects(readSpreadsheet(file("contas.csv",new Uint8Array([0x4d,0x5a,0,1]))),/CSV de texto/);
 await assert.rejects(readSpreadsheet(file("contas.csv",new Uint8Array([0xff,0xfe,0x01]))),/UTF-8/);
 await assert.rejects(readSpreadsheet(file("contas.xlsx",text)),/Excel/);
 await assert.rejects(readSpreadsheet(file("contas.xlsm",xlsx([]))),/CSV ou Excel/);
 await assert.rejects(readSpreadsheet(file("contas.xlsx",zipSync({"xl/vbaProject.bin":strToU8("fictício")}))),/sem macros/);
 await assert.rejects(readSpreadsheet(file("contas.xlsx",zipSync({"xl/worksheets/sheet1.xml":new Uint8Array(8_000_001)}))),/grande/);
 await assert.rejects(readSpreadsheet(file("contas.csv",new Uint8Array(2_000_001))),/grande/);
});
test("Backup exige JSON com estrutura válida e recusa arquivos renomeados e campos inesperados",async()=>{
 const valid=backupArchive(empty());
 assert.equal((await readBackup(file("backup.json",JSON.stringify(valid)))).format,"saldo-em-dia-backup");
 await assert.rejects(readBackup(file("backup.txt",JSON.stringify(valid))),/arquivo JSON/);
 await assert.rejects(readBackup(file("backup.json","<html>")),/arquivo JSON/);
 await assert.rejects(readBackup(file("backup.json",JSON.stringify({...valid,unexpected:"teste"}))),/backup válido/);
 await assert.rejects(readBackup(file("backup.json",new Uint8Array(1_400_001))),/grande/);
});
test("Dados da planilha são estritamente validados antes de serem aplicados",()=>{
 const result=previewImport(csvRows("Data;Objeto;Valor\n01/01/2027;Conta <script>;12,00"),empty(),"expense");
 assert.equal(result[0].row.entry.name,"Conta <script>");
 assert.throws(()=>applyOp(empty(),{op:"importRows",rows:[{...result[0].row,unexpected:true}]}));
 assert.throws(()=>applyOp(empty(),{op:"importRows",rows:[{kind:"expense",entry:{...result[0].row.entry,cents:"12"}}]}));
 assert.throws(()=>applyOp(empty(),{op:"importRows",rows:[{kind:"expense",entry:{...result[0].row.entry,category:"categoria inexistente"}}]}));
});
