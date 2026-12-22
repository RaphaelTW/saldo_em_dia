import { zipSync, strToU8 } from "fflate";
import { dateBR, share, type Entry } from "./ledger";
const titles = [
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
  return e.monthly === "fixed"
    ? "Mensal · valor fixo"
    : e.monthly === "variable"
      ? "Mensal · valor variável"
      : "";
}
function row(e: Entry) {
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
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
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
export function xlsx(items: Entry[]) {
  const rows = [titles, ...items.map(row)];
  const cols = [16, 33, 20, 23, 13, 22, 18, 30]
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");
  const sheet = rows
    .map(
      (values, n) =>
        '<row r="' +
        (n + 1) +
        '" ht="' +
        (n ? 21 : 27) +
        '" customHeight="1">' +
        values
          .map((v, i) => {
            const r = String.fromCharCode(65 + i) + (n + 1);
            if (v === "") return `<c r="${r}"/>`;
            if (typeof v === "number") return `<c r="${r}" s="${i === 4 ? 0 : 2}"><v>${v}</v></c>`;
            if (i === 0 && n)
              return `<c r="${r}" s="3"><v>${Date.parse(items[n - 1].date + "T00:00:00Z") / 86400000 + 25569}</v></c>`;
            return `<c r="${r}" t="inlineStr" s="${n ? 0 : 1}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
          })
          .join("") +
        "</row>",
    )
    .join("");
  return zipSync(
    {
      "[Content_Types].xml": xml(
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      ),
      "_rels/.rels": rels(`<Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/>`),
      "xl/workbook.xml": xml(
        `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Despesas" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
      "xl/_rels/workbook.xml.rels": rels(
        `<Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/>`,
      ),
      "xl/styles.xml": xml(
        `<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7045DA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf xfId="0" numFmtId="0" fontId="1" fillId="2" borderId="0" applyFill="1" applyFont="1"/><xf xfId="0" numFmtId="164" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/><xf xfId="0" numFmtId="165" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      ),
      "xl/worksheets/sheet1.xml": xml(
        `<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${sheet}</sheetData><autoFilter ref="A1:H${rows.length}"/></worksheet>`,
      ),
    },
    { level: 5 },
  );
}
export function csv(items: Entry[]) {
  return "\ufeff" + [titles, ...items.map(row)].map((r) => r.map(csvCell).join(";")).join("\r\n");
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
export function download(items: Entry[], kind: string, suffix: string, months: string[]) {
  const data =
    kind === "xlsx" ? new Uint8Array(xlsx(items)) : kind === "csv" ? csv(items) : jsonData(items, months);
  const blob = new Blob([data], {
    type:
      kind === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : kind === "csv"
          ? "text/csv;charset=utf-8"
          : "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "saldo-em-dia-" + suffix + "." + kind;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
