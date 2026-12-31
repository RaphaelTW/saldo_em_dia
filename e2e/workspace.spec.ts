import {test,expect} from "@playwright/test";
import {empty,backupArchive} from "../lib/ledger";
test.beforeEach(async({page})=>{
 await page.route("**/api/lume**",r=>r.fulfill({json:{state:"new",viaLink:true}}));
});
test("login, cadastro e validação de senha",async({page})=>{
 await page.goto("/");
 await expect(page.getByRole("button",{name:"Entrar",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Criar conta",exact:true}).click();
 await expect(page.getByText("Confirme a senha",{exact:true})).toBeVisible();
 await expect(page.getByLabel("E-mail",{exact:true})).toBeVisible();
});
test("demonstração, navegação persistente, atalhos e tutorial",async({page,isMobile})=>{
 await page.goto("/?demonstracao=1&tela=despesas&mes=2026-12");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 await expect(page.getByRole("heading",{name:"Despesas",exact:true})).toBeVisible();
 await page.reload();
 if(await cookies.isVisible())await cookies.click();
 await expect(page.getByRole("heading",{name:"Despesas",exact:true})).toBeVisible();
 if(!isMobile){await page.keyboard.press("Alt+b");await expect(page.getByRole("dialog")).toBeVisible();await page.keyboard.press("Escape");}
 await page.getByRole("button",{name:"Ajustes",exact:true}).filter({visible:true}).first().click();
 await page.getByRole("button",{name:"Ver tutorial novamente"}).click();
 await expect(page.locator(".driver-popover")).toBeVisible();
 await page.keyboard.press("Escape");
});
test("exclusão, lixeira e restauração",async({page})=>{
 await page.goto("/?demonstracao=1&tela=despesas&mes=2026-12");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 await expect(page.getByRole("heading",{name:"Despesas",exact:true})).toBeVisible();
 // Importar lançamento fictício em vez de depender dos nomes dos exemplos.
 await page.getByRole("button",{name:"Importar planilha"}).click();
 await page.locator("input[type=file]").setInputFiles({name:"qa.csv",mimeType:"text/csv",buffer:Buffer.from("Data;Objeto;Valor;Categoria\n10/12/2026;QA Fictícia;19,90;Moradia")});
 await page.getByRole("button",{name:"Confirmar importação de 1 lançamento(s)"}).click();
 await expect(page.getByText("QA Fictícia",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Ações de QA Fictícia"}).click();
 await page.getByRole("button",{name:"Excluir",exact:true}).click();
 await page.getByRole("button",{name:"Excluir despesa",exact:true}).click();
 await expect(page.getByText("QA Fictícia",{exact:true})).not.toBeVisible();
 await page.waitForTimeout(15500);
 await page.getByRole("button",{name:"Ajustes",exact:true}).filter({visible:true}).first().click();
 await page.getByRole("button",{name:/Lixeira/}).click();
 const trash=page.getByRole("dialog",{name:"Lixeira de lançamentos"});
 await expect(trash.getByText("QA Fictícia",{exact:true})).toBeVisible();
 await trash.getByRole("button",{name:"Restaurar",exact:true}).click();
 await expect(trash.getByText("Nenhum lançamento na lixeira.")).toBeVisible();
});

test("tutorial automático no primeiro acesso, concluído e disponível em Ajustes",async({page})=>{
 let seen=false,completed=0;
 await page.route("**/api/lume**",async route=>{
  const data=route.request().postDataJSON();
  if(data?.action==="completeTour"){seen=true;completed++;return route.fulfill({json:{tourSeen:true}});}
  return route.fulfill({json:{state:"open",tourSeen:seen,ledger:empty(),ends:Date.now()+86400000,idleEnds:Date.now()+900000,serverTime:Date.now(),maskedEmail:"t•••@example.invalid"}});
 });
 await page.goto("/");
 const cookies=page.getByRole("button",{name:"Só essenciais"}); await cookies.click();
 await expect(page.locator(".driver-popover")).toContainText("Bem-vindo ao Saldo em Dia!");
 const next=page.getByRole("button",{name:"Próximo",exact:true});
 while(await next.isVisible()){await next.click();if(await page.getByRole("button",{name:"Concluir",exact:true}).isVisible())break;}
 await page.getByRole("button",{name:"Concluir",exact:true}).click();
 await expect.poll(()=>completed).toBe(1);
 await page.reload();if(await cookies.isVisible())await cookies.click();
 await expect(page.getByRole("heading",{name:"Visão geral"})).toBeVisible();
 await expect(page.locator(".driver-popover")).toHaveCount(0);
 await page.getByRole("button",{name:"Ajustes",exact:true}).filter({visible:true}).first().click();
 await page.getByRole("button",{name:"Ver tutorial novamente"}).click();
 await expect(page.locator(".driver-popover")).toContainText("Bem-vindo ao Saldo em Dia!");
});

test("acesso social em uma linha, com termos e provedor correto",async({page})=>{
 const providers=["google","discord","github"];
 let chosen="";
 await page.route("**/api/lume**",r=>{
  if(r.request().method()==="POST"){chosen=r.request().postDataJSON().provider;return r.fulfill({json:{error:"Teste local"}});}
  return r.fulfill({json:{state:"new",viaLink:true,googleEnabled:true,providers}});
 });
 await page.goto("/");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 const buttons=page.locator(".socialRow button");
 await expect(buttons).toHaveCount(3);
 const boxes=await buttons.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
 expect(new Set(boxes).size).toBe(1);
 for(const name of ["Google","Discord","GitHub"]){
  const button=page.getByRole("button",{name:"Continuar com "+name,exact:true});
  await expect(button).toBeInViewport();
  await expect.poll(()=>button.locator("img").evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  await button.click();
  const modal=page.getByRole("dialog",{name:"Entrar com "+name});
  const confirm=modal.getByRole("button",{name:"Entrar com "+name,exact:true});
  await expect(confirm).toBeDisabled();
  await modal.getByText("Aceito os termos e não vou inserir dados sensíveis.",{exact:true}).click();
  await confirm.click();
  await expect.poll(()=>chosen).toBe(name.toLowerCase());
  await expect(modal.getByRole("button",{name:"Fechar"})).toBeEnabled();
  await page.keyboard.press("Escape");
 }
});

test("histórico de acesso com páginas, limites e atualização",async({page})=>{
 let count=23;
 const today=new Date().toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"});const noon=Date.parse(today+"T15:00:00Z");const yesterday=new Date(noon-86400000).toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"});
 await page.route("**/api/lume**",async route=>{
  const action=route.request().method()==="POST"?route.request().postDataJSON()?.action:"";
  if(action==="securityOverview")return route.fulfill({json:{sessions:[],accessHistory:[...Array.from({length:count},(_,i)=>({at:noon-i*60000,event:"login",device:"Aparelho fictício "+(i+1)})),{at:noon-86400000,event:"login",device:"Aparelho anterior"}],financialHistory:[{at:noon,action:"save",revision:2,added:1,removed:0,changed:0},{at:noon-86400000,action:"pay",revision:1,added:0,removed:0,changed:1}]}});
  return route.fulfill({json:{state:"open",tourSeen:true,ledger:empty(),ends:Date.now()+86400000,idleEnds:Date.now()+900000,serverTime:Date.now(),maskedEmail:"t•••@example.invalid"}});
 });
 await page.goto("/?tela=ajustes");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 const list=page.getByRole("list",{name:"Registros do histórico de acessos"});
 const prev=page.getByRole("button",{name:"Página anterior"}),next=page.getByRole("button",{name:"Próxima página"});
 await expect(list.getByRole("listitem")).toHaveCount(10);
 await expect(prev).toBeDisabled();
 await expect(page.getByText("Mostrando 1–10 de 23 registros")).toBeVisible();
 await next.click();await expect(list).toContainText("Aparelho fictício 11");
 await next.click();await expect(list.getByRole("listitem")).toHaveCount(3);
 await expect(next).toBeDisabled();await expect(page.getByText("Página 3 de 3")).toBeVisible();
 await prev.click();await expect(list.getByRole("listitem")).toHaveCount(10);
 count=5;await page.getByRole("button",{name:"Atualizar históricos",exact:true}).click();
 await expect(list.getByRole("listitem")).toHaveCount(5);
 await expect(page.getByRole("navigation",{name:"Paginação do histórico de acessos"})).toHaveCount(0);
 const financial=page.getByRole("article",{name:"Histórico financeiro"});
 await expect(financial).toContainText("Despesa cadastrada ou alterada");
 await expect(financial).not.toContainText("Pagamento atualizado");
 const access=page.getByRole("article",{name:"Histórico de acessos"});
 await expect(access).not.toContainText("Aparelho anterior");
 await access.getByRole("button",{name:"Filtrar período"}).click();
 await access.getByRole("button",{name:/Selecionar data inicial/}).click();
 const dialog=page.getByRole("dialog",{name:"Selecionar data inicial"});
 await dialog.getByLabel("Ou digite a data").fill(yesterday);
 await dialog.getByRole("button",{name:"Usar data"}).click();
 await access.getByRole("button",{name:"Buscar",exact:true}).click();
 await expect(access).toContainText("Aparelho anterior");
 await expect(financial).not.toContainText("Pagamento atualizado");
 await access.getByRole("button",{name:"Voltar para hoje"}).click();
 await expect(access).not.toContainText("Aparelho anterior");
});


test("abas dos relatórios não sobrepõem rótulos e mantêm a seção ao atualizar",async({page,isMobile})=>{
 if(isMobile)await page.setViewportSize({width:320,height:700});
 await page.goto("/?demonstracao=1&tela=relatorios&mes=2026-12");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 const nav=page.getByRole("navigation",{name:"Gestão financeira"});
 const buttons=nav.getByRole("button");
 await expect(buttons).toHaveCount(9);
 const layout=await buttons.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth}}));
 for(const r of layout){expect(r.height).toBeGreaterThanOrEqual(44);expect(r.scrollWidth).toBeLessThanOrEqual(r.clientWidth+1);}
 for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){const a=layout[i],b=layout[j];expect(a.right<=b.x+1||b.right<=a.x+1||a.bottom<=b.y+1||b.bottom<=a.y+1).toBeTruthy();}
 await nav.getByRole("button",{name:"Calendário",exact:true}).click();
 await expect(nav.getByRole("button",{name:"Calendário",exact:true})).toHaveAttribute("aria-current","page");
 await page.reload();if(await cookies.isVisible())await cookies.click();
 await expect(nav.getByRole("button",{name:"Calendário",exact:true})).toHaveAttribute("aria-current","page");
});

