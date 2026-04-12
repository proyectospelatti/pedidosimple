import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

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

function normalizeText(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isMercadoPagoMethod(value: unknown) {
  return normalizeText(value) === "mercado pago";
}

function normalizeBaseUrl(value: unknown) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (!/^https?:\/\//i.test(raw)) return "";
  return raw.replace(/\/+$/, "");
}

function normalizeTrackingToken(value: unknown) {
  const raw = String(value || "").trim();
  return raw ? raw.slice(0, 128) : "";
}

function generateTrackingToken() {
  return crypto.randomUUID().replace(/-/g, "");
}

type CreateCheckoutPayload = {
  pedidoId?: number;
  comercioId?: number;
  baseUrl?: string;
};

type CheckConfigPayload = {
  comercioId?: number;
};

async function handleCheckConfig(
  admin: ReturnType<typeof createClient>,
  payload: CheckConfigPayload,
) {
  const comercioId = Number(payload?.comercioId || 0);
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };

  const { data: cfg, error: cfgError } = await admin
    .from("comercio_payment_settings")
    .select("mp_public_key, mp_access_token, mp_use_sandbox")
    .eq("comercio_id", comercioId)
    .maybeSingle();
  if (cfgError) return { error: cfgError.message, status: 400 };

  const accessToken = String(cfg?.mp_access_token || "").trim();
  const publicKey = String(cfg?.mp_public_key || "").trim();
  const hasAccessToken = accessToken.length > 0;
  const hasPublicKey = publicKey.length > 0;
  const enabled = hasAccessToken;
  const reason = enabled
    ? ""
    : "Mercado Pago no configurado para este comercio. Carga Access Token en el panel.";

  return {
    data: {
      comercioId,
      enabled,
      hasAccessToken,
      hasPublicKey,
      useSandbox: cfg?.mp_use_sandbox === true,
      reason,
    },
  };
}

