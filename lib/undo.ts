import { applyOp, type Ledger, type Op } from "./ledger";

export const undoSeconds = 15;
export type DeleteOp = Extract<Op, { op: "delete" }>;
export type PendingDeletion = {
  op: DeleteOp;
  projected: Ledger;
  expires: number;
  revision?: number;
  epoch: number;
  demo: boolean;
  success: string;
};

// A prévia é apenas em memória; o livro original permanece intacto.
export function prepareDeletion(ledger: Ledger, op: DeleteOp, scope: Omit<PendingDeletion, "op" | "projected" | "expires">, now = Date.now()): PendingDeletion {
  return { ...scope, op, projected: applyOp(ledger, op), expires: now + undoSeconds * 1000 };
}
export function remainingSeconds(expires: number, now = Date.now()) {
  return Math.max(0, Math.ceil((expires - now) / 1000));
}
