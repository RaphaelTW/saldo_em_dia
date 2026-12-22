import { createHash } from "node:crypto";
import { emailAddress, sendMail, senderFrom } from "./mail.ts";
export interface Mail {
  viaLink: boolean;
  send(to: string, kind: "activate" | "recover", code: string, verifier: string): Promise<void>;
  exchange(code: string, verifier: string): Promise<string>;
}
export function delivery(url: string, key: string, origin: string, from: string, apiKey: string): Mail {
  const sender = senderFrom(from, apiKey);
  const post = async (path: string, body: object) => {
    const response = await fetch(url + "/auth/v1/" + path, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Operação de e-mail indisponível");
    return response;
  };
  return {
    viaLink: !sender,
    async send(to, kind, code, verifier) {
      if (sender) return sendMail(sender, to, kind, code);
      await post("otp?redirect_to=" + encodeURIComponent(origin + "/confirmar"), {
        email: to,
        create_user: true,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        code_challenge_method: "s256",
      });
    },
    async exchange(code, verifier) {
      if (sender || !verifier || !/^[a-zA-Z0-9_-]{16,200}$/.test(code)) return "";
      const res = await post("token?grant_type=pkce", { auth_code: code, code_verifier: verifier });
      const auth = await res.json();
      if (!auth.user?.email_confirmed_at || !auth.access_token) return "";
      // O token temporário do Auth nunca sai do servidor.
      await fetch(url + "/auth/v1/logout?scope=local", {
        method: "POST",
        headers: { apikey: key, authorization: "Bearer " + auth.access_token },
        signal: AbortSignal.timeout(3500),
        redirect: "error",
      }).catch(() => {});
      return emailAddress(auth.user.email);
    },
  };
}
