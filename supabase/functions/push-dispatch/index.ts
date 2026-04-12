import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import webpush from "npm:web-push@3.6.7";

type PushRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
  comercio_id: number | null;
  user_id: string | null;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function fail(message: string, status = 400, details: unknown = null) {
  return json({ ok: false, error: message, details }, status);
}

function toNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatMoney(value: unknown) {
  const amount = toNumber(value, 0);
  return `$ ${amount.toLocaleString("es-AR")}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("Metodo no permitido.", 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = String(Deno.env.get("WEB_PUSH_VAPID_PUBLIC_KEY") || "").trim();
  const vapidPrivateKey = String(Deno.env.get("WEB_PUSH_VAPID_PRIVATE_KEY") || "").trim();
  const vapidSubject = String(Deno.env.get("WEB_PUSH_VAPID_SUBJECT") || "mailto:admin@pedidosimple.online").trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return fail("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.", 500);
  }
  if (!vapidPublicKey || !vapidPrivateKey) {
    return fail("Faltan WEB_PUSH_VAPID_PUBLIC_KEY o WEB_PUSH_VAPID_PRIVATE_KEY.", 500);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail("Body JSON invalido.", 400);
  }

  const comercioId = toNumber(body?.comercioId, 0);
  const pedidoId = toNumber(body?.pedidoId, 0);
  if (comercioId <= 0 || pedidoId <= 0) {
    return fail("comercioId/pedidoId invalidos.", 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: pedido, error: pedidoError } = await admin
    .from("pedidos")
    .select("id, comercio_id, cliente, total, created_at")
    .eq("id", pedidoId)
    .eq("comercio_id", comercioId)
    .maybeSingle();

  if (pedidoError) return fail(`No se pudo leer pedido: ${pedidoError.message}`, 400);
  if (!pedido) return fail("Pedido no encontrado.", 404);

  const { data: comercioRow } = await admin
    .from("comercios")
    .select("nombre")
    .eq("id", comercioId)
    .maybeSingle();

  const { data: subs, error: subsError } = await admin
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth, comercio_id, user_id")
    .eq("enabled", true)
    .or(`comercio_id.eq.${comercioId},comercio_id.is.null`);

  if (subsError) return fail(`No se pudo leer suscripciones push: ${subsError.message}`, 400);

  const scopedSubs = ((subs || []) as PushRow[]).filter((sub) => {
    const subComercioId = toNumber(sub?.comercio_id, 0);
    return subComercioId === comercioId;
  });

  const globalCandidates = ((subs || []) as PushRow[]).filter((sub) => sub?.comercio_id == null);
  const globalUserIds = [...new Set(
    globalCandidates
      .map((sub) => String(sub?.user_id || "").trim())
      .filter(Boolean),
  )];

  let superAdminIds = new Set<string>();
  if (globalUserIds.length > 0) {
    const { data: superAdmins, error: superAdminsError } = await admin
      .from("panel_users")
      .select("user_id, role")
      .in("user_id", globalUserIds)
      .eq("role", "superadmin")
      .eq("activo", true);

    if (superAdminsError) {
      // Fail-safe: si no podemos validar roles, NO usamos suscripciones globales.
      superAdminIds = new Set<string>();
    } else {
      superAdminIds = new Set(
        (superAdmins || [])
          .map((row) => String((row as { user_id?: string })?.user_id || "").trim())
          .filter(Boolean),
      );
    }
  }

  const globalSuperAdminSubs = globalCandidates.filter((sub) => {
    const userId = String(sub?.user_id || "").trim();
    return userId && superAdminIds.has(userId);
  });

  const subscriptions = [...scopedSubs, ...globalSuperAdminSubs];
  if (subscriptions.length === 0) {
    return json({ ok: true, data: { sent: 0, stale: 0, alreadyNotified: false } });
  }

  const { data: existingEvent, error: existingEventError } = await admin
    .from("pedido_push_events")
    .select("pedido_id")
    .eq("pedido_id", pedidoId)
    .maybeSingle();
  if (existingEventError) {
    return fail(`No se pudo leer evento push: ${existingEventError.message}`, 400);
  }
  if (existingEvent) {
    return json({ ok: true, data: { sent: 0, stale: 0, alreadyNotified: true } });
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const comercioNombre = String(comercioRow?.nombre || "Comercio");
  const clienteNombre = String((pedido as Record<string, unknown>)?.cliente && typeof (pedido as Record<string, unknown>).cliente === "object"
    ? ((pedido as Record<string, unknown>).cliente as Record<string, unknown>).nombre || "Cliente"
    : "Cliente");

  const pushPayload = {
    title: `Nuevo pedido - ${comercioNombre}`,
    body: `${clienteNombre} • ${formatMoney((pedido as Record<string, unknown>)?.total || 0)}`,
    tag: `pedido_${pedidoId}`,
    data: {
      type: "new_order",
      pedidoId,
      comercioId,
      url: "/",
    },
  };

  let sent = 0;
  const staleEndpoints: string[] = [];
  const errors: string[] = [];

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: String(sub.endpoint || ""),
          keys: {
            p256dh: String(sub.p256dh || ""),
            auth: String(sub.auth || ""),
          },
        },
        JSON.stringify(pushPayload),
      );
      sent += 1;
    } catch (error) {
      const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
      if (statusCode === 404 || statusCode === 410) {
        staleEndpoints.push(String(sub.endpoint || ""));
      } else {
        errors.push(String((error as { message?: string })?.message || error));
      }
    }
  }

  if (staleEndpoints.length > 0) {
    await admin
      .from("push_subscriptions")
      .update({ enabled: false })
      .in("endpoint", staleEndpoints);
  }

  if (sent > 0) {
    const { error: markError } = await admin
      .from("pedido_push_events")
      .insert({ pedido_id: pedidoId });
    if (markError) {
      const code = String((markError as { code?: string })?.code || "");
      if (code !== "23505") {
        return fail(`No se pudo marcar evento push: ${markError.message}`, 400);
      }
    }
  }

  return json({
    ok: true,
    data: {
      sent,
      stale: staleEndpoints.length,
      alreadyNotified: false,
      errors: errors.slice(0, 5),
    },
  });
});
