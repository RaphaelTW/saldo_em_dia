import { PDFDocument, StandardFonts, TextAlignment, rgb, type PDFPage } from "pdf-lib";
import { exportRow } from "./export";
import type { Entry } from "./ledger";

const purple = rgb(112 / 255, 69 / 255, 218 / 255);
const gray = rgb(241 / 255, 241 / 255, 241 / 255);
const white = rgb(1, 1, 1);
const black = rgb(0, 0, 0);
const [width, height] = [841.89, 595.28]; // A4 paisagem
const margin = 30;
const columns = [
  { key: "data", title: "Data", width: 67 },
  { key: "objeto", title: "Objeto", width: 174 },
  { key: "categoria", title: "Categoria", width: 114 },
  { key: "valor", title: "Valor integral\n(R$)", width: 91 },
  { key: "divisao", title: "Divisão", width: 42 },
  { key: "parte", title: "Minha parte\n(R$)", width: 88 },
  { key: "situacao", title: "Situação", width: 75 },
  { key: "recorrencia", title: "Recorrência", width: 130 },
];
const tableWidth = columns.reduce((sum, c) => sum + c.width, 0);
const fontSize = 9.5;
const money = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function editablePDF(items: Entry[]) {
  const doc = await PDFDocument.create();
  doc.setTitle("Saldo em Dia - Relatório de despesas");
  doc.setAuthor("Saldo em Dia");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(regular.getCharacterSet());
  const printable = (value: string) =>
    Array.from(value.normalize("NFC").replace(/\s+/g, " ").trim())
      .map((c) => supported.has(c.codePointAt(0)!) ? c : "?").join("");
  // O cálculo reserva espaço para o texto inicial; os campos continuam editáveis.
  const lines = (text: string, available: number) => {
    let count = 1, line = "";
    for (const c of text) {
      if (regular.widthOfTextAtSize(line + c, fontSize) > available && line) {
        count++;
        line = c;
      } else line += c;
    }
    return count;
  };
  const form = doc.getForm();
  const pages: PDFPage[] = [];
  function newPage() {
    const page = doc.addPage([width, height]);
    pages.push(page);
    page.drawText("Saldo em Dia | Despesas", { x: margin, y: height - 38, font: bold, size: 20, color: purple });
    page.drawText(items.length + (items.length === 1 ? " despesa selecionada" : " despesas selecionadas") + " | Valores em reais", {
      x: margin, y: height - 59, font: regular, size: 11, color: black,
    });
    page.drawText("Edite e salve os campos em um leitor de PDF compatível. Alterações não retornam ao sistema nem recalculam valores.", {
      x: margin, y: height - 78, font: regular, size: 9, color: black,
    });
    const bottom = height - 119;
    page.drawRectangle({ x: margin, y: bottom, width: tableWidth, height: 30, color: purple });
    let x = margin;
    for (const col of columns) {
      const title = col.title.split("\n");
      title.forEach((t, i) => page.drawText(t, {
        x: x + 5, y: bottom + (title.length === 1 ? 11 : 17 - i * 11), font: bold, size: 9, color: white,
      }));
      x += col.width;
    }
    return { page, y: bottom };
  }
  let { page, y } = newPage();
  for (const [index, entry] of items.entries()) {
    const values = exportRow(entry).map((v, i) =>
      printable(typeof v === "number" && (i === 3 || i === 5) ? money.format(v) : String(v)));
    const rowHeight = Math.max(29, 10 + 14 * Math.max(...values.map((v, i) => lines(v, columns[i].width - 14))));
    if (y - rowHeight < 48) ({ page, y } = newPage());
    y -= rowHeight;
    const background = index % 2 === 0 ? gray : white;
    page.drawRectangle({ x: margin, y, width: tableWidth, height: rowHeight, color: background });
    let x = margin;
    for (const [i, col] of columns.entries()) {
      const field = form.createTextField("despesa_" + (index + 1) + "_" + col.key);
      if (i === 1 || i === 2 || i === 7) field.enableMultiline();
      if (i === 3 || i === 5) field.setAlignment(TextAlignment.Right);
      if (i === 4) field.setAlignment(TextAlignment.Center);
      field.setText(values[i]);
      field.addToPage(page, {
        x: x + 3, y: y + 3, width: col.width - 6, height: rowHeight - 6,
        textColor: black, backgroundColor: background, borderWidth: 0, font: regular,
      });
      field.setFontSize(fontSize);
      x += col.width;
    }
  }
  if (!items.length) page.drawText("Nenhuma despesa selecionada.", { x: margin + 5, y: y - 22, size: 11, font: regular, color: black });
  pages.forEach((p, index) => p.drawText("Página " + (index + 1) + " de " + pages.length, {
    x: margin, y: 25, size: 9, font: regular, color: black,
  }));
  form.updateFieldAppearances(regular);
  return doc.save();
}
