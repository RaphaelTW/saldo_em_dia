# Histórico de versões

## [1.1.0] — 22 de dezembro de 2026

- Migração para Vercel e Supabase com PostgreSQL e função de servidor.
- Identificação por e-mail e sessão independente de provedores de hospedagem.
- Confirmação por link no modo pessoal e envio direto de código quando a Brevo está configurada.

- Telas separadas para entrar e criar conta, com acesso à recuperação de senha pelo login.
- Desbloqueio antecipado por e-mail após três erros de login. Um código errado durante o bloqueio soma dez minutos ao tempo restante.
- Ativação obrigatória por e-mail antes do primeiro login e recuperação com código de seis dígitos.
- E-mail cifrado, códigos de uso único com validade de dez minutos e limite de reenvio.
- Verificação de identidade e limitação de envios no servidor.

## [1.0.0] — 22 de dezembro de 2026

Primeira versão pública do Saldo em Dia.

- Cadastro, edição, exclusão, divisão e pagamento de despesas mensais.
- Recorrências com valor fixo ou variável e ajuste do vencimento em meses curtos.
- Edição de uma ocorrência ou das próximas previsões, com preservação de pagamentos e alterações manuais.
- Resumos por mês e categoria, pesquisa, filtros e exportação em Excel, CSV e JSON.
- Interface em português com temas claro e escuro e navegação móvel.
- Acesso pessoal, recuperação de senha e bloqueio temporário por tentativas inválidas.
- Configuração local com banco separado, chaves de desenvolvimento e testes automatizados.

[1.0.0]: https://github.com/RaphaelTW/saldo_em_dia/releases/tag/v1.0.0
