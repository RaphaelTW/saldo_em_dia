# Saldo em Dia

## Mensagens e novidades

Escreva para quem usa o aplicativo, em português do Brasil. Em caso de erro, indique o que falta e como corrigir. Em caso de sucesso, diga o que aconteceu. Preserve a privacidade da conta e oculte detalhes internos dos serviços.

## Publicação

- Separe cada mudança em um commit profissional com assunto no formato Conventional Commits, em português, e uma versão própria.
- Antes de cada commit, adicione uma entrada no início de `app/releases.json` com a data de São Paulo, título e novidades em linguagem simples. Execute `npm run versions:sync`, `npm test` e `npm run build`.
- Publique uma tag `vX.Y.Z` e uma release para cada commit da `main`. Use o mesmo título e as mesmas notas do aplicativo. Confira o destino da tag, a autoria e o site publicado antes de iniciar a próxima versão.
- Mantenha a autoria na conta do proprietário. Não reescreva o histórico nem mova tags publicadas.
- Consulte o fluxo de publicação no README. Use somente recursos gratuitos. Nunca publique senhas, códigos de acesso, segredos ou dados financeiros reais.
