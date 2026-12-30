import { breakdown, increment, isMonth, monthlyBalance, projection, sum, type Ledger } from "./ledger.ts";
export function budgetAlerts(ledger:Ledger,month:string){
  return (ledger.budgets||[]).filter(b=>b.month===month).map(b=>{
    const entries=ledger.entries.filter(e=>e.category===b.category&&e.date.startsWith(month));
    const spent=sum(entries),ratio=spent/b.cents;
    return {...b,spent,ratio,missing:entries.filter(e=>e.cents===null).length,level:ratio>=1?"limit" as const:ratio>=0.8?"near" as const:"ok" as const};
  }).filter(b=>b.level!=="ok").sort((a,b)=>b.ratio-a.ratio);
}
export function newBudgetAlerts(before:Ledger,after:Ledger,month:string){
  const prev=new Map(budgetAlerts(before,month).map(a=>[a.category,a.level]));
  return budgetAlerts(after,month).filter(b=>b.level==="limit"&&prev.get(b.category)!=="limit");
}
export function comparePeriod(ledger:Ledger,period:string){
  const isYear=/^\d{4}$/.test(period);
  const entries=ledger.entries.filter(e=>e.date.startsWith(period));
  const incomes=(ledger.incomes||[]).filter(e=>e.date.startsWith(period));
  const populated=new Set([...entries,...incomes].map(e=>e.date.slice(0,7)));
  return {period,cost:sum(entries),revenue:incomes.reduce((n,e)=>n+e.cents,0),paid:sum(entries.filter(e=>e.paid)),received:incomes.filter(e=>e.received).reduce((n,e)=>n+e.cents,0),missing:entries.filter(e=>e.cents===null).length,records:entries.length+incomes.length,months:populated.size,isYear};
}
export function highestSpending(ledger:Ledger,year:string){
  const months=Array.from(new Set(ledger.entries.filter(e=>e.date.startsWith(year)).map(e=>e.date.slice(0,7))));
  return months.map(m=>comparePeriod(ledger,m)).sort((a,b)=>b.cost-a.cost||a.period.localeCompare(b.period)).filter(m=>m.cost>0);
}
export function monthlyInsights(ledger:Ledger,month:string){
  const b=monthlyBalance(ledger,month),entries=ledger.entries.filter(e=>e.date.startsWith(month)),incomes=(ledger.incomes||[]).filter(e=>e.date.startsWith(month));
  const previous=comparePeriod(ledger,increment(month,-1)),current=comparePeriod(ledger,month);
  const category=breakdown(entries),alerts=budgetAlerts(ledger,month);
  const subscription=category.filter(x=>x.category.toLowerCase().includes("assinatura")).reduce((n,x)=>n+x.total,0);
  const pending=entries.filter(e=>!e.paid).length;
  const incomeCoverage=b.revenue>0?b.cost/b.revenue:null;
  const paidRate=entries.length?entries.filter(e=>e.paid).length/entries.length:null;
  const level:"empty"|"partial"|"attention"|"balanced"=!entries.length&&!incomes.length&&!b.loanNet?"empty":b.missing>0?"partial":b.balance<0||alerts.some(a=>a.level==="limit")?"attention":"balanced";
  return {b,previous,current,category,alerts,subscription,pending,incomeCoverage,paidRate,level,receivedCount:incomes.filter(e=>e.received).length,incomeCount:incomes.length};
}
export function simulatePurchase(ledger:Ledger,start:string,total:number,installments:number){
  if(!isMonth(start)||!Number.isInteger(total)||total<=0||total>999999999999||!Number.isInteger(installments)||installments<1||installments>36||total<installments)return [];
  const periods=[{month:start,...monthlyBalance(ledger,start)},...projection(ledger,start,installments-1)];
  if(periods.length!==installments)return [];
  const each=Math.floor(total/installments),remainder=total%installments;
  return periods.map((b,i)=>{const parcel=each+(i<remainder?1:0);return {...b,parcel,after:b.balance-parcel};});
}
