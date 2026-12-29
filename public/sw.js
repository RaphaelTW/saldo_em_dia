// Instalação do aplicativo sem cache de páginas ou informações privadas.
// As requisições seguem pela rede; apenas uma página pública genérica aparece sem conexão.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(fetch(event.request, { cache: "no-store" }).catch(() => new Response(
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Saldo em Dia</title><body><main><h1>Sem conexão</h1><p>Conecte-se à internet para acessar suas despesas em segurança.</p><a href="/">Tentar novamente</a></main></body></html>',
    {status: 503, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'"}}
  )));
});
// Sem cache offline de telas ou dados privados.
self.addEventListener("push", (event) => {
  const code = event.data?.text();
  if (code === "saldo-due-v1") {
    event.waitUntil(self.registration.showNotification("Saldo em Dia", {body:"Há despesas com vencimento próximo. Abra o aplicativo para conferir.",icon:"/icon-192.png",tag:"saldo-due"}));
    return;
  }
  const reminder = /^saldo-due-v2:([1-7])$/.exec(code || "");
  if (reminder) {
    const flags = Number(reminder[1]);
    const messages = [];
    if (flags & 1) messages.push("Há contas que vencem hoje.");
    if (flags & 2) messages.push("Há contas vencidas ainda não marcadas como pagas.");
    if (flags & 4) messages.push("Há contas que vencem amanhã.");
    event.waitUntil(self.registration.showNotification("Saldo em Dia", {body:messages.join(" ")+" Abra o aplicativo para conferir.",icon:"/icon-192.png",tag:"saldo-due"}));
    return;
  }
  if (!/^\d{6}$/.test(code || "")) return;
  event.waitUntil(
    self.registration.showNotification("Recuperação do Saldo em Dia", {
      body: "Seu código é " + code + ". Válido por 10 minutos. Não compartilhe.",
      icon: "/icon-192.png",
      tag: "lume-recovery",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((w) => (w.length ? w[0].focus() : clients.openWindow("/"))),
  );
});
