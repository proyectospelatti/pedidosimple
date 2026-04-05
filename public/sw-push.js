self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const title = String(payload?.title || "Nuevo pedido");
  const body = String(payload?.body || "Tienes un pedido nuevo.");
  const data = payload?.data || {};

  const options = {
    body,
    icon: "/favicon.ico",
    badge: "/favicon.ico",
    tag: String(payload?.tag || `pedido_push_${data?.pedidoId || Date.now()}`),
    renotify: true,
    data,
  };

  event.waitUntil((async () => {
    const windowClients = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const hasVisibleClient = windowClients.some((client) => client.visibilityState === "visible");
    if (hasVisibleClient) return;
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = String(event.notification?.data?.url || "/");

  event.waitUntil((async () => {
    const windowClients = await clients.matchAll({ type: "window", includeUncontrolled: true });

    for (const client of windowClients) {
      const clientUrl = client.url || "";
      if (clientUrl.includes(self.location.origin) && "focus" in client) {
        try {
          if ("navigate" in client) {
            await client.navigate(targetUrl);
          }
        } catch {
          // ignore navigate errors
        }
        return client.focus();
      }
    }

    if (clients.openWindow) {
      return clients.openWindow(targetUrl);
    }
    return undefined;
  })());
});
