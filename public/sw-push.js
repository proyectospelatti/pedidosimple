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
  const pedidoId = String(data?.pedidoId || "");

  // No mostrar notificaciones de pedidos entregados/rechazados
  if (body.includes("entregado") || body.includes("rechazado")) {
    return;
  }

  const options = {
    body,
    icon: "/pedidosimple-icon.png",
    badge: "/pedidosimple-icon.png",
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

const APP_SHELL_CACHE = "pedidosimple-shell-v3";
const APP_ASSETS_CACHE = "pedidosimple-assets-v3";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_SHELL_CACHE);
    // La navegacion offline no debe depender de que todos los recursos visuales existan.
    await cache.add(new Request("/", { cache: "reload" }));
    await Promise.allSettled([
      cache.add("/pedidosimple-icon.png"),
      cache.add("/pedidosimple-wordmark.png"),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response?.ok) {
          const cache = await caches.open(APP_SHELL_CACHE);
          cache.put("/", response.clone());
        }
        return response;
      } catch {
        const cachedShell = await caches.match("/", { ignoreSearch: true });
        if (cachedShell) return cachedShell;
        return new Response("<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>PedidoSimple sin conexion</title><body style=\"font-family:system-ui;padding:32px;color:#17233c\"><h1>Sin conexion</h1><p>No pudimos cargar PedidoSimple. Revisa tu conexion y volve a intentarlo.</p><button onclick=\"location.reload()\" style=\"padding:12px 18px\">Reintentar</button></body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    const network = fetch(request).then(async (response) => {
      if (response?.ok) {
        const cache = await caches.open(APP_ASSETS_CACHE);
        cache.put(request, response.clone());
      }
      return response;
    }).catch(() => null);
    return cached || (await network) || Response.error();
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

// Limpiar notificaciones cuando hay una ventana visible
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "NOTIFICATION_CLEARED") {
    // Cerrar todas las notificaciones inmediatamente
    self.registration.getNotifications().then((notifications) => {
      if (!Array.isArray(notifications) || notifications.length === 0) return;
      console.log(`[SW] Cerrando ${notifications.length} notificaciones`);
      notifications.forEach((notification) => {
        console.log(`[SW] Cerrando: ${notification.title}`);
        notification.close();
      });
    });
  }
});

// Limpiar notificaciones al activar el service worker
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const allowedCaches = new Set([APP_SHELL_CACHE, APP_ASSETS_CACHE]);
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.filter((name) => !allowedCaches.has(name)).map((name) => caches.delete(name)));
    await self.clients.claim();
    return self.registration.getNotifications().then((notifications) => {
      notifications.forEach((notification) => notification.close());
    });
  })());
});