test("restaurar backup utiliza botão do sistema e preserva confirmação de segurança",async({page})=>{
 let restored=false;
 await page.route("**/api/lume**",async route=>{
  const action=route.request().method()==="POST"?route.request().postDataJSON()?.action:"";
  if(action==="restoreBackup")restored=true;
  if(action==="securityOverview")return route.fulfill({json:{sessions:[],accessHistory:[],financialHistory:[]}});
  return route.fulfill({json:{state:"open",tourSeen:true,ledger:empty(),revision:1,ends:Date.now()+86400000,idleEnds:Date.now()+900000,serverTime:Date.now(),maskedEmail:"t•••@example.invalid"}});
 });
 await page.goto("/?tela=ajustes");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 const pick=page.getByRole("button",{name:"Escolher arquivo",exact:true});
 await expect(pick).toBeVisible();
 await expect(pick).toHaveClass(/p-button-touch/);
 const chooseFile=async(name:string,buffer:Buffer)=>{
  const chooser=page.waitForEvent("filechooser");await pick.click();await (await chooser).setFiles({name,mimeType:"application/json",buffer});
 };
 await chooseFile("invalido.json",Buffer.from("arquivo inválido"));
 await expect(page.getByText("Escolha um arquivo JSON de backup do Saldo em Dia.")).toBeVisible();
 await chooseFile("backup.json",Buffer.from(JSON.stringify(backupArchive(empty()))));
 const verify=page.getByRole("dialog",{name:"Restaurar backup"});
 await expect(verify).toBeVisible();
 await expect(verify.getByRole("button",{name:"Substituir meus dados financeiros"})).toBeDisabled();
 await verify.getByRole("button",{name:"Cancelar",exact:true}).click();
 expect(restored).toBeFalsy();
});

