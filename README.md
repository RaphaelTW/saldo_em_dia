# Saldo em Dia

Controle financeiro pessoal em português para organizar despesas, acompanhar vencimentos e consultar o que já foi pago. Funciona no celular e no computador, com temas claro e escuro.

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

Abra [a aplicação local](http://127.0.0.1:5173). Em desenvolvimento, o provedor de identidade é simulado no computador. A opção **Ver demonstração** usa lançamentos fictícios descartados ao recarregar. O primeiro acesso pessoal permite definir uma senha local.

O comando `npm run setup` cria chaves de desenvolvimento em `.dev.vars` e aplica as migrações ao D1 local. Ele mantém as chaves existentes. Guarde esse arquivo fora do Git. Perder a chave de dados impede a leitura dos registros cifrados.

### Validação

```sh
npm run typecheck
npm test
npm run build
npm run test:production
```

Os testes usam um D1 temporário e simulam o envio de notificações. Para alterar o esquema, edite `db/schema.ts`, execute `npm run db:generate`, confira o SQL e aplique as novas migrações com `npm run db:migrate`.

## Hospedagem e privacidade

Esta versão inclui a aplicação e o esquema do banco. Cada instalação precisa de banco, identidade e chaves próprios. Para hospedagem, configure o vínculo D1 `DB`, aplique as migrações e use um gerenciador de segredos para `LUME_DATA_KEY` (32 bytes aleatórios em Base64), `LUME_VAPID_PRIVATE` e `LUME_VAPID_PUBLIC` (par VAPID P-256).

Em produção, a API fica fechada por padrão. O modelo de identidade pressupõe um gateway compatível com ChatGPT Sites que autentique o visitante, remova os cabeçalhos de identidade enviados pelo cliente e forneça a identidade verificada ao Worker. Só habilite `TRUST_SITES_IDENTITY=1` se a origem estiver restrita a esse gateway. Em outra plataforma, substitua o adaptador em `app/chatgpt-auth.ts` e valide a sessão no servidor antes de liberar as rotas privadas.

- A senha adicional exige 12 caracteres, letras maiúsculas e minúsculas, número e símbolo. O armazenamento usa bcrypt com custo 11.
- Três tentativas inválidas de senha ou código bloqueiam o acesso por dez minutos. O contador fica no banco.
- A recuperação aceita um código de seis dígitos por notificação em aparelho autorizado, um autenticador previamente configurado ou um código de reserva de uso único.
- Os lançamentos são cifrados com AES-256-GCM. O servidor os decifra para atender a solicitações autorizadas. Os arquivos exportados não têm senha.

Use descrições simples. Não registre documentos, senhas, números de cartão ou dados bancários.

## Licença

[MIT](LICENSE) · [RaphaelTW](https://github.com/RaphaelTW)

O plugin de desenvolvimento em `scripts/vite` preserva a [licença original](scripts/vite/sites-vite-plugin.LICENSE).
