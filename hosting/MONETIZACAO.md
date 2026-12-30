# Monetização do Saldo em Dia

## Estado inicial e decisão
- A produção atual continua intacta na Vercel Hobby: não ativar publicidade nem contratar plano.
- Cloudflare Pages Free é a opção proposta (ativos estáticos gratuitos, Functions compartilham a franquia de 100 mil solicitações por dia do Workers Free). Confira os termos e a cota no painel antes do corte.
- Dois projetos e duas origens diferentes: aplicativo privado (dist/) e portal público (dist-marketing/). O portal não contém API, JavaScript financeiro, cookies de sessão, service worker ou dados de conta. Não é hospedado no mesmo endereço do aplicativo.
- Nenhum anúncio é exibido no login, confirmação, OAuth, demonstração, formulários, PWA ou dashboard. Banner único no fluxo do portal, após conteúdo editorial. Não usar anúncios automáticos, fixos, intersticiais, vídeos, pop-ups ou recarga por tempo/login. Não adicionar botão X manipulando o bloco Google. A preferência de consentimento/rejeição persiste por até 180 dias, sem perda de acesso. Revogação por formulário independente, sem manipular o bloco do Google. A versão 2 invalida autorizações anteriores, mas respeita rejeições v1.
- Fora do Brasil ou quando a região é desconhecida, não fazer chamadas publicitárias. Uma futura expansão exige avaliar requisitos locais, inclusive CMP certificada pelo Google onde aplicável.

## Hospedagem em homologação (sem trocar a URL atual)
1. Criar dois projetos gratuitos em Cloudflare Pages conectados a este repositório. Não contratar serviços ou adicionar pagamento. Aplicativo: build `npm run build:cloudflare-app`, saída `dist`. Portal: build `npm run build:marketing`, saída `dist-marketing`. Node 22+.
2. No portal, configurar `ADS_ORIGIN` com a origem pública exata (HTTPS, sem barra final); `APP_ORIGIN` com o endereço do aplicativo; manter `ADS_ENABLED=false` e demais chaves de ativação ausentes. Em previews diferentes da origem configurada não há anúncios nem indexação. Não usar domínio que compartilha cookies de sessão.
3. No aplicativo, configurar `APP_ORIGIN` com a origem privada exata. O proxy /api/lume aponta para a função existente. O proxy não está disponível quando a origem não coincide. Não trocar a origem do Supabase ainda; em homologação, usar dados e respostas fictícias ou um backend de testes autorizado.
4. Revisar headers, OAuth, CAPTCHA, cookies HttpOnly/Secure, rotas, exportações, e-mails, lembretes e PWA. O Worker usa a mesma CSP que a Vercel, não adiciona domínios do Google AdSense. Validar `Set-Cookie`, POST com Origin e x-lume, rate limit e Cache-Control privado. Testar a faixa de backup/importação e erros de rede. Uma cota esgotada deve falhar fechada, não entregar uma página financeira pública.

## Corte futuro do aplicativo — exige coordenação
- Reservar os endereços gratuitos e confirmar se o AdSense aceita o domínio público; AdSense aceita subdomínios que constam da Public Suffix List, mas a aprovação do site depende do Google.
- Atualizar `SALDO_ORIGIN` e URLs de redirecionamento autorizadas do Supabase, Turnstile (host da nova origem), OAuth Google/Discord/GitHub/Facebook/LinkedIn, GitHub direto, e-mails de confirmação e recuperação e configuração dos lembretes. Atualizar links canônicos, Open Graph, sitemap, README, políticas, Search Console, Bing e verificações dos provedores. O app antigo possui URL fixa em diversos arquivos; auditar todas as referências antes do corte.
- Não migrar o banco nem copiar credenciais. Cookies __Host-saldo são específicos do host: será necessário entrar novamente; PWA instalada antiga e links de verificação em andamento podem exigir reinstalação/reenvio.
- Testar o novo aplicativo com conta de teste autorizada, então redirecionar a origem antiga após validação. Não alterar o site atual nem desativar Vercel antes do aceite dos testes. Guardar possibilidade de rollback, mantendo configuração anterior até o fim da transição. Não ativar monetização enquanto o hospedador comercial não estiver confirmado.

## Conta Google AdSense e verificação
1. A inscrição gratuita para sites foi concluída na conta AdSense já existente (YouTube). Não criar duplicada. O proprietário deve confirmar informações legais, de pagamento, tributárias e verificação quando solicitadas. Nenhum site foi adicionado ainda.
2. Adicionar a URL do portal público na seção Sites, verificar elegibilidade e propriedade. Criar um bloco Display responsivo manual; desativar Auto ads, âncoras/vinhetas e personalização de anúncios em configurações de veiculação. A conta deve aplicar não personalização também no painel do Google, além do sinal no código.
3. Configurar `ADS_PUBLISHER_ID=pub-<16 dígitos reais>` (sem ca-) e `ADS_SLOT_ID=<ID real da unidade>`. Nenhuma chave falsa em produção. O Worker responde /ads.txt com o ID legítimo somente na origem configurada. Verificar a resposta text/plain, sem redirect/HTML; inserir a entrada indicada pelo próprio AdSense se os detalhes forem diferentes.
4. Publicar canal privado real de atendimento aos titulares em `PRIVACY_CONTACT_EMAIL`, validar termos e política com o controlador, inclusive retenção, parceiros, transferências internacionais e contato. Revisar a configuração de consentimento/território, requisitos do Google, e validar políticas antes de ativar.
5. Solicitar revisão do site no painel e aguardar Ready/aprovado. Adicionar conteúdo editorial original conforme necessário; não há promessa de aprovação.
6. Só após aprovação, testes reais e hospedagem comercial confirmada, configurar `ADS_APPROVED=true`, `COMMERCIAL_HOSTING_CONFIRMED=true`, `ADS_POLICY_REVIEWED=true` (confirmação da política publicada, canal de contato privado, consentimento, retenção, transferências, anúncios não personalizados e Auto ads desativados no painel), `ADS_ENABLED=true` no portal público. Para desligar, definir `ADS_ENABLED=false`. Nenhum anúncio é requisitado sem consentimento expresso, sem BR ou em URL divergente.

## Testes
- `npm run versions:sync`, `npm test`, `npm run build`, `npm run build:marketing`, `npm run build:cloudflare-app`.
- Testar mobile 360/390 px, tablet 768 px e desktop 1440 px, os temas claro/escuro, sem sobreposição e sem rede publicitária antes de aceitar, pós-rejeição ou em páginas de conta.
- Testar comportamento do bloco sem preenchimento e bloqueadores, com conteúdo acessível. Não clicar em anúncios reais, não gerar impressões artificiais.
- Validar o CSP durante a homologação com a configuração oficial Google; a política de nonce recomendada pelo Google exige permissões de script mais amplas e só existe no portal isolado após consentimento. A CSP privada permanece restrita.

## Fontes
- https://vercel.com/legal/terms
- https://developers.cloudflare.com/pages/functions/pricing/
- https://developers.cloudflare.com/pages/functions/advanced-mode/
- https://support.google.com/adsense/answer/1346295
- https://support.google.com/adsense/answer/1354736
- https://support.google.com/adsense/answer/9042142
- https://support.google.com/adsense/answer/16283098
- https://support.google.com/adsense/answer/9956024
- https://support.google.com/adsense/answer/10762946
- https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-guia-orientativo-cookies-e-protecao-de-dados-pessoais
