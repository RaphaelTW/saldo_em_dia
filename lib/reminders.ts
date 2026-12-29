import type { Ledger } from "./ledger.ts";
export function saoPauloDay(now=new Date()){return now.toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"});}
export function reminderCode(ledger:Ledger,today:string){
 const next=new Date(today+"T12:00:00Z");next.setUTCDate(next.getUTCDate()+1);const tomorrow=next.toISOString().slice(0,10);
 let flags=0;
 for(const e of ledger.entries){
  if(e.paid)continue;
  if(e.date===today)flags|=1;
  else if(e.date<today)flags|=2;
  else if(e.date===tomorrow)flags|=4;
 }
 return flags?"saldo-due-v2:"+flags:"";
}
