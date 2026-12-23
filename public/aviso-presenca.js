// Mostra o aviso no celular mesmo com o site fechado.
self.addEventListener("push", (evento) => {
  let a = {};
  try { a = evento.data.json(); } catch {}
  evento.waitUntil(
    self.registration.showNotification(a.titulo || "Rede Esperançar", { body: a.texto || "", icon: "/icone-512.png", badge: "/icone-192.png", tag: "presenca", data: { link: a.link || "/aluno" } })
  );
});
self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data.link, self.location.origin);
  if (destino.origin !== self.location.origin) return;
  evento.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (janelas) => {
      const aberta = janelas.find((j) => "navigate" in j);
      if (aberta) {
        try { await aberta.navigate(destino.href); return await aberta.focus(); } catch {}
      }
      return self.clients.openWindow(destino.href);
    })
  );
});
