const WEB_PUSH_PUBLIC_KEY = String(import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY || "").trim();

function urlBase64ToUint8Array(base64String) {
  const normalized = String(base64String || "").trim();
  if (!normalized) return null;
  const padding = "=".repeat((4 - (normalized.length % 4)) % 4);
  const base64 = (normalized + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function canUseWebPush() {
  if (typeof window === "undefined") return false;
  if (!window.isSecureContext) return false;
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function getWebPushPublicKey() {
  return WEB_PUSH_PUBLIC_KEY;
}

export async function getExistingWebPushSubscription() {
  if (!canUseWebPush()) return { subscription: null, endpoint: "", error: null };
  try {
    const registration = await navigator.serviceWorker.register("/sw-push.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    const serialized = subscription?.toJSON?.() || null;
    const endpoint = String(serialized?.endpoint || subscription?.endpoint || "").trim();
    return { subscription: serialized, endpoint, error: null };
  } catch (error) {
    return {
      subscription: null,
      endpoint: "",
      error: error instanceof Error ? error : new Error(String(error || "No se pudo obtener suscripcion push.")),
    };
  }
}

export async function ensureWebPushSubscription() {
  if (!canUseWebPush()) {
    return { subscription: null, endpoint: "", error: new Error("Web Push no soportado en este navegador.") };
  }
  if (!WEB_PUSH_PUBLIC_KEY) {
    return { subscription: null, endpoint: "", error: new Error("Falta VITE_WEB_PUSH_PUBLIC_KEY.") };
  }
  if (Notification.permission !== "granted") {
    return { subscription: null, endpoint: "", error: new Error("Permiso de notificaciones no concedido.") };
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw-push.js", { scope: "/" });
    await navigator.serviceWorker.ready;

    let pushSubscription = await registration.pushManager.getSubscription();
    if (!pushSubscription) {
      const appServerKey = urlBase64ToUint8Array(WEB_PUSH_PUBLIC_KEY);
      if (!appServerKey) {
        return { subscription: null, endpoint: "", error: new Error("Public key de Web Push invalida.") };
      }
      pushSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    }

    const serialized = pushSubscription?.toJSON?.() || null;
    const endpoint = String(serialized?.endpoint || pushSubscription?.endpoint || "").trim();
    if (!serialized || !endpoint) {
      return { subscription: null, endpoint: "", error: new Error("No se pudo serializar la suscripcion push.") };
    }

    return {
      subscription: serialized,
      endpoint,
      error: null,
    };
  } catch (error) {
    return {
      subscription: null,
      endpoint: "",
      error: error instanceof Error ? error : new Error(String(error || "Error registrando Web Push.")),
    };
  }
}
