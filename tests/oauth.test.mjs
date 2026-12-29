import test from "node:test";
import assert from "node:assert/strict";
import {googleAuthorize,verifiedGoogleEmail} from "../lib/oauth.ts";
import {verifyCaptcha,protectedActions} from "../lib/captcha.ts";
const config={url:"https://project.example.invalid",key:"public-test-only"};
const origin="https://app.example.invalid";
test("Google usa PKCE, retorno fixo e aceita apenas a identidade Gmail verificada",()=>{
 const url=new URL(googleAuthorize(config,origin,"fictitious-verifier"));
 assert.equal(url.searchParams.get("provider"),"google");assert.equal(url.searchParams.get("redirect_to"),origin+"/oauth");
 assert.equal(url.searchParams.get("code_challenge_method"),"s256");
 const profile={email:"teste@gmail.com",email_confirmed_at:"2026-12-27",identities:[{provider:"google",identity_data:{email:"teste@gmail.com",email_verified:true}}]};
 assert.equal(verifiedGoogleEmail(profile),"teste@gmail.com");assert.equal(verifiedGoogleEmail({...profile,email_confirmed_at:null}),"");
 assert.equal(verifiedGoogleEmail({...profile,identities:[{provider:"email",identity_data:{email:"teste@gmail.com",email_verified:true}}]}),"");
 assert.equal(verifiedGoogleEmail({...profile,identities:[{provider:"google",identity_data:{email:"teste@gmail.com",email_verified:false}}]}),"");
});
test("Turnstile falha fechado, valida ação e domínio, protege cadastro, login e exclusão",async t=>{
 const c={siteKey:"fake",secret:"fake"};
 assert.ok(["login","register","requestEmail","resendActivation","requestDeletion","deleteAccount","oauthStart"].every(a=>protectedActions.has(a)));
 assert.equal(await verifyCaptcha(c,"",origin,"login"),false);
 let data={success:true,hostname:"app.example.invalid",action:"register"};
 t.mock.method(globalThis,"fetch",async()=>Response.json(data));
 assert.equal(await verifyCaptcha(c,"fake-token",origin,"login"),false);
 data.action="login";assert.equal(await verifyCaptcha(c,"fake-token",origin,"login"),true);
 data.hostname="other.example.invalid";assert.equal(await verifyCaptcha(c,"fake-token",origin,"login"),false);
 data.hostname="app.example.invalid";data.success=false;assert.equal(await verifyCaptcha(c,"fake-token",origin,"login"),false);
});

import {verifiedSocialEmail,providersFor} from "../lib/oauth.ts";
test("somente provedores ativos, retorno fixo e escopos limitados",async t=>{
 t.mock.method(globalThis,"fetch",async()=>Response.json({external:{discord:true,github:false,azure:true}}));
 assert.deepEqual(await providersFor(config),["google","discord"]);
 for(const p of ["github","discord"]){
  const url=new URL(googleAuthorize(config,origin,"test",p));
  assert.equal(url.searchParams.get("provider"),p);
  assert.equal(url.searchParams.get("redirect_to"),origin+"/oauth");
  assert.equal(url.searchParams.get("scopes"),p==="discord"?"identify email":"user:email");
 }
});
for(const provider of ["github","discord"])test(provider+" exige titular e e-mail principal verificado",async t=>{
 const email="qa@example.invalid";
 const auth={provider_token:"fake",user:{email,email_confirmed_at:"2026",identities:[{id:"123",provider,identity_data:{email}}]}};
 let verified=true;
 t.mock.method(globalThis,"fetch",async url=>Response.json(url.endsWith("/emails")?[{primary:true,verified,email}]:{id:"123",verified,email}));
 assert.equal(await verifiedSocialEmail(auth,provider),email);
 verified=false;assert.equal(await verifiedSocialEmail(auth,provider),"");
 verified=true;auth.user.identities[0].id="456";assert.equal(await verifiedSocialEmail(auth,provider),"");
});

