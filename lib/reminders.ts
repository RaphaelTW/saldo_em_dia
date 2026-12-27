import type { Ledger } from "./ledger.ts";
export function saoPauloDay(now=new Date()){return now.toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"});}
export function dueSoon(ledger:Ledger,today:string){
 const next=new Date(today+"T12:00:00Z");next.setUTCDate(next.getUTCDate()+1);const tomorrow=next.toISOString().slice(0,10);
 return ledger.entries.some(e=>!e.paid&&e.date>=today&&e.date<=tomorrow);
}