test("contas sociais agrupadas cabem em telas estreitas e exigem confirmação",async({page,isMobile})=>{
 if(isMobile)await page.setViewportSize({width:320,height:720});
 const providers=["google","discord","github"];
 let linkedProviders=["google","github"]; let attempt:{action?:string;provider?:string;password?:string}|undefined;
 await page.route("**/api/lume**",async route=>{
  const data=route.request().method()==="POST"?route.request().postDataJSON():{};
  if(data?.action==="unlinkSocial"){
   attempt=data;linkedProviders=linkedProviders.filter(p=>p!==data.provider);
   return route.fulfill({json:{linkedProviders,sessions:[],accessHistory:[]}});
  }
  if(data?.action==="securityOverview")return route.fulfill({json:{providers,linkedProviders,sessions:[],accessHistory:[],financialHistory:[]}});
  return route.fulfill({json:{state:"open",tourSeen:true,ledger:empty(),ends:Date.now()+86400000,idleEnds:Date.now()+900000,serverTime:Date.now(),maskedEmail:"t•••@example.invalid",providers,linkedProviders}});
 });
 await page.goto("/?tela=ajustes");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 const list=page.getByRole("list",{name:"Contas sociais"});
 await expect(list.getByRole("listitem")).toHaveCount(3);
 await expect(list.getByText("Facebook",{exact:true})).toHaveCount(0);
 await expect(list.getByText("LinkedIn",{exact:true})).toHaveCount(0);
 const buttons=list.getByRole("button");
 const dimensions=await buttons.evaluateAll(nodes=>nodes.map(n=>({height:n.getBoundingClientRect().height,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth})));
 for(const r of dimensions){expect(r.height).toBeGreaterThanOrEqual(44);expect(r.scrollWidth).toBeLessThanOrEqual(r.clientWidth+1);}
 await list.getByRole("button",{name:"Desvincular Google"}).click();
 const modal=page.getByRole("dialog",{name:"Desvincular Google"});
 await expect(modal).toBeVisible();
 const confirm=modal.getByRole("button",{name:"Confirmar e desvincular"});
 await expect(confirm).toBeDisabled();expect(attempt).toBeUndefined();
 await modal.getByLabel("Senha",{exact:true}).fill("SenhaFicticia#123");
 await confirm.click();
 await expect(list.getByRole("button",{name:"Vincular Google"})).toBeVisible();
 expect(attempt?.action).toBe("unlinkSocial");expect(attempt?.provider).toBe("google");
 await list.getByRole("button",{name:"Vincular Discord"}).click();
 await expect(page.getByRole("dialog",{name:"Vincular Discord"}).getByRole("button",{name:"Confirmar e vincular"})).toBeDisabled();
});

