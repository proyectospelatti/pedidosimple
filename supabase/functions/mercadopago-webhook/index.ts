import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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

function normalizePaymentState(status: string) {
  const value = String(status || "").toLowerCase().trim();
  if (value === "approved") return "acreditado";
  if (["rejected", "cancelled", "refunded", "charged_back"].includes(value)) return "rechazado";
  return "pendiente_acreditacion";
}

function parseNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function extractTopic(url: URL, body: Record<string, unknown>) {
  const bodyType = String(body?.type || body?.topic || "").toLowerCase().trim();
  if (bodyType) return bodyType;
  const urlType = String(url.searchParams.get("type") || url.searchParams.get("topic") || "").toLowerCase().trim();
  if (urlType) return urlType;
  return "";
}

function extractPaymentId(url: URL, body: Record<string, unknown>) {
  const data = (body.data || {}) as Record<string, unknown>;
  const fromBody = parseNumber(data?.id || body?.id);
  if (fromBody > 0) return fromBody;
  const fromQuery = parseNumber(url.searchParams.get("id") || url.searchParams.get("data.id"));
  if (fromQuery > 0) return fromQuery;
  return 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST" && req.method !== "GET") return json({ ok: false, error: "Metodo no permitido." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ ok: false, error: "Missing SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY." }, 500);
  }

  const url = new URL(req.url);
  const comercioId = parseNumber(url.searchParams.get("comercio_id"));

  let body: Record<string, unknown> = {};
  if (req.method === "POST") {
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  const topic = extractTopic(url, body);
  if (!topic.includes("payment")) {
    return json({ ok: true, ignored: true, reason: "topic_not_payment" });
  }
  if (comercioId <= 0) {
    return json({ ok: true, ignored: true, reason: "missing_comercio_id" });
  }

  const paymentId = extractPaymentId(url, body);
  if (paymentId <= 0) {
    return json({ ok: true, ignored: true, reason: "missing_payment_id" });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: cfg, error: cfgError } = await admin
    .from("comercio_payment_settings")
    .select("mp_access_token")
    .eq("comercio_id", comercioId)
    .maybeSingle();
  if (cfgError) return json({ ok: false, error: cfgError.message }, 500);

  const accessToken = String(cfg?.mp_access_token || "").trim();
  if (!accessToken) {
    return json({ ok: true, ignored: true, reason: "missing_access_token" });
  }

  const paymentRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const paymentData = await paymentRes.json().catch(() => ({}));
  if (!paymentRes.ok) {
    return json({ ok: false, error: "No se pudo obtener payment en Mercado Pago.", details: paymentData }, 500);
  }

  const payment = paymentData as Record<string, unknown>;
  const externalRef = String(payment.external_reference || "");
  const metadata = (payment.metadata || {}) as Record<string, unknown>;
  const pedidoId = parseNumber(externalRef || metadata?.pedido_id);
  if (pedidoId <= 0) {
    return json({ ok: true, ignored: true, reason: "missing_pedido_id" });
  }

  const { data: pedido, error: pedidoError } = await admin
    .from("pedidos")
    .select("id, comercio_id, pago")
    .eq("id", pedidoId)
    .eq("comercio_id", comercioId)
    .maybeSingle();
  if (pedidoError) return json({ ok: false, error: pedidoError.message }, 500);
  if (!pedido) return json({ ok: true, ignored: true, reason: "pedido_not_found" });

  const paymentStatus = String(payment.status || "");
  const pagoEstado = normalizePaymentState(paymentStatus);
  const pagoPrevio = (pedido.pago || {}) as Record<string, unknown>;
  const pagoActualizado = {
    ...pagoPrevio,
    estado: pagoEstado,
    mpPaymentId: paymentId,
    mpPaymentStatus: paymentStatus,
    mpStatusDetail: String(payment.status_detail || ""),
    mpApprovedAt: payment.date_approved || null,
    mpUpdatedAt: new Date().toISOString(),
  };

  const { error: updateError } = await admin
    .from("pedidos")
    .update({ pago: pagoActualizado })
    .eq("id", pedidoId)
    .eq("comercio_id", comercioId);
  if (updateError) return json({ ok: false, error: updateError.message }, 500);

  return json({ ok: true, pedidoId, comercioId, paymentId, estadoPago: pagoEstado });
});
