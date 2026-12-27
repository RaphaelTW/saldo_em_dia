export type SessionInfo = { id: string; device: string; started?: number; ends: number; current: boolean };
export type AccessEvent = { at: number; event: "login" | "logout" | "revoked" | "blocked" | "password" | "mfa"; device: string };
export type FinancialEvent = { at: number; action: "save" | "pay" | "delete" | "duplicate" | "copy" | "addMonth" | "restore" | "saveIncome" | "deleteIncome" | "saveCategory" | "deleteCategory" | "setBudget" | "saveGoal" | "deleteGoal" | "installments" | "saveWallet" | "deleteWallet" | "saveCard" | "deleteCard" | "saveTransfer" | "deleteTransfer" | "payInvoice" | "importRows" | "restoreTrash" | "purgeTrash"; revision: number; added: number; removed: number; changed: number };
export function deviceLabel(agent: string) {
  const platform = /Android/i.test(agent) ? "Android" : /iPhone|iPad|iPod/i.test(agent) ? "iPhone / iPad" : /Windows/i.test(agent) ? "Windows" : /Macintosh|Mac OS/i.test(agent) ? "Mac" : /Linux/i.test(agent) ? "Linux" : "Outro aparelho";
  const browser = /Edg\//i.test(agent) ? "Edge" : /Firefox|FxiOS/i.test(agent) ? "Firefox" : /Chrome|CriOS/i.test(agent) ? "Chrome" : /Safari/i.test(agent) ? "Safari" : "Navegador";
  return platform + " · " + browser;
}
export const MAX_ACCESS_EVENTS = 45;
export const MAX_FINANCIAL_EVENTS = 50;
