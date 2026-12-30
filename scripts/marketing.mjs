// Gera um portal independente, sem bundle React, sessão, API ou service worker financeiro.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const output = new URL("dist-marketing/", root);
rmSync(output, {recursive:true, force:true});
mkdirSync(output, {recursive:true});
for(const file of ["_worker.js","_routes.json","_headers","termos.html","cookies.html","privacidade.html"])
  cpSync(new URL("marketing/"+file,root), new URL(file,output));
for(const file of ["favicon.svg","icon-192.png","icon-512.png"])
  cpSync(new URL("public/"+file,root), new URL(file,output));
const source = readFileSync(new URL("conheca.html",root),"utf8");
const html = source
  .replaceAll("https://saldo-em-dia-raphaeltw.vercel.app/conheca.html","__PUBLIC_ORIGIN__/")
  .replaceAll("https://saldo-em-dia-raphaeltw.vercel.app/icon-512.png","__PUBLIC_ORIGIN__/icon-512.png")
  .replaceAll('href="/conheca.html"','href="/"')
  .replaceAll('href="/login"','href="__APP_ORIGIN__/login"')
  .replaceAll('href="/?demonstracao=1&amp;tela=inicio"','href="__APP_ORIGIN__/?demonstracao=1&amp;tela=inicio"')
  .replace('href="/app/seo.css"','href="/portal.css"')
  .replace('name="referrer" content="no-referrer"','name="referrer" content="same-origin"')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,"")
  .replace('Doações são opcionais.','Doações são opcionais. Este portal público pode exibir publicidade não personalizada, com sua autorização. A área financeira não tem anúncios.')
  .replace('A página que aparece nos buscadores é apenas esta apresentação.','Somente o conteúdo público pode aparecer nos buscadores.')
  .replace('    <section class="public-section public-faq"',`    <section class="public-section" aria-labelledby="guias">
      <h2 id="guias">Como começar a organizar suas finanças</h2>
      <div class="public-guide">
        <article><h3>1. Registre os compromissos do mês</h3><p>Liste os vencimentos, valores e categorias das despesas. Separe as contas de valor fixo, como aluguel, das que variam, como energia. Quando ainda não souber um valor, deixe-o em aberto e atualize ao receber a fatura. Assim, o saldo previsto não será confundido com o dinheiro disponível hoje.</p></article>
        <article><h3>2. Acompanhe receitas e pagamentos</h3><p>Registre a data em que espera receber cada receita e marque quando o valor estiver disponível. Faça o mesmo com as despesas pagas. Compare o saldo realizado com o previsto no fim de cada semana. Não duplique uma compra no cartão e a fatura inteira: acompanhe os mesmos lançamentos na carteira correspondente.</p></article>
        <article><h3>3. Planeje os próximos meses</h3><p>Identifique parcelas e despesas recorrentes, reserve espaço para despesas ocasionais e revise os limites de cada categoria. Defina metas realistas a partir dos gastos conhecidos. Se precisar ajustar o orçamento, atualize as projeções sem apagar o histórico. O aplicativo auxilia a organização, mas não executa pagamentos nem recomenda investimentos.</p></article>
      </div>
    </section>
    <!-- PUBLIC_AD_SLOT -->
    <section class="public-section public-faq"`)
  .replace('    <section class="public-section" aria-labelledby="recursos">','    <!-- PUBLIC_AD_PREFERENCES -->\n    <section class="public-section" aria-labelledby="recursos">')
  .replace('    <a href="__APP_ORIGIN__/login">Acessar minha conta</a>','    <a href="/termos.html">Termos de uso</a>\n    <a href="/privacidade.html">Privacidade</a>\n    <a href="/cookies.html">Cookies</a>\n    <a href="/#publicidade">Preferências de publicidade</a>\n    <a href="__APP_ORIGIN__/login">Acessar minha conta</a>');
writeFileSync(new URL("index.html",output),html);
const css=readFileSync(new URL("app/seo.css",root),"utf8").replace(/^@import.*\n/gm,"");
writeFileSync(new URL("portal.css",output),css+"\n"+readFileSync(new URL("marketing/portal.css",root),"utf8"));
console.log("Portal público criado em dist-marketing/. Publicidade desativada por padrão.");
