import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { editablePDF } from "../lib/pdf-export.ts";
import { example } from "../lib/demo.ts";

test("O PDF preserva campos editáveis, datas, valores e despesas sem valor", async () => {
  const items = example().entries.slice(0, 2);
  items.push({ ...items[0], id: "variavel", cents: null, paid: false, monthly: "variable", name: "Conta variável 📅" });
  const bytes = await editablePDF(items);
  assert.equal(Buffer.from(bytes.subarray(0, 4)).toString(), "%PDF");
  const pdf = await PDFDocument.load(bytes);
  const form = pdf.getForm();
  assert.equal(form.getFields().length, 24);
  assert.equal(form.getTextField("despesa_1_objeto").getText(), "Aluguel");
  assert.equal(form.getTextField("despesa_1_data").getText(), "03/12/2026");
  assert.equal(form.getTextField("despesa_1_valor").getText(), "2.800,00");
  assert.equal(form.getTextField("despesa_1_parte").getText(), "1.400,00");
  assert.equal(form.getTextField("despesa_3_valor").getText() ?? "", "");
  assert.equal(form.getTextField("despesa_3_situacao").getText(), "A preencher");
  assert.equal(form.getTextField("despesa_3_objeto").getText(), "Conta variável ?");
  form.getTextField("despesa_1_objeto").setText("Aluguel corrigido");
  const updated = await PDFDocument.load(await pdf.save());
  assert.equal(updated.getForm().getTextField("despesa_1_objeto").getText(), "Aluguel corrigido");
});
test("O PDF pagina tabelas longas sem descartar campos", async () => {
  const items = Array.from({length: 40}, (_, i) => ({ ...example().entries[i % 10], name: "Despesa " + i }));
  const pdf = await PDFDocument.load(await editablePDF(items));
  assert.ok(pdf.getPageCount() > 1);
  assert.equal(pdf.getForm().getFields().length, 320);
  assert.equal(pdf.getForm().getTextField("despesa_40_objeto").getText(), "Despesa 39");
});
