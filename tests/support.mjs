import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

export async function migrate(db) {
  const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
  for (const { tag } of journal.entries) {
    const statements = readFileSync("drizzle/" + tag + ".sql", "utf8").split("--> statement-breakpoint");
    for (const sql of statements) if (sql.trim()) await db.prepare(sql.trim()).run();
  }
}

// Captura em memória. Nenhuma conexão é aberta com o serviço real.
export function mailbox() {
  const sent = [];
  return {
    sent,
    reject: false,
    async receive(req) {
      assert.equal(req.url, "https://api.brevo.com/v3/smtp/email");
      assert.equal(req.method, "POST");
      assert.equal(req.headers.get("api-key"), "local-dummy-key");
      const body = await req.json();
      assert.equal(body.sender.email, "remetente@example.invalid");
      assert.equal(body.to.length, 1);
      const code = body.textContent.match(/\b[0-9]{6}\b/)?.[0];
      if (!body.subject.startsWith("Teste")) {
        assert.ok(code);
        assert.ok(body.htmlContent.includes(code));
        assert.ok(!body.subject.includes(code));
      }
      if (this.reject) return Response.json({ error: "internal provider error" }, { status: 400 });
      sent.push({ email: body.to[0].email, code, subject: body.subject });
      return Response.json({ messageId: "<id@example.invalid>" }, { status: 201 });
    },
  };
}
