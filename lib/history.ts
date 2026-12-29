import { isDate } from "./ledger.ts";
import { saoPauloDay } from "./reminders.ts";

export type HistoryRange = { start: string; end: string };
export function historyRangeError(range: HistoryRange, today: string) {
  if (!isDate(range.start) || !isDate(range.end)) return "Selecione a data inicial e a data final.";
  if (range.start > range.end) return "A data inicial não pode ser posterior à data final.";
  if (range.end > today) return "A data final não pode ser posterior a hoje.";
  return "";
}
export function filterHistory<T extends { at: number }>(events: readonly T[], range: HistoryRange) {
  if (!isDate(range.start) || !isDate(range.end) || range.start > range.end) return [];
  return events.filter(event => {
    if (!Number.isFinite(event.at)) return false;
    const day = saoPauloDay(new Date(event.at));
    return day >= range.start && day <= range.end;
  });
}
