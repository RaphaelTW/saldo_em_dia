// A URL guarda somente o nome da tela e o mês, nunca dados de lançamentos ou de acesso.
export const screenNames = ["inicio", "despesas", "categorias", "relatorios", "ajustes"] as const;

export function readWorkspace(search: string) {
  const params = new URLSearchParams(search);
  const view = screenNames.findIndex((name) => name === params.get("tela"));
  const month = params.get("mes") || "";
  return {
    view: Math.max(0, view),
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : "",
    demo: params.get("demonstracao") === "1",
  };
}

export function workspaceURL(view: number, month: string, demo: boolean, hash = "") {
  const p = new URLSearchParams({ tela: screenNames[view] || screenNames[0] });
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) p.set("mes", month);
  if (demo) p.set("demonstracao", "1");
  return "/?" + p.toString() + (hash === "#novidades" ? hash : "");
}

export const financeSections=["reports","income","goals","projection","calendar","subscriptions","accounts","insights","loans"] as const;
export type FinanceSection=typeof financeSections[number];
export function financeSection(search:string):FinanceSection {
  const v=new URLSearchParams(search).get("secao");
  return financeSections.find(s=>s===v)||"reports";
}
