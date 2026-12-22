// Sem cache offline de telas ou dados privados.
self.addEventListener("push", (event) => {
  const code = event.data?.text();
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
