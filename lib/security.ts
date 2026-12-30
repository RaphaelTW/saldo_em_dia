export type SessionInfo = { id: string; device: string; started?: number; ends: number; current: boolean };
export type AccessEvent = { at: number; event: "login" | "logout" | "revoked" | "blocked" | "password" | "mfa" | "mfaDisabled" | "socialUnlinked"; device: string };
export type FinancialEvent = { at: number; action: "save" | "pay" | "delete" | "duplicate" | "copy" | "addMonth" | "restore" | "saveIncome" | "deleteIncome" | "saveLoan" | "deleteLoan" | "loanPayment" | "removeLoanPayment" | "saveTag" | "deleteTag" | "saveCategory" | "deleteCategory" | "setBudget" | "saveGoal" | "deleteGoal" | "installments" | "saveWallet" | "deleteWallet" | "saveCard" | "deleteCard" | "saveTransfer" | "deleteTransfer" | "payInvoice" | "importRows" | "restoreTrash" | "purgeTrash"; revision: number; added: number; removed: number; changed: number };
export function deviceLabel(agent: string) {
  const platform = /Android/i.test(agent) ? "Android" : /iPhone|iPad|iPod/i.test(agent) ? "iPhone / iPad" : /Windows/i.test(agent) ? "Windows" : /Macintosh|Mac OS/i.test(agent) ? "Mac" : /Linux/i.test(agent) ? "Linux" : "Outro aparelho";
  const browser = /Edg\//i.test(agent) ? "Edge" : /Firefox|FxiOS/i.test(agent) ? "Firefox" : /Chrome|CriOS/i.test(agent) ? "Chrome" : /Safari/i.test(agent) ? "Safari" : "Navegador";
  return platform + " · " + browser;
}
export const MAX_ACCESS_EVENTS = 45;
export const MAX_FINANCIAL_EVENTS = 50;

export const ACCESS_PAGE_SIZE = 10;
export function accessHistoryPage<T extends { at: number }>(events: T[], requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(events.length / ACCESS_PAGE_SIZE));
  const page = Math.max(1, Math.min(pageCount, Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1));
  const offset = (page - 1) * ACCESS_PAGE_SIZE;
  return {
    page, pageCount, items: events.slice(offset, offset + ACCESS_PAGE_SIZE),
    first: events.length ? offset + 1 : 0,
    last: Math.min(offset + ACCESS_PAGE_SIZE, events.length),
    total: events.length,
  };
}