test("títulos das telas ficam apenas no desktop, mantendo controles e menu acessíveis",async({page})=>{
 await page.goto("/?demonstracao=1&tela=despesas&mes=2026-12");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 for(const width of [390,960,1280]){
  await page.setViewportSize({width,height:850});
  const nav=page.locator(width<=960?".mobileNav":".sideNav");
  for(const name of ["Visão geral","Despesas","Categorias","Relatórios","Ajustes"]){
   await nav.getByRole("button",{name,exact:true}).click();
   const heading=page.getByRole("heading",{name,level:1,exact:true});
   await expect(heading).toHaveCount(1);
   await expect.poll(()=>heading.evaluate(n=>n.getBoundingClientRect().width)).toBeGreaterThan(0);
   const size=await heading.evaluate(n=>({width:n.getBoundingClientRect().width,clip:getComputedStyle(n).clipPath}));
   if(width<=960){expect(size.width).toBe(1);expect(size.clip).toBe("inset(50%)");}
   else{expect(size.width).toBeGreaterThan(1);expect(size.clip).toBe("none");}
   await expect(nav.getByRole("button",{name,exact:true})).toHaveAttribute("aria-current","page");
   await expect(page.getByRole("button",{name:"Buscar lançamentos em todos os meses"})).toBeVisible();
   if(name!=="Ajustes")await expect(page.getByRole("button",{name:"Nova despesa",exact:true})).toBeVisible();
  }
 }
});

