import {test,expect} from "@playwright/test";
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
 await expect(page.getByRole("heading",{name:"Despesas",exact:true})).toBeVisible();
 if(!isMobile){await page.keyboard.press("Alt+b");await expect(page.getByRole("dialog")).toBeVisible();await page.keyboard.press("Escape");}
 await page.getByRole("button",{name:"Ajustes",exact:true}).filter({visible:true}).first().click();
 await page.getByRole("button",{name:"Iniciar tutorial interativo"}).click();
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
