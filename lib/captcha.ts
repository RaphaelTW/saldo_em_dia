export const protectedActions=new Set(["login","register","requestEmail","resendActivation","requestCode","reset","requestDeletion","deleteAccount","oauthStart"]);
export type CaptchaSettings={siteKey:string;secret:string};
export async function verifyCaptcha(config:CaptchaSettings,token:unknown,origin:string,action:string){
 if(!config.secret||typeof token!=="string"||!token||token.length>2048)return false;
 try{
  const result=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({secret:config.secret,response:token}),signal:AbortSignal.timeout(7000),redirect:"error"});
  if(!result.ok)return false;
  const data=await result.json();
  return data.success===true&&data.hostname===new URL(origin).hostname&&data.action===action;
 }catch{return false;}
}