test("importação fica abaixo do mês no celular e o Excel exportado é reconhecido",async({page,isMobile})=>{
 if(isMobile)await page.setViewportSize({width:390,height:844});
 await page.goto("/?demonstracao=1&tela=despesas&mes=2026-12");
 const cookies=page.getByRole("button",{name:"Só essenciais"});if(await cookies.isVisible())await cookies.click();
 const month=page.getByRole("button",{name:/Selecionar mês/});
 await expect(month).toBeVisible();
 const picker=page.locator(".monthPicker"),importButton=page.getByRole("button",{name:"Importar planilha",exact:true});
 if(isMobile){
  expect(await month.evaluate(el=>getComputedStyle(el).whiteSpace)).toBe("nowrap");
  const a=await picker.boundingBox(),b=await importButton.boundingBox();expect(b!.y).toBeGreaterThanOrEqual(a!.y+a!.height);
 }
 await importButton.click();
 await expect(page.getByRole("button",{name:"Baixar modelo Excel"})).toBeVisible();
 const {xlsx}=await import("../lib/export");
 const data=xlsx([{id:"teste",series:"teste",date:"2026-12-12",name:"Conta exemplo importação",category:"Outros",cents:1299,split:1,paid:false}]);
 await page.locator('input[type=file]').setInputFiles({name:"despesas.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:Buffer.from(data)});
 await expect(page.getByText("Conta exemplo importação",{exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"Confirmar importação de 1 lançamento(s)"})).toBeEnabled();
});

test("Feliz 2027 no login respeita a pausa, a data e o rodapé", async ({page})=>{
 await page.clock.install({time:new Date("2027-01-07T23:59:00-03:00")});
 await page.route("**/api/lume**", r=>r.fulfill({json:{state:"new",googleEnabled:true,providers:["google","discord","github"]}}));
 await page.goto("/");
 const cookie=page.getByRole("button",{name:"Só essenciais"});
 if(await cookie.isVisible())await cookie.click();
 const greeting=page.locator(".newYearGreeting");
 await expect(greeting).toBeVisible();
 await expect(greeting).toContainText("Feliz 2027!");
 await expect(page.getByRole("button",{name:"Entrar",exact:true})).toBeInViewport();
 const links=page.locator(".footerLinks > :is(a,button)");
 await expect(links.last()).toHaveClass("versionLink");
 await expect(links.last()).toContainText("Changelog");
 await page.mouse.move(0,0);
 const common=await links.first().evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,fontWeight:getComputedStyle(e).fontWeight,fontSize:getComputedStyle(e).fontSize}));
 await expect.poll(()=>links.last().evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,fontWeight:getComputedStyle(e).fontWeight,fontSize:getComputedStyle(e).fontSize}))).toEqual(common);
 await page.getByRole("button",{name:"Pausar ondas"}).click();
 expect(await greeting.locator(".newYearSparkLeft svg").evaluate(e=>getComputedStyle(e).animationPlayState)).toBe("paused");
 await page.getByRole("button",{name:"Animar ondas"}).click();
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await greeting.locator(".newYearSparkLeft svg").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 await links.last().click();
 await expect(page.getByRole("dialog",{name:"Novidades do Saldo em Dia"})).toBeVisible();
 await page.keyboard.press("Escape");
 await page.clock.fastForward(61_000);
 await expect(greeting).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Entrar",exact:true})).toBeVisible();
 await page.reload();
 await expect(greeting).toHaveCount(0);
});

test("Feliz 2027 não aparece no cadastro, recuperação ou demonstração", async({page})=>{
 await page.clock.setFixedTime(new Date("2027-01-01T12:00:00-03:00"));
 await page.goto("/");
 await expect(page.locator(".newYearGreeting")).toBeVisible();
 await page.getByRole("button",{name:"Criar conta",exact:true}).click();
 await expect(page.locator(".newYearGreeting")).not.toBeVisible();
 await page.goto("/");
 await expect(page.locator(".newYearGreeting")).toBeVisible();
 await page.getByRole("button",{name:"Esqueci minha senha"}).click();
 await expect(page.locator(".newYearGreeting")).not.toBeVisible();
 await page.goto("/?demonstracao=1&tela=inicio");
 await expect(page.locator(".newYearGreeting")).toHaveCount(0);
});
