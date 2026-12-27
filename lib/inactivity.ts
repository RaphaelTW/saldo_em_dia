export const idleMs=15*60*1000;
export const activityInterval=60*1000;
export function idleDeadline(session:{lastActive?:number;started?:number;ends:number}){
 return Math.min(session.ends,(session.lastActive??session.started??(session.ends-8*60*60*1000))+idleMs);
}