async function handleCreateCheckout(
  admin: ReturnType<typeof createClient>,
  payload: CreateCheckoutPayload,
  req: Request,
  supabaseUrl: string,
) {
  const pedidoId = Number(payload?.pedidoId || 0);
  const comercioId = Number(payload?.comercioId || 0);
  if (!Number.isFinite(pedidoId) || pedidoId <= 0) return { error: "pedidoId invalido.", status: 400 };
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };

  const { data: pedido, error: pedidoError } = await admin
    .from("pedidos")
    .select("id, comercio_id, total, pago, cliente, tracking_token")
    .eq("id", pedidoId)
    .eq("comercio_id", comercioId)
    .maybeSingle();
  if (pedidoError) return { error: pedidoError.message, status: 400 };
  if (!pedido) return { error: "Pedido no encontrado.", status: 404 };

  const metodo = (pedido.pago as Record<string, unknown> | null)?.metodo;
  if (!isMercadoPagoMethod(metodo)) {
    return { error: "El pedido no esta configurado para Mercado Pago.", status: 400 };
  }

  const total = Number(pedido.total || 0);
  if (!Number.isFinite(total) || total <= 0) return { error: "Total de pedido invalido.", status: 400 };

  let trackingToken = normalizeTrackingToken((pedido as Record<string, unknown>)?.tracking_token);
  if (!trackingToken) {
    trackingToken = generateTrackingToken();
    const { error: trackingError } = await admin
      .from("pedidos")
      .update({ tracking_token: trackingToken })
      .eq("id", pedidoId)
      .eq("comercio_id", comercioId);
    if (trackingError) {
      return { error: trackingError.message, status: 400 };
    }
  }

  const { data: comercio, error: comercioError } = await admin
    .from("comercios")
    .select("id, nombre, slug")
    .eq("id", comercioId)
    .maybeSingle();
  if (comercioError) return { error: comercioError.message, status: 400 };
  if (!comercio) return { error: "Comercio no encontrado.", status: 404 };

  const { data: cfg, error: cfgError } = await admin
    .from("comercio_payment_settings")
    .select("mp_public_key, mp_access_token, mp_use_sandbox")
    .eq("comercio_id", comercioId)
    .maybeSingle();
  if (cfgError) return { error: cfgError.message, status: 400 };

  const accessToken = String(cfg?.mp_access_token || "").trim();
  const publicKey = String(cfg?.mp_public_key || "").trim();
  const useSandbox = cfg?.mp_use_sandbox === true;
  if (!accessToken) {
    return { error: "Mercado Pago no configurado para este comercio. Carga Access Token en el panel.", status: 400 };
  }

  const providedBaseUrl = normalizeBaseUrl(payload?.baseUrl);
  const originHeader = normalizeBaseUrl(req.headers.get("origin"));
  const baseUrl = providedBaseUrl || originHeader;
  if (!baseUrl) return { error: "No se pudo determinar la URL base para redireccion.", status: 400 };

  const externalReference = String(pedido.id);
  const slug = String(comercio.slug || "");
  const encodedTracking = encodeURIComponent(trackingToken);
  const backSuccess = `${baseUrl}/menu/${encodeURIComponent(slug)}?seguimiento=${encodedTracking}&mp=success`;
  const backFailure = `${baseUrl}/menu/${encodeURIComponent(slug)}?seguimiento=${encodedTracking}&mp=failure`;
  const backPending = `${baseUrl}/menu/${encodeURIComponent(slug)}?seguimiento=${encodedTracking}&mp=pending`;
  const notificationUrl = `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/mercadopago-webhook?comercio_id=${comercioId}`;

  const preferencePayload = {
    external_reference: externalReference,
    notification_url: notificationUrl,
    back_urls: {
      success: backSuccess,
      failure: backFailure,
      pending: backPending,
    },
    auto_return: "approved",
    metadata: {
      pedido_id: pedidoId,
      comercio_id: comercioId,
    },
    items: [
      {
        id: externalReference,
        title: `Pedido #${externalReference} - ${String(comercio.nombre || "Comercio")}`,
        quantity: 1,
        currency_id: "ARS",
        unit_price: Number(total.toFixed(2)),
      },
    ],
  };

  const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(preferencePayload),
  });

  const mpData = await mpRes.json().catch(() => ({}));
  if (!mpRes.ok) {
    const reason = String((mpData as Record<string, unknown>)?.message || mpData || "Error Mercado Pago");
    return { error: `No se pudo crear la preferencia de pago (${reason}).`, status: 400, details: mpData };
  }

  const preferenceId = String((mpData as Record<string, unknown>)?.id || "");
  const initPoint = String((mpData as Record<string, unknown>)?.init_point || "");
  const sandboxInitPoint = String((mpData as Record<string, unknown>)?.sandbox_init_point || "");
  const checkoutUrl = useSandbox ? (sandboxInitPoint || initPoint) : (initPoint || sandboxInitPoint);

  const pagoActual = (pedido.pago || {}) as Record<string, unknown>;
  const pagoActualizado = {
    ...pagoActual,
    estado: "pendiente_acreditacion",
    mpPreferenceId: preferenceId,
    mpInitPoint: initPoint,
    mpSandboxInitPoint: sandboxInitPoint,
    mpPaymentStatus: "pending",
    mpPublicKey: publicKey,
    mpUpdatedAt: new Date().toISOString(),
  };

  const { error: updateError } = await admin
    .from("pedidos")
    .update({ pago: pagoActualizado })
    .eq("id", pedidoId)
    .eq("comercio_id", comercioId);
  if (updateError) return { error: updateError.message, status: 400 };

  return {
    data: {
      pedidoId,
      comercioId,
      preferenceId,
      initPoint: checkoutUrl,
      useSandbox,
      publicKey,
      trackingToken,
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("Metodo no permitido.", 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return fail("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Edge Function.", 500);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail("Body JSON invalido.", 400);
  }

  const action = String(body.action || "create_checkout");
  const payload = (body.payload || {}) as CreateCheckoutPayload;

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (action === "create_checkout") {
    const result = await handleCreateCheckout(admin, payload, req, supabaseUrl);
    if (result.error) {
      const details = (result as { details?: unknown }).details ?? null;
      return fail(result.error, result.status || 400, details);
    }
    return json({ ok: true, data: result.data });
  }

  if (action === "check_config") {
    const result = await handleCheckConfig(admin, payload);
    if (result.error) {
      return fail(result.error, result.status || 400);
    }
    return json({ ok: true, data: result.data });
  }

  return fail("Accion no soportada.", 400);
});
