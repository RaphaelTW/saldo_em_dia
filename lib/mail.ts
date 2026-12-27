import { z } from "zod";

const address = z.string().trim().max(254).email().toLowerCase();
export function emailAddress(value: unknown) {
  const parsed = address.safeParse(value);
  return parsed.success ? parsed.data : "";
}
export function maskEmail(value: string) {
  const [local, domain] = value.split("@");
  return local.slice(0, 1) + "•••@" + domain;
}
export type Sender = { from: string; key: string };
export function senderFrom(from: unknown, key: unknown): Sender | null {
  const email = emailAddress(from);
  if (!email || typeof key !== "string" || !/^[!-~]{12,1024}$/.test(key.trim())) return null;
  return { from: email, key: key.trim() };
}

type MailKind = "activate" | "recover" | "delete" | "setup";
const titles: Record<MailKind, string> = {
  activate: "Confirme seu e-mail",
  recover: "Redefina sua senha",
  delete: "Confirme a exclusão da sua conta",
  setup: "Teste de envio",
};

// O destino da API e o conteúdo são fixos. Não encaminhe cabeçalhos,
// respostas da Brevo, mensagens de erro do provedor ou códigos para o cliente.
export async function sendMail(sender: Sender, to: string, kind: MailKind, code?: string) {
  const title = titles[kind];
  const test = kind === "setup";
  if (!test && !code?.match(/^\d{6}$/)) throw new Error("Código ausente");
  const message = test
    ? "Esta mensagem confirma o envio de e-mails pelo Saldo em Dia. Nenhuma senha foi alterada."
    : kind === "recover"
      ? "Use este código no Saldo em Dia para criar uma nova senha."
      : kind === "delete"
      ? "Use este código somente se quiser excluir definitivamente sua conta do Saldo em Dia. Receber esta mensagem não exclui nada."
      : "Digite este código no Saldo em Dia para confirmar seu endereço de e-mail.";
  const safety =
    "O código vale por 10 minutos e só pode ser usado uma vez. Não o compartilhe. Se você não fez este pedido, ignore esta mensagem.";
  const textContent = [title, message, ...(test ? [] : [code, safety])].join("\n\n");
  const htmlContent = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f5f3ff;font-family:Arial,sans-serif;color:#24183e;padding:32px 12px">
    <div style="max-width:440px;margin:auto;border-radius:22px;background:white;padding:28px">
      <strong style="color:#6937d9;font-size:18px">Saldo em Dia</strong>
      <h1 style="font-size:24px;letter-spacing:-.5px">${title}</h1>
      <p style="line-height:1.5">${message}</p>
      ${
        test
          ? ""
          : `<p style="margin:24px 0;background:#f3efff;color:#5424be;padding:18px;text-align:center;border-radius:14px;letter-spacing:6px;font-size:30px"><strong>${code}</strong></p>
      <p style="color:#564d69;font-size:14px;line-height:1.65">${safety}</p>`
      }
    </div></body></html>`;
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
    headers: { "api-key": sender.key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: sender.from, name: "Saldo em Dia" },
      to: [{ email: to }],
      subject: title + " • Saldo em Dia",
      textContent,
      htmlContent,
    }),
  });
  if (!response.ok) throw new Error("Falha no envio");
  const result = (await response.json()) as { messageId?: string };
  if (!result.messageId) throw new Error("Envio não confirmado");
}
