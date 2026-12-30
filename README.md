<div align="center">

# Saldo em Dia

**Organize suas contas. Acompanhe seu saldo. Planeje seus próximos meses.**

[![Versão atual](https://img.shields.io/github/v/release/RaphaelTW/saldo_em_dia?color=7548e7&label=vers%C3%A3o)](https://github.com/RaphaelTW/saldo_em_dia/releases/latest)
[![Licença MIT](https://img.shields.io/github/license/RaphaelTW/saldo_em_dia?color=7548e7)](LICENSE)
[![Puppertino](https://img.shields.io/badge/Interface-Puppertino-7548e7)](https://puppertino.com/docs/)
[![React](https://img.shields.io/badge/React-Vite-7548e7)](https://react.dev/)

[Conheça o Saldo em Dia](https://saldo-em-dia-raphaeltw.vercel.app/conheca.html) · [**Abrir o aplicativo**](https://saldo-em-dia-raphaeltw.vercel.app/) · [Demonstração](https://saldo-em-dia-raphaeltw.vercel.app/?demonstracao=1&tela=inicio) · [Novidades e versões](CHANGELOG.md)

</div>

## Índice

- [O que você pode fazer](#o-que-você-pode-fazer)
- [Como usar](#como-usar)
- [Segurança e acesso](#segurança-e-acesso)
- [Backup, exportação e privacidade](#backup-exportação-e-privacidade)
- [Instalação](#instalação) · [Supabase](#supabase) · [Vercel](#vercel)
- [Privacidade](#privacidade) · [Publicar uma nova versão](#publicar-uma-nova-versão) · [Licença](#licença)

## O que você pode fazer

| Área | Recursos |
| --- | --- |
| Receitas | Salário, rendas extras, recebimentos únicos ou recorrentes, marcação de valor recebido. |
| Despesas | Cadastro, edição, divisão, pagamento, repetição fixa ou variável, parcelas e desfazer exclusão. |
| Visão geral | Saldo previsto e realizado, total de despesas, pagas, pendentes e valores a preencher. |
| Carteiras e cartões | Saldos iniciais, receitas e pagamentos vinculados, transferências internas, controle de limite e faturas. |
| Empréstimos | Controle de dinheiro emprestado e recebido, vencimento, devoluções parciais, saldo restante e movimentação opcional do saldo e carteira. |
| Assinaturas | Categorias próprias para vídeo, música, jogos e outras mensalidades. |
| Busca global | Encontre receitas e despesas em todos os meses por nome, categoria, etiqueta, data e situação. |
| Planejamento | Orçamentos por categoria, metas, reserva de emergência, projeções e calendário financeiro. |
| Análises | Alertas de orçamento, comparação mensal e anual, maiores gastos, resumo e saúde financeira, simulador de compras. |
| Personalização | Categorias, etiquetas e ícones personalizados, temas claro, escuro e alto contraste, valores ocultáveis. |
| Importação e exportação | Importe CSV ou Excel (.xlsx) com prévia de duplicidades; exporte CSV, Excel, PDF editável e JSON; backup completo e restauração. |
| Aplicativo | PWA instalável no computador e celular, interface responsiva, indicadores de carregamento. |
| Segurança | E-mail confirmado, senha forte, 2FA opcional, sessões revogáveis, históricos de acessos e financeiro com filtro de datas e paginação, exclusão confirmada por e-mail. |

A interface em React e Vite usa componentes Puppertino, roda na Vercel e tem a área pessoal armazenada no Supabase. Não é necessário conectar uma conta bancária nem usar uma conta do ChatGPT.

## Como usar

<details open>
<summary><strong>Primeiros passos: despesas e receitas</strong></summary>

1. Escolha o mês e toque em **Nova despesa**. Informe nome da conta, data, categoria e valor. Ao digitar pelo menos dois caracteres, você pode aproveitar uma sugestão do seu próprio histórico. Nenhum dado é enviado para uma API de inteligência artificial e a sugestão nunca altera valores ou datas.
2. Marque a caixa de pagamento ao quitar a conta. Use **Relatórios → Receitas** para cadastrar o salário ou outros recebimentos e marcar o que já recebeu.
3. Na **Visão geral**, consulte o saldo previsto (receitas previstas menos despesas conhecidas) e o realizado (recebido menos pago), somando as movimentações de empréstimos que você escolheu considerar no saldo. O acumulado transporta o realizado dos meses anteriores, sem incluir saldos iniciais das carteiras.
4. Em **Categorias → Minhas etiquetas**, crie etiquetas como Família, Trabalho ou Viagem e selecione até oito em cada receita ou despesa. Use a lupa para pesquisar em todos os meses, incluindo pelo nome da etiqueta. Os resultados abrem o lançamento.
5. Toque na versão no rodapé para consultar o changelog.

</details>

<details>
<summary><strong>Contas recorrentes, parcelas e divisão</strong></summary>

| Exemplo fictício | Opção | Próximo mês |
| --- | --- | --- |
| Fatura do cartão no dia 10 | Valor variável | Repete o dia; o valor fica em branco. |
| Curso de R$ 135,90 | Valor fixo | Repete o valor, pendente. |
| Compra de R$ 600 em 3 parcelas | Parcelamento | Gera três lançamentos mensais. |

Ative **Repetir todo mês** para uma conta recorrente, com fim definido ou sem término. Para uma conta compartilhada, use **Dividir despesa**: apenas a sua parte entra no resumo. Toque em **A preencher** para registrar o valor do mês. Valores desconhecidos ficam fora das somas e o aplicativo sinaliza totais parciais.

Um vencimento no dia 31 passa para o último dia dos meses mais curtos e volta quando possível. **Editar recorrência** permite atualizar previsões futuras. Ao encerrar uma série, pagamentos futuros e edições manuais são preservados. A opção **Duplicar mês** evita repetir despesas da mesma série.

O calendário inicial contém dezembro de 2026 a dezembro de 2027. Adicione outros meses pelo seletor.

</details>

<details>
<summary><strong>Planejamento financeiro e reserva de emergência</strong></summary>

- Em **Categorias**, crie categorias próprias e limites de gastos mensais.
- Em **Relatórios → Metas**, crie objetivos e atualize quanto já guardou.
- Na **Reserva de emergência**, escolha entre 1 e 24 meses de cobertura. A estimativa usa as despesas conhecidas do mês selecionado, pode estar incompleta e pode ser ajustada antes de salvar. A meta não movimenta valores nem altera o saldo.
- Em **Projeção**, veja uma estimativa dos próximos meses. Em **Calendário**, consulte pagamentos e recebimentos por dia.

</details>

<details>
<summary><strong>Celular, computador e acessibilidade</strong></summary>

Instale o aplicativo pelo botão de instalação quando o navegador permitir. No computador, abra e feche o menu lateral pelo botão de três linhas. No celular, use as cinco abas inferiores. A tela atual e o mês permanecem selecionados ao atualizar o navegador.

Alterne os temas claro, escuro e alto contraste. Use o olho do painel para ocultar valores. As telas usam animações suaves e respeitam a preferência por movimento reduzido.

</details>

<details>
<summary><strong>Carteiras, cartões e assinaturas</strong></summary>

Em **Relatórios → Carteiras e cartões**, cadastre apelidos, saldos iniciais, tipos de carteira, limites e datas de fatura. Vincule receitas e despesas às carteiras; transferências internas não contam como receitas ou gastos. Cadastre compras de cartão como despesas vinculadas e use o vencimento da fatura como data. Confira o limite estimado e marque a fatura paga em conjunto. Não cadastre a fatura total novamente se as compras já estiverem registradas. Nenhum pagamento é executado pelo aplicativo.

Em **Relatórios → Assinaturas**, acompanhe as mensalidades classificadas como vídeo, música, jogos e outras assinaturas, com opção de recorrência.

</details>

<details>
<summary><strong>Análises financeiras e simulador</strong></summary>

A aba **Relatórios → Análises** calcula um resumo automático do mês selecionado, compara períodos mensais e anos, destaca os meses com maiores gastos conhecidos e oferece sugestões de revisão com base nos lançamentos. Os indicadores mostram a relação despesas/receitas, a proporção de pagamentos realizados, limites atingidos e dados incompletos. Não há API de IA externa nem pontuação de crédito.

Na visão geral e nas análises, avisos sinalizam categorias a partir de 80% do limite e quando o limite é atingido. O sistema atualiza os avisos enquanto está aberto; não envia notificações financeiras em segundo plano. O simulador distribui uma compra em até 36 parcelas e mostra o saldo previsto após a compra, sem gravar lançamentos ou calcular juros.

</details>

<details>
<summary><strong>Dinheiro emprestado e devoluções</strong></summary>

Em **Relatórios → Empréstimos**, registre valores que você emprestou ou recebeu, uma identificação sem informações sensíveis, a data e, se desejar, o vencimento. Registre devoluções parciais até a quitação. A opção **Considerar no saldo** contabiliza o principal e as devoluções nas respectivas datas, sem classificá-los como receitas ou despesas. Desative essa opção para apenas acompanhar empréstimos já registrados em outros lançamentos e evitar duplicidade. A carteira é opcional e, quando selecionada, recebe todas as movimentações desse empréstimo.

O aplicativo controla o valor principal, sem calcular juros ou realizar transações. Apenas as movimentações registradas entram nos saldos; o vencimento não cria um pagamento automático.

</details>

## Segurança e acesso

1. Crie uma conta com e-mail e senha de 12 caracteres ou mais, com maiúscula, minúscula, número e símbolo. O limite da senha no bcrypt é de 72 bytes.
2. Confirme o endereço com o código. No modo de envio padrão, abra o link recebido no mesmo navegador para ver os seis números; com remetente Brevo configurado, o código chega diretamente na mensagem.
3. Guarde o código de reserva em local privado. Contas não confirmadas não acessam o painel.
4. Ative a autenticação de dois fatores em **Ajustes**, usando um aplicativo autenticador. Consulte sessões ativas, histórico de acessos (10 registros por página, com os últimos 45 eventos) e encerre acessos de outros dispositivos.
5. Se esquecer a senha, solicite a recuperação e escolha uma senha diferente. A troca encerra as sessões; o código de reserva é renovado conforme o método de recuperação e a proteção da conta.

As confirmações do aplicativo valem por 10 minutos. Aguarde ao menos um minuto entre pedidos. Três erros de login ou de código provocam bloqueio de 10 minutos. Quando o bloqueio é por senha, a recuperação por e-mail pode permitir o desbloqueio; um erro no código durante aquele bloqueio acrescenta 10 minutos de espera.

<details>
<summary><strong>Como funciona a exclusão definitiva</strong></summary>

1. Abra **Ajustes → Excluir minha conta**.
2. Informe a senha atual e solicite o código por e-mail.
3. Informe os seis números, o código do autenticador (se 2FA estiver ativo) e digite **EXCLUIR**.
4. Somente a confirmação final remove os dados ativos da conta e encerra todos os acessos. O código é exclusivo da exclusão, vinculado à sessão, expira em 10 minutos e pode ser cancelado. Três erros bloqueiam o acesso.

</details>

## Backup, exportação e privacidade

Em **Despesas → Importar planilha**, use o CSV ou Excel (.xlsx) exportado pelo próprio sistema, ou baixe o modelo Excel vazio. Preencha Data, Objeto (ou Descrição) e Valor; Tipo (Receita ou Despesa), Categoria, Divisão e Situação são opcionais. A importação é de lançamentos com valor preenchido, não de regras de recorrência nem vínculos de carteiras e cartões. O arquivo (até 2 MB) é lido no navegador; confira as linhas inválidas e duplicidades antes de selecionar até 200 lançamentos para gravar. O importador lê a primeira aba visível, recusa macros, objetos incorporados e vínculos externos e não avalia fórmulas. A categoria não reconhecida é sinalizada e convertida em Outros. Somente dados estruturados e validados são enviados à API, que valida novamente antes de gravar. Para recuperar todos os dados e suas relações, restaure um backup JSON válido (até 1,4 MB).

Exporte as despesas para CSV simples, Excel com cabeçalho roxo e linhas alternadas, PDF com campos editáveis ou JSON. O CSV não preserva formatação; edições no PDF não recalculam os totais nem retornam ao sistema. Em **Ajustes**, baixe o backup completo (meses, despesas, receitas, recorrências, categorias, limites, metas, carteiras, cartões e transferências) ou restaure um arquivo de backup com **Escolher arquivo**. A restauração substitui os dados existentes e exige confirmação. O histórico financeiro registra alterações confirmadas sem expor valores ou senhas.

A demonstração usa dados fictícios e perde alterações ao recarregar.

<details>
<summary><strong>Apoiar o projeto</strong></summary>

Em **Apoiar**, no rodapé, a doação voluntária usa o mesmo [QR Code do Cyclop Guardian](https://github.com/RaphaelTW/cyclop-guardian/blob/main/assets/images/donation-pix.svg) e sua chave Pix pública. O valor é livre; o aplicativo não processa pagamentos nem registra transações. Se adaptar o código, troque ou remova a chave e o QR Code e confira o destinatário.

</details>

## Instalação

<details>
<summary><strong>Ver arquitetura do aplicativo</strong></summary>

~~~mermaid
flowchart LR
    A["Celular ou computador"] --> B["React + Puppertino · Vercel"]
    B --> C["API · Supabase Edge Function"]
    C --> D["PostgreSQL · dados cifrados"]
    C --> E["Verificação por e-mail"]
    C --> F["Vault · segredos de servidor"]
~~~

</details>

Use Node.js 22.13 ou superior. Instale com `npm ci`, execute `npm test` e valide com `npm run build`. O comando `npm run dev` abre a interface local com um proxy para a função local do Supabase. Defina o segredo local `SALDO_ORIGIN` com a origem exata que o navegador mostra, incluindo porta. O servidor local do Supabase usa a porta 54321 por padrão. Use um banco de desenvolvimento, separado da produção.

### Supabase

- Use um projeto dedicado no plano Free, com Vault e pgcrypto. Aplique a migração em `supabase/migrations` e publique a função `saldo-em-dia` conforme `supabase/config.toml`. Com a CLI vinculada ao projeto, use `supabase db push` e `supabase functions deploy saldo-em-dia`.
- Configure `SALDO_ORIGIN` nos segredos da função com a origem HTTPS exata do projeto Vercel, sem barra no fim. Configure também **Authentication → URL Configuration → Site URL** para essa origem seguida de `/confirmar`. Permita somente a URL necessária. Mantenha a confirmação de e-mail ativada.
- O [envio padrão do Supabase](https://supabase.com/docs/guides/auth/auth-smtp) é para testes com e-mails da equipe do projeto. O limite atual é de dois e-mails por hora para o projeto inteiro. Não adicione visitantes à equipe para liberar cadastros.
- Para cadastros externos com código direto, configure [um remetente verificado na Brevo](https://app.brevo.com/senders) e uma [chave de API](https://app.brevo.com/settings/keys/api). Salve em **Edge Functions → Secrets** como `MAIL_FROM` e `BREVO_API_KEY`. Use um plano gratuito e acompanhe sua cota. A aplicação limita pedidos de envio e não contrata excedentes.
- A função usa apenas as variáveis de servidor do Supabase e o Vault. A API de acesso aceita pedidos de login sem token prévio e exige uma sessão válida antes de consultar as despesas. O banco bloqueia acesso direto pelas funções anônima e autenticada. Nunca exponha a chave de serviço ao navegador.
- A função mantém sessões revogáveis de até 8 horas em cookies HttpOnly, Secure e SameSite Strict. Usa bcrypt com custo 11, cifras AES-256-GCM por conta e controle de versão para evitar que uma aba sobrescreva outra. Preserve a chave do Vault ao restaurar dados.

### Vercel

1. Em `vercel.json`, ajuste o endereço da função do Supabase se estiver criando outra instalação. O endereço do projeto é público e não contém chaves.
2. Importe o projeto Vite na Vercel Hobby para uso pessoal, com `npm run build` e saída `dist`. Mantenha os redirecionamentos internos, os cabeçalhos de segurança e o proxy de `/api/lume`. O frontend não requer segredos.
3. Confira a URL de produção e as configurações do Supabase. Valide o cadastro e a recuperação com uma caixa de entrada autorizada antes de divulgar o site.
4. Monitore as [cotas da Vercel](https://vercel.com/docs/plans/hobby) e do [Supabase](https://supabase.com/pricing). O plano Free do Supabase pode pausar o banco após uma semana de inatividade. Exporte seus registros periodicamente.

## Contas vinculadas

Em **Ajustes → Perfil · Contas vinculadas**, entre primeiro na conta em que estão seus lançamentos, confirme a senha (e o código do autenticador, se ativo) e autorize Google, Discord ou GitHub. O vínculo é confirmado no servidor e o próximo acesso pelo provedor abre o mesmo perfil. Endereços exatamente iguais e verificados também mantêm a conta existente. Não há fusão automática de perfis com senha própria ou alterações financeiras: exporte os dados antes de decidir como reuni-los. Nenhum lançamento é movido ao vincular. Para desvincular, confirme a senha atual e o código do autenticador, quando ativo. O acesso a este perfil pelo provedor é bloqueado até um novo vínculo explícito; os lançamentos ficam intactos. Para desativar o 2FA, confirme a senha e um código novo do autenticador. Ambas as mudanças encerram as outras sessões e ficam registradas no histórico.

## Privacidade

O Saldo em Dia é um organizador pessoal, não um banco, meio de pagamento ou serviço de aconselhamento financeiro. Registre somente nomes simples, datas, categorias e valores. Não informe números de cartão, documentos, chaves privadas ou credenciais bancárias. O código público do GitHub não contém os lançamentos dos usuários.

Os dados da conta são separados e cifrados no servidor; os arquivos exportados e backups baixados não têm senha. Guarde-os em local privado. As preferências opcionais de tema e menu só ficam gravadas no aparelho com consentimento. Cookies essenciais permitem a sessão segura. A exclusão remove os dados do banco ativo, mas cópias de infraestrutura podem permanecer durante o prazo de retenção aplicável.

## Publicar uma nova versão

Cada mudança tem um commit, uma tag e uma release próprios. As notas em `app/releases.json` abastecem o aplicativo, o [histórico](CHANGELOG.md) e as próximas [releases](https://github.com/RaphaelTW/saldo_em_dia/releases).

1. Acrescente uma entrada no início do arquivo de novidades. Use uma versão maior, a data da mudança em São Paulo, um título curto e uma lista do que mudou para quem usa o aplicativo.
2. Rode `npm run versions:sync` para atualizar os arquivos de versão. Execute `npm test` e `npm run build`. O build confere se o histórico e as versões coincidem.
3. Revise as alterações e publique o commit na `main` com uma mensagem em português no formato Conventional Commits. Se houver mudanças no servidor, publique também a função do Supabase. Confira o site da Vercel.
4. No repositório local atualizado, com o GitHub CLI conectado como proprietário, execute `npm run release`. O comando confere o último commit, testa a aplicação e publica a tag e a release na conta conectada. Ele é manual e não usa contas de robô. Também é possível criar a release no GitHub, selecionando o commit correspondente como destino da nova tag.
5. Antes da próxima mudança, confira se a tag aponta para o commit correto e a release está pública.

## Licença

[MIT](LICENSE) · [RaphaelTW](https://github.com/RaphaelTW)

## Evolução da experiência e qualidade

- O tutorial Driver.js apresenta as telas no primeiro acesso da conta, após os avisos iniciais, e pode ser reaberto em Ajustes → Ver tutorial novamente ou no menu Ajuda. O menu de atalhos lista Alt + 1 a 5, Alt + B, Alt + N e Alt + H.
- A lixeira mantém até 500 receitas e despesas excluídas; restaurar recupera um lançamento avulso, sem reativar séries. A lixeira faz parte do backup. Remover definitivamente exige confirmação.
- A sessão expira após 15 minutos sem interação real; consultas automáticas não renovam o limite. O servidor verifica a validade independentemente da tela.
- Lembretes PWA são opcionais, em um aparelho de confiança por conta. O job das 09h (São Paulo) envia um aviso genérico quando há contas vencidas ainda não marcadas como pagas, ou contas a vencer hoje ou amanhã. O aviso distingue essas situações sem revelar nomes e valores. Depende de permissão do navegador e Web Push; no iPhone, instale o PWA. Não se garante entrega pontual por parte do navegador ou do sistema operacional. O job processa até 500 contas com lembretes por partição hexadecimal, com até 16 partições.
- A auditoria diária de permissões do banco confere RLS e privilégios de anon/authenticated sem consultar informações pessoais. Consulte o histórico de execução do Supabase Cron. As migrações de lembretes usam a URL do projeto dedicado; altere essa URL antes de aplicar em outro projeto.

### Configurar acesso pelo Google (opcional, gratuito)

O botão utiliza o símbolo oficial (arquivo `public/google-mark.png`) e segue as [diretrizes de identidade visual do Google](https://developers.google.com/identity/branding-guidelines).

1. No [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure um cliente OAuth do tipo Web e audiência externa. Use apenas os escopos de identidade, nunca Gmail API. Adicione a origem HTTPS oficial e o URI de retorno do provedor Supabase (mostrado em Authentication → Sign In / Providers → Google).
2. No Supabase, configure o Client ID e Client Secret no provedor Google. Permita exatamente `https://saldo-em-dia-raphaeltw.vercel.app/oauth` nas URLs de redirecionamento. Publique o cliente OAuth quando estiver pronto, conforme a configuração de consentimento.
3. Nas Edge Function Secrets do Supabase, defina `GOOGLE_OAUTH_ENABLED=true`. O botão é exibido somente quando ativado pelo servidor. O fluxo usa PKCE, código de uso único e cookie HttpOnly; somente uma identidade Gmail verificada pode criar a conta ou vinculá-la pelo endereço confirmado. O 2FA do aplicativo continua obrigatório quando ativo.
4. Teste com uma conta de demonstração autorizada. Para operações que exigem senha de segurança, usuários exclusivamente Google podem criá-la em Ajustes até cinco minutos após o login Google. A senha não é solicitada para acessar o painel.

### Configurar Cloudflare Turnstile Free

Crie um widget gerenciado em [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) e permita somente o hostname oficial. Não habilite produto pago nem vincule domínio novo.
Defina `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` nos segredos da Edge Function. Não coloque o segredo em variáveis VITE, no código do navegador ou no GitHub. A validação Siteverify exige sucesso, hostname e ação correspondentes; cada token é descartável. O CAPTCHA protege login, cadastro, recuperação, reenvio, início de login Google e exclusão de conta. O backend mantém os controles de tentativas existentes. Não habilite o CAPTCHA nativo de Auth sem adaptar também os envios de OTP (tokens são descartáveis).

O acesso Google e a verificação Turnstile ficam desativados enquanto as credenciais não forem configuradas. A aplicação não solicita acesso à caixa de e-mail. Verifique os limites gratuitos em [Supabase](https://supabase.com/pricing), [Vercel](https://vercel.com/docs/plans/hobby) e [Turnstile](https://developers.cloudflare.com/turnstile/plans/).

### Testes e automação

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run audit:a11y
npm audit --omit=dev --audit-level=high
```

Os testes Playwright usam a demonstração e respostas simuladas, sem criar contas ou utilizar dados reais. Testes unitários incluem recuperação, backup e restauração, bloqueio, lixeira, OAuth e CAPTCHA. Lighthouse verifica acessibilidade do login e demonstração; abaixo de 90% gera aviso para revisão. Relatórios locais não são publicados com o site. GitHub Actions executa CI, CodeQL e verificação horária de disponibilidade, com permissões mínimas. Dependabot abre propostas semanais de atualização para revisão humana. Os workflows de repositório público usam runners padrão gratuitos; não contratar runners pagos.

### Discord e GitHub

Com o acesso social habilitado por `GOOGLE_OAUTH_ENABLED=true`, o servidor consulta os provedores disponíveis no Supabase a cada minuto. Cadastre um aplicativo OAuth em [Discord](https://discord.com/developers/applications) e em [GitHub](https://github.com/settings/developers). Em cada um, use a URL de callback exibida pelo Supabase em Authentication → Providers. Insira o ID e o segredo diretamente no painel do respectivo provedor do Supabase e ative-o. Preserve a URL de retorno do site terminada em /oauth. Não publique segredos no repositório.

O Google continua restrito ao Gmail. Discord e GitHub exigem e-mail principal verificado. O endereço confirmado identifica a conta no Saldo em Dia. A verificação adicional de duas etapas permanece ativa. Os ícones de Discord e GitHub são do Simple Icons e pertencem às respectivas marcas.

### GitHub direto (v2.9.1)

Para evitar conflitos com e-mails secundários, registre o retorno do aplicativo OAuth GitHub em `https://saldo-em-dia-raphaeltw.vercel.app/oauth` e configure `SALDO_GITHUB_ID` e `SALDO_GITHUB_SECRET` nos segredos da função saldo-em-dia. Os dois valores juntos ativam o fluxo direto, que tem prioridade sobre o provedor GitHub do Supabase. Nunca coloque o segredo no Vite ou no Git. O fluxo usa state, PKCE e somente o e-mail principal verificado. Google e Discord continuam usando o retorno do Supabase.

## Visibilidade nos buscadores

A página pública [Conheça o Saldo em Dia](https://saldo-em-dia-raphaeltw.vercel.app/conheca.html) contém conteúdo HTML estático, título, descrição e dados estruturados. Somente a apresentação é indicada no [sitemap](https://saldo-em-dia-raphaeltw.vercel.app/sitemap.xml); a área de acesso e as rotas de autenticação continuam com `noindex`, sem alterações de segurança ou de permissões do banco.

Para solicitar a indexação, confirme a propriedade da URL no [Google Search Console](https://search.google.com/search-console) e no [Bing Webmaster Tools](https://www.bing.com/webmasters/), depois envie `https://saldo-em-dia-raphaeltw.vercel.app/sitemap.xml`. A verificação e o envio não garantem posição ou prazo de indexação.

### Facebook e LinkedIn

O código aceita ambos os provedores, mas os botões só aparecem quando o servidor confirma que estão habilitados. Antes da ativação pública, crie as aplicações nos portais oficiais, configure o retorno do Supabase, forneça a política em `https://saldo-em-dia-raphaeltw.vercel.app/privacidade.html` e cumpra as aprovações exigidas. Não habilite um provedor que esteja restrito a testadores. Configure os segredos somente em Authentication → Providers no Supabase.

O LinkedIn usa OpenID Connect (`linkedin_oidc`) e exige e-mail principal verificado pela API UserInfo. O Facebook não oferece confirmação explícita do endereço; portanto, requer que a pessoa já tenha uma conta confirmada e vincule o acesso em Ajustes → Perfil com senha e 2FA, se ativo. Não abre perfis por coincidência de e-mail. Nenhum provedor recebe lançamentos financeiros.

## Publicidade opcional (preparação)

O portal público de informações e publicidade é separado da área financeira. O build padrão preserva o aplicativo atual, sem anúncios. O build `npm run build:marketing` gera somente o portal em `dist-marketing/`. A publicidade está desligada por padrão e depende de consentimento, aprovação e hospedagem compatível. Para homologação da Cloudflare Pages e configuração do Google AdSense, consulte [o plano de monetização e migração](hosting/MONETIZACAO.md). Não altere o ambiente de produção antes dos testes de corte.
