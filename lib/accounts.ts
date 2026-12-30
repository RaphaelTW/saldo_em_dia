import { dueDate, increment, isDate, loanMovements, monthlyBalance, share, type CreditCardAccount, type Ledger, type WalletAccount } from "./ledger.ts";
export function accumulated(ledger:Ledger,month:string) {
  const before=ledger.months.filter(m=>m<month).map(m=>monthlyBalance(ledger,m));
  const previous=before.reduce((n,b)=>n+b.cash,0), current=monthlyBalance(ledger,month);
  return {previous,realized:previous+current.cash,forecast:previous+current.balance};
}
export function walletBalance(ledger:Ledger,wallet:WalletAccount,month:string) {
  if(month<wallet.start)return {balance:0,received:0,paid:0,transfers:0};
  const inRange=(d:string)=>d.slice(0,7)>=wallet.start&&d.slice(0,7)<=month;
  const received=(ledger.incomes||[]).filter(e=>e.walletId===wallet.id&&e.received&&inRange(e.date)).reduce((n,e)=>n+e.cents,0);
  const paid=ledger.entries.filter(e=>e.walletId===wallet.id&&e.paid&&inRange(e.date)).reduce((n,e)=>n+(share(e)||0),0);
  const transfers=(ledger.transfers||[]).filter(t=>inRange(t.date)).reduce((n,t)=>n+(t.to===wallet.id?t.cents:0)-(t.from===wallet.id?t.cents:0),0);
  const loanNet=loanMovements(ledger).filter(m=>m.walletId===wallet.id&&inRange(m.date)).reduce((n,m)=>n+m.cents,0);
  return {balance:wallet.opening+received-paid+transfers+loanNet,received,paid,transfers};
}
export function cardInvoice(ledger:Ledger,card:CreditCardAccount,month:string) {
  const items=ledger.entries.filter(e=>e.cardId===card.id&&e.date.startsWith(month));
  const total=items.reduce((n,e)=>n+(share(e)||0),0);
  const paid=items.filter(e=>e.paid).reduce((n,e)=>n+(share(e)||0),0);
  const outstanding=ledger.entries.filter(e=>e.cardId===card.id&&!e.paid).reduce((n,e)=>n+(share(e)||0),0);
  const closingMonth=card.due<=card.closing?increment(month,-1):month;
  return {items,total,paid,pending:total-paid,outstanding,available:card.limit-outstanding,missing:items.filter(e=>e.cents===null).length,closing:dueDate(closingMonth,card.closing),due:dueDate(month,card.due)};
}
export function invoiceDate(purchase:string,card:CreditCardAccount) {
  if(!isDate(purchase))return "";
  let month=purchase.slice(0,7);
  if(purchase>dueDate(month,card.closing))month=increment(month,1);
  if(card.due<=card.closing)month=increment(month,1);
  return dueDate(month,card.due);
}
