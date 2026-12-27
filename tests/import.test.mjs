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
