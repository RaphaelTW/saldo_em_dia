# Saldo em Dia

Controle financeiro pessoal em português para organizar despesas, acompanhar vencimentos e consultar o que já foi pago. Funciona no celular e no computador, com temas claro e escuro.

## Acesso

A interface em React e Vite roda na Vercel. O PostgreSQL, o Vault, a função de servidor e o serviço de confirmação ficam no Supabase. O acesso funciona com e-mail e senha, sem depender da conta do ChatGPT. O código do repositório é público. Os dados de cada conta ficam separados.

1. Selecione **Criar conta** e informe o e-mail. Escolha uma senha com 12 caracteres ou mais, incluindo maiúscula, minúscula, número e símbolo. O limite do bcrypt é de 72 bytes.
2. No modo pessoal, abra o link do Supabase no mesmo navegador em que iniciou o cadastro. Copie os seis dígitos exibidos e cole na tela de confirmação. Com um remetente Brevo configurado, os seis dígitos chegam diretamente na mensagem.
3. Guarde o código de reserva em lugar seguro e entre com seu e-mail e senha. Uma conta pendente não pode abrir despesas.
4. Se esquecer a senha, abra **Esqueci minha senha**, informe o e-mail e repita a verificação. Defina uma senha diferente. A troca encerra as sessões e gera outro código de reserva.

O prazo da confirmação é de 10 minutos. Aguarde pelo menos um minuto entre envios. Após três erros de login, o servidor bloqueia a conta por 10 minutos. Nesse período, o código de e-mail correto e a nova senha permitem voltar a entrar. Um código incorreto durante esse bloqueio soma 10 minutos ao tempo restante e suspende novas tentativas até o fim. Fora desse período, três erros de código bloqueiam o acesso por 10 minutos.

## Como usar

Toque no número da versão ao lado do nome do aplicativo no login ou do título da página no painel. O [histórico de novidades](https://saldo-em-dia-raphaeltw.vercel.app/#novidades) mostra a versão atual e as mudanças anteriores. Você também pode ler o [histórico no GitHub](CHANGELOG.md).

1. Escolha o mês e toque em **Nova despesa**. Informe o nome da conta, a data, a categoria e o valor total.
2. Ative **Repetir todo mês** para uma conta recorrente. Defina um último mês ou deixe **Sem término**.
3. Para uma conta compartilhada, ative **Dividir despesa** e informe o número de pessoas. Só a sua parte entra no resumo.
4. Marque a caixa de pagamento ao quitar a conta. Isso atualiza o registro e os totais. O aplicativo não realiza transações.

| Exemplo fictício | Opção | O que acontece no mês seguinte |
| --- | --- | --- |
| Fatura do cartão no dia 10 | Valor variável | O dia se repete e o valor fica em branco. |
| Curso de R$ 135,90 no dia 18 | Valor fixo | A mensalidade reaparece com o mesmo valor, pendente. |

Toque em **A preencher** para registrar o valor daquele mês e, se desejar, marcar a conta como paga. Valores desconhecidos ficam fora das somas. O painel sinaliza os totais parciais e oferece um filtro para conferir as contas sem valor.

Um vencimento no dia 31 passa para o último dia nos meses mais curtos. No mês seguinte, volta ao dia 31 quando possível. A edição comum muda apenas o mês selecionado. **Editar recorrência** permite atualizar as próximas previsões. Ao encerrar uma série, os pagamentos futuros e as edições manuais são preservados.

O calendário inicial vai de dezembro de 2026 a dezembro de 2027. Use o seletor para adicionar meses. A opção **Duplicar mês** evita repetir uma conta que já pertence à mesma série.

Toque em **Total do mês**, **Pago** ou **Pendente** para abrir as despesas correspondentes. O olho no cartão principal permite ocultar os valores. No computador, o botão de três linhas abre e fecha o menu lateral. No celular, use as cinco abas na parte de baixo da tela. A ajuda, o tema e a conta ficam no alto.

Em **Apoiar** no rodapé, a doação voluntária usa o mesmo [QR Code do Cyclop Guardian](https://github.com/RaphaelTW/cyclop-guardian/blob/main/assets/images/donation-pix.svg) e sua chave Pix pública. A cópia só ocorre por clique ou toque. O aplicativo não processa pagamentos nem registra transações. Se adaptar o projeto, troque ou remova tanto a chave quanto o QR Code e confira o destinatário.

## Instalação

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

## Privacidade

Registre apenas descrições simples e valores. Não guarde cartões, documentos nem dados bancários. Os arquivos exportados ficam sem senha. A demonstração usa dados fictícios e perde alterações ao recarregar.

## Publicar uma nova versão

Cada mudança tem um commit, uma tag e uma release próprios. As notas em `app/releases.json` abastecem o aplicativo, o [histórico](CHANGELOG.md) e as próximas [releases](https://github.com/RaphaelTW/saldo_em_dia/releases).

1. Acrescente uma entrada no início do arquivo de novidades. Use uma versão maior, a data da mudança em São Paulo, um título curto e uma lista do que mudou para quem usa o aplicativo.
2. Rode `npm run versions:sync` para atualizar os arquivos de versão. Execute `npm test` e `npm run build`. O build confere se o histórico e as versões coincidem.
3. Revise as alterações e publique o commit na `main` com uma mensagem em português no formato Conventional Commits. Se houver mudanças no servidor, publique também a função do Supabase. Confira o site da Vercel.
4. No repositório local atualizado, com o GitHub CLI conectado como proprietário, execute `npm run release`. O comando confere o último commit, testa a aplicação e publica a tag e a release na conta conectada. Ele é manual e não usa contas de robô. Também é possível criar a release no GitHub, selecionando o commit correspondente como destino da nova tag.
5. Antes da próxima mudança, confira se a tag aponta para o commit correto e a release está pública.

## Licença

[MIT](LICENSE) · [RaphaelTW](https://github.com/RaphaelTW)