import {githubAuthorize,exchangeGithub} from "../lib/oauth.ts";
test("GitHub direto vincula o retorno à sessão e ignora e-mails secundários",async t=>{
 const client={id:"example",secret:"fake-only"},state="state-example",code="examplecode12345678",verifier="a".repeat(43);
 const url=new URL(githubAuthorize(client,origin,verifier,state));
 assert.equal(url.origin,"https://github.com");assert.equal(url.searchParams.get("redirect_uri"),origin+"/oauth");
 assert.equal(url.searchParams.get("scope"),"user:email");assert.equal(url.searchParams.get("state"),state);
 assert.equal(url.searchParams.get("code_challenge_method"),"S256");assert.ok(!url.href.includes(client.secret));
 let calls=0;
 const emails=[{email:"secondary@example.org",verified:true,primary:false},{email:"main@example.org",verified:true,primary:true}];
 t.mock.method(globalThis,"fetch",async (endpoint,opts)=>{
  calls++;
  if(endpoint==="https://github.com/login/oauth/access_token"){
   assert.equal(opts.body.get("code_verifier"),verifier);assert.equal(opts.body.get("redirect_uri"),origin+"/oauth");
   return Response.json({access_token:"mock",token_type:"bearer"});
  }
  if(endpoint==="https://api.github.com/user")return Response.json({id:123});
  assert.equal(endpoint,"https://api.github.com/user/emails");
  return Response.json(emails);
 });
 const run=s=>exchangeGithub(client,origin,code,verifier,state,s);
 assert.equal(await run("wrong"),"");assert.equal(calls,0);
 assert.equal(await run(state),"main@example.org");
 emails[1].verified=false;assert.equal(await run(state),"");
 emails[1].verified=true;emails[0].primary=true;assert.equal(await run(state),"");
});

test("LinkedIn usa OIDC e exige o e-mail principal verificado diretamente",async t=>{
 const config={url:"https://linked-qa.example.invalid",key:"test"};
 let response={sub:"member-id",email:"user@example.invalid",email_verified:true};
 t.mock.method(globalThis,"fetch",async url=>String(url).endsWith("/settings")?Response.json({external:{linkedin_oidc:true,facebook:true}}):Response.json(response));
 assert.deepEqual(await providersFor(config),["google","facebook","linkedin"]);
 const url=new URL(googleAuthorize(config,origin,"verifier","linkedin"));
 assert.equal(url.searchParams.get("provider"),"linkedin_oidc");
 assert.equal(url.searchParams.get("scopes"),"openid profile email");
 const auth={provider_token:"test",user:{email:response.email,email_confirmed_at:"2026",identities:[{provider:"linkedin_oidc",provider_id:"member-id",identity_data:{email:response.email}}]}};
 assert.equal(await verifiedSocialEmail(auth,"linkedin"),response.email);
 response.email_verified=false;assert.equal(await verifiedSocialEmail(auth,"linkedin"),"");
 response.email_verified=true;response.sub="other";assert.equal(await verifiedSocialEmail(auth,"linkedin"),"");
});

test("Facebook solicita e-mail e compara identificador com Graph API",async t=>{
 const url=new URL(googleAuthorize(config,origin,"verifier","facebook"));
 assert.equal(url.searchParams.get("scopes"),"email");
 let profile={id:"123",email:"user@example.invalid"};
 t.mock.method(globalThis,"fetch",async url=>{assert.equal(url,"https://graph.facebook.com/me?fields=id,email");return Response.json(profile);});
 const auth={provider_token:"test",user:{email:profile.email,email_confirmed_at:"2026",identities:[{provider:"facebook",id:"123",identity_data:{email:profile.email}}]}};
 assert.equal(await verifiedSocialEmail(auth,"facebook"),profile.email);
 profile.id="456";assert.equal(await verifiedSocialEmail(auth,"facebook"),"");
});
