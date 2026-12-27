import { zipSync, strToU8 } from "fflate";
import { dateBR, share, type Entry } from "./ledger";
export const titles = [
  "Data",
  "Objeto",
  "Categoria",
  "Valor integral (R$)",
  "Divisão",
  "Minha parte (R$)",
  "Situação",
  "Recorrência",
];
function frequency(e: Entry) {
  if(e.installment)return "Parcela "+e.installment.index+"/"+e.installment.total;
  return e.monthly === "fixed"
    ? "Mensal · valor fixo"
    : e.monthly === "variable"
      ? "Mensal · valor variável"
      : "";
}
export function exportRow(e: Entry) {
  const part = share(e);
  return [
    dateBR(e.date),
    e.name,
    e.category,
    e.cents === null ? "" : e.cents / 100,
    e.split,
    part === null ? "" : part / 100,
    e.cents === null ? "A preencher" : e.paid ? "Pago" : "Pendente",
    frequency(e),
  ];
}
function esc(s: string) {
  return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function csvCell(v: string | number, i: number) {
  let s = typeof v === "number" ? v.toFixed(i === 4 ? 0 : 2).replace(".", ",") : v;
  if (/^[\s\p{Cf}]*[=+\-@\t\r]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
const doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
function xml(s: string) {
  return strToU8(doc + s);
}
function rels(s: string) {
  return xml(
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      s +
      "</Relationships>",
  );
}
const purple = "FF7045DA", white = "FFFFFFFF", gray = "FFF1F1F1", black = "FF000000";
const solid = (rgb: string) =>
  `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
function dateSerial(date: string) {
  const serial = Date.parse(date + "T00:00:00Z") / 86400000 + 25569;
  return serial < 61 ? serial - 1 : serial;
}
export function xlsx(items: Entry[]) {
  const rows = [titles, ...items.map(exportRow)];
  const widths = titles.map((title, i) => {
    const length = rows.reduce((max, r) => Math.max(max, String(r[i]).length), title.length);
    return Math.min(i === 1 ? 52 : 34, Math.max(i === 1 ? 24 : 12, length + 5, i === 3 || i === 5 ? 21 : 0));
  });
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  // Uma faixa real do Excel, com estilos de tabela e formatação condicional que
  // mantém as listras ao reordenar as despesas. Os estilos de célula servem também
  // aos leitores que não aplicam estilos de tabela personalizados.
  const range = `A1:H${rows.length}`;
  const dataRange = `A2:H${rows.length}`;
  const sheet = rows.map((values, n) => {
    const stripe = n % 2 === 1 ? 5 : 2;
    const lines = n ? Math.max(1, ...values.map((v, i) => Math.ceil(String(v).length / Math.max(1, widths[i] - 4)))) : 1;
    return `<row r="${n + 1}" ht="${n ? Math.min(90, 9 + 15 * lines) : 29}" customHeight="1">` +
      values.map((v, i) => {
        const r = String.fromCharCode(65 + i) + (n + 1);
        const style = n ? stripe + (i === 0 ? 2 : i === 3 || i === 5 ? 1 : 0) : 1;
        if (v === "") return `<c r="${r}" s="${style}"/>`;
        if (typeof v === "number") return `<c r="${r}" s="${style}"><v>${v}</v></c>`;
        if (i === 0 && n) return `<c r="${r}" s="${style}"><v>${dateSerial(items[n - 1].date)}</v></c>`;
        return `<c r="${r}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
      }).join("") + "</row>";
  }).join("");
  const tableContentType = items.length ? '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>' : "";
  const bodyFont = `<font><color rgb="${black}"/><sz val="11"/><name val="Calibri"/></font>`;
  const headerFont = `<font><b/><color rgb="${white}"/><sz val="11"/><name val="Calibri"/></font>`;
  const xfs = [
    '<xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/>',
    '<xf xfId="0" numFmtId="0" fontId="1" fillId="2" borderId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>',
    ...[3, 4].flatMap((fill) => [0, 164, 165].map((fmt) =>
      `<xf xfId="0" numFmtId="${fmt}" fontId="0" fillId="${fill}" borderId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`)),
  ];
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": xml(
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tableContentType}</Types>`,
    ),
    "_rels/.rels": rels(`<Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/>`),
    "xl/workbook.xml": xml(`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Despesas" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": rels(`<Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/>`),
    "xl/styles.xml": xml(
      `<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2">${bodyFont}${headerFont}</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${solid(purple)}${solid(white)}${solid(gray)}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="3"><dxf>${headerFont}${solid(purple)}</dxf><dxf>${bodyFont}${solid(gray)}</dxf><dxf>${bodyFont}${solid(white)}</dxf></dxfs><tableStyles count="1" defaultTableStyle="SaldoEmDia" defaultPivotStyle="PivotStyleLight16"><tableStyle name="SaldoEmDia" pivot="0" table="1" count="3"><tableStyleElement type="headerRow" dxfId="0"/><tableStyleElement type="firstRowStripe" size="1" dxfId="1"/><tableStyleElement type="secondRowStripe" size="1" dxfId="2"/></tableStyle></tableStyles></styleSheet>`,
    ),
    "xl/worksheets/sheet1.xml": xml(
      `<worksheet xmlns="${ns}" xmlns:r="${rel}"><dimension ref="${range}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${sheet}</sheetData>${items.length ? `<conditionalFormatting sqref="${dataRange}"><cfRule type="expression" dxfId="1" priority="1"><formula>MOD(ROW(),2)=0</formula></cfRule><cfRule type="expression" dxfId="2" priority="2"><formula>MOD(ROW(),2)=1</formula></cfRule></conditionalFormatting><tableParts count="1"><tablePart r:id="rId1"/></tableParts>` : ""}</worksheet>`,
    ),
  };
  if (items.length) {
    files["xl/worksheets/_rels/sheet1.xml.rels"] = rels(`<Relationship Id="rId1" Type="${rel}/table" Target="../tables/table1.xml"/>`);
    files["xl/tables/table1.xml"] = xml(`<table xmlns="${ns}" id="1" name="Despesas" displayName="Despesas" ref="${range}" totalsRowShown="0"><autoFilter ref="${range}"/><tableColumns count="${titles.length}">${titles.map((title, i) => `<tableColumn id="${i + 1}" name="${esc(title)}"/>`).join("")}</tableColumns><tableStyleInfo name="SaldoEmDia" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`);
  }
  return zipSync(files, { level: 5 });
}
export function csv(items: Entry[]) {
  return "\ufeff" + [titles, ...items.map(exportRow)].map((r) => r.map(csvCell).join(";")).join("\r\n");
}
export function jsonData(items: Entry[], months: string[]) {
  return JSON.stringify(
    {
      meses: months,
      moeda: "BRL",
      despesas: items.map((e) => ({
        data: e.date,
        objeto: e.name,
        categoria: e.category,
        valorIntegral: e.cents === null ? null : e.cents / 100,
        divisao: e.split,
        minhaParte: e.cents === null ? null : share(e)! / 100,
        recorrencia: frequency(e) || null,
        pago: e.paid,
      })),
    },
    null,
    2,
  );
}
export async function download(items: Entry[], kind: string, suffix: string, months: string[]) {
  const data =
    kind === "xlsx" ? new Uint8Array(xlsx(items)) : kind === "csv" ? csv(items) : kind === "pdf" ? new Uint8Array(await (await import("./pdf-export")).editablePDF(items)) : jsonData(items, months);
  const blob = new Blob([data], {
    type:
      kind === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : kind === "csv"
          ? "text/csv;charset=utf-8"
          : kind === "pdf" ? "application/pdf" : "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "saldo-em-dia-" + suffix + "." + kind;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
