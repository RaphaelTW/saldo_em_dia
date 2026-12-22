# Saldo em Dia

Controle financeiro pessoal em português para organizar despesas, acompanhar vencimentos e consultar o que já foi pago. Funciona no celular e no computador, com temas claro e escuro.

## Cadastro e recuperação

Após entrar com o ChatGPT, você verá a tela de login do Saldo em Dia. No primeiro acesso, selecione **Criar conta** abaixo de **Entrar**, informe seu e-mail e escolha uma senha. A conta fica inativa até você digitar o código de seis dígitos recebido por e-mail. É possível corrigir o endereço enquanto a confirmação estiver pendente. Guarde o código de reserva em local seguro. Para entrar, use o e-mail confirmado e a senha na mesma conta do ChatGPT.

Em **Esqueci minha senha**, você recebe um código no endereço confirmado. Cole os seis dígitos, escolha uma nova senha e confirme-a. A troca encerra as sessões anteriores e gera um novo código de reserva. O código de e-mail vale por 10 minutos e um novo envio substitui o anterior. Aguarde um minuto entre envios.

### Como funciona o bloqueio

- Ao terceiro erro de login, o servidor bloqueia a conta por 10 minutos. A tela mostra o tempo restante mesmo se você atualizar a página.
- Se o e-mail já estiver confirmado, use **Esqueci minha senha** durante esse período. O acesso é liberado assim que você confirma o código e define uma senha diferente da anterior. Entre com a nova senha.
- Durante esse bloqueio, um código de recuperação incorreto acrescenta 10 minutos ao prazo e suspende novas tentativas até o fim da contagem. Se faltavam 7 minutos, passam a faltar 17. Códigos expirados não ampliam o prazo.
- Fora do bloqueio de login, três erros de código bloqueiam a conta por 10 minutos. Aguarde o contador chegar a zero antes de tentar novamente.

**Já usava a versão 1.0.0?** Entre com a senha atual e abra **Ajustes → Acesso e recuperação → Vincular e-mail**. Informe o e-mail e a senha atual, depois digite o código recebido. As despesas são preservadas. Antes desse vínculo, a recuperação usa o código de reserva, o autenticador ou um dispositivo autorizado previamente.

## Como habilitar os e-mails

A entrega usa a [API de e-mails transacionais da Brevo](https://developers.brevo.com/reference/send-transac-email). Para habilitar cadastros, [verifique um remetente](https://app.brevo.com/senders) e [gere uma chave de API](https://app.brevo.com/settings/keys/api) exclusiva para o projeto. Escolha uma das configurações a seguir.

- **Segredos do servidor**. Defina `MAIL_FROM` com o endereço verificado e `BREVO_API_KEY` com a chave de API. Esta configuração tem precedência e desativa a edição no painel.
- **Configuração pelo proprietário**. Defina apenas `MAIL_ADMIN_EMAIL` entre as variáveis de envio, com o e-mail da identidade autenticada do responsável pela instalação. Use **Configurar envio de e-mails** na tela de cadastro ou em **Ajustes**. O botão **Enviar teste e salvar** envia uma mensagem para o e-mail do proprietário. Se a Brevo aceitar a solicitação, o servidor salva o remetente e a chave cifrados no D1. Confira a caixa de entrada e a pasta de spam antes de usar o serviço.

Guarde as variáveis no gerenciador de segredos do ambiente. Em desenvolvimento use apenas `.dev.vars` com chaves de teste. Não inclua chaves em código, logs ou conversas. Sem remetente, novos cadastros ficam indisponíveis e a demonstração continua funcionando. Uma falha de envio mantém a conta nova inativa e permite pedir outro código.

O servidor armazena o endereço cifrado e mantém apenas um verificador HMAC para cada desafio de e-mail. O código é vinculado à pessoa, ao endereço e à finalidade. Na recuperação, o destinatário sempre vem do registro confirmado. A Brevo recebe o destinatário e o conteúdo da mensagem, sem acesso às despesas ou à senha.

## Como usar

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

## Relatórios e exportação

O painel inclui totais pagos e pendentes, divisão por categoria e resumo mensal. A tabela permite pesquisa, filtros e ordenação. Exporte a seleção atual, um mês completo ou o histórico em Excel, CSV ou JSON. Os campos de valor ainda desconhecidos ficam vazios na planilha e no CSV, e recebem `null` no JSON.

## Desenvolvimento local

Use Node.js 22.13 ou superior e npm. A aplicação usa React, TypeScript, Vinext, Puppertino, Cloudflare Workers, D1 e Drizzle.

```sh
git clone https://github.com/RaphaelTW/saldo_em_dia.git
cd saldo_em_dia
npm ci
npm run setup
npm run dev
```

Abra [a aplicação local](http://127.0.0.1:5173). Em desenvolvimento, o provedor de identidade é simulado no computador. A opção **Ver demonstração** usa lançamentos fictícios descartados ao recarregar. Para cadastrar usuários no ambiente local, configure o remetente e reinicie o servidor de desenvolvimento.

O comando `npm run setup` cria chaves de desenvolvimento em `.dev.vars` e aplica as migrações ao D1 local. Ele mantém as chaves existentes. Guarde esse arquivo fora do Git. Perder a chave de dados impede a leitura dos registros cifrados.

### Validação

```sh
npm run typecheck
npm test
npm run build
npm run test:production
```

Os testes usam um D1 temporário e simulam a entrega de e-mails e notificações, sem envio real. Para alterar o esquema, edite `db/schema.ts`, execute `npm run db:generate`, confira o SQL e aplique as novas migrações com `npm run db:migrate`.

## Hospedagem e privacidade

Esta versão inclui a aplicação e o esquema do banco. Cada instalação precisa de banco, identidade e chaves próprios. Para hospedagem, configure o vínculo D1 `DB`, aplique as migrações e use um gerenciador de segredos para `LUME_DATA_KEY` (32 bytes aleatórios em Base64), `LUME_VAPID_PRIVATE` e `LUME_VAPID_PUBLIC` (par VAPID P-256).

Em produção, a API fica fechada por padrão. O modelo de identidade pressupõe um gateway compatível com ChatGPT Sites que autentique o visitante, remova os cabeçalhos de identidade enviados pelo cliente e forneça a identidade verificada ao Worker. Só habilite `TRUST_SITES_IDENTITY=1` se a origem estiver restrita a esse gateway. Em outra plataforma, substitua o adaptador em `app/chatgpt-auth.ts` e valide a sessão no servidor antes de liberar as rotas privadas.

- A senha adicional exige 12 caracteres, letras maiúsculas e minúsculas, número e símbolo. O armazenamento usa bcrypt com custo 11.
- O banco mantém os contadores de senha e de código separados. O bloqueio invalida as sessões anteriores.
- Fora do bloqueio, a recuperação também aceita um código por notificação em aparelho autorizado, um autenticador previamente configurado ou um código de reserva de uso único.
- Os lançamentos são cifrados com AES-256-GCM. O servidor os decifra para atender a solicitações autorizadas. Os arquivos exportados não têm senha.

Use descrições simples. Não registre documentos, senhas, números de cartão ou dados bancários.

## Licença

[MIT](LICENSE) · [RaphaelTW](https://github.com/RaphaelTW)

O plugin de desenvolvimento em `scripts/vite` preserva a [licença original](scripts/vite/sites-vite-plugin.LICENSE).
