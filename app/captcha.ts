import { InputError } from "@/lib/ledger";
type Widget={render(el:HTMLElement,opts:Record<string,unknown>):string;remove(id:string):void};
let loader:Promise<Widget>|undefined;
const api=()=> (window as Window & {turnstile?:Widget}).turnstile;
function loadWidget(){
 if(api())return Promise.resolve(api()!);
 if(!loader)loader=new Promise<Widget>((resolve,reject)=>{
  const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;
  script.onload=()=>api()?resolve(api()!):reject(new Error());script.onerror=()=>{script.remove();reject(new Error());};document.head.appendChild(script);
 }).catch(e=>{loader=undefined;throw e;});
 return loader;
}
let active=false;
export async function captchaToken(sitekey:string,action:string):Promise<string>{
 if(active)throw new InputError("Conclua a verificação que já está aberta.");
 active=true;
 return new Promise((resolve,reject)=>{
  const dialog=document.createElement("dialog");dialog.className="captchaDialog";dialog.setAttribute("aria-label","Verificação de segurança");
  const title=document.createElement("h2");title.textContent="Verificação de segurança";
  const text=document.createElement("p");text.textContent="Confirme que você é uma pessoa para continuar.";
  const mount=document.createElement("div");
  const cancel=document.createElement("button");cancel.className="p-button p-button-touch";cancel.textContent="Cancelar";cancel.type="button";
  dialog.append(title,text,mount,cancel);document.body.append(dialog);
  let id:string|undefined,widget:Widget|undefined,finished=false;
  const finish=(token?:string)=>{if(finished)return;finished=true;clearTimeout(timer);if(id&&widget)widget.remove(id);dialog.close();dialog.remove();active=false;if(token)resolve(token);else reject(new InputError("Verificação não concluída. Tente novamente."));};
  const timer=setTimeout(()=>finish(),120000);
  cancel.onclick=()=>finish();dialog.addEventListener("cancel",e=>{e.preventDefault();finish();});
  dialog.showModal();
  void loadWidget().then(w=>{if(finished)return;widget=w;id=w.render(mount,{sitekey,action,theme:"auto",size:"flexible",callback:(token:string)=>finish(token),"error-callback":()=>finish(),"expired-callback":()=>finish(),"timeout-callback":()=>finish()});}).catch(()=>finish());
 });
}
