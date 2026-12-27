import { monthlyBalance, type Ledger } from "./ledger.ts";
export function reserveEstimate(ledger:Ledger, month:string, months:number) {
  const {cost,missing}=monthlyBalance(ledger,month);
  const valid=Number.isInteger(months)&&months>=1&&months<=24;
  const target=valid&&cost>0&&cost*months<=999999999999?cost*months:null;
  return {monthly:cost,missing,target};
}
