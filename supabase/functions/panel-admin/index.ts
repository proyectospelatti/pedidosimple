import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

type PanelAuth = {
  usuario?: string;
  password?: string;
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

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(text: string) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
}

function toLowerTrim(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function normalizeText(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parsePositiveNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function isPanelUsersMissingError(error: unknown) {
  const msg = String((error as { message?: string })?.message || error || "");
  return msg.includes("Could not find the table 'public.panel_users'");
}

function mapComercioModelToRow(comercio: Record<string, unknown>) {
  return {
    id: Number(comercio.id),
    nombre: String(comercio.nombre || ""),
    siglas: String(comercio.siglas || ""),
    slug: String(comercio.slug || ""),
    color: String(comercio.color || "#E6F1FB"),
    text_color: String(comercio.textColor || "#0C447C"),
    activo: comercio.activo !== false,
    descripcion: String(comercio.descripcion || ""),
    contacto: comercio.contacto || { instagram: "", telefono: "", direccion: "", banner: "", horarios: [] },
    menu: Array.isArray(comercio.menu) ? comercio.menu : [],
    envios: Array.isArray(comercio.envios) ? comercio.envios : [],
    pagos: Array.isArray(comercio.pagos) ? comercio.pagos : [],
  };
}

function mapPanelUserRowForComercio(args: {
  comercioId: number;
  nombre: string;
  usuario: string;
  passwordHash: string;
  passwordSalt: string;
}) {
  return {
    user_id: `comercio:${args.comercioId}`,
    role: "comercio",
    comercio_id: args.comercioId,
    nombre: args.nombre,
    usuario: toLowerTrim(args.usuario),
    password_hash: args.passwordHash,
    password_salt: args.passwordSalt,
    activo: true,
  };
}

function withAdminAuthOnContacto(contacto: Record<string, unknown>, args: {
  usuario: string;
  passwordHash: string;
  passwordSalt: string;
}) {
  return {
    ...contacto,
    adminAuth: {
      usuario: toLowerTrim(args.usuario),
      passwordHash: args.passwordHash,
      passwordSalt: args.passwordSalt,
      activo: true,
    },
  };
}

function canManageComercio(actor: { role: string; comercioId: number | null }, comercioId: number) {
  return actor.role === "superadmin" || (actor.role === "comercio" && actor.comercioId === comercioId);
}

function maskToken(value: string) {
  const token = String(value || "").trim();
  if (!token) return "";
  if (token.length <= 8) return `${token.slice(0, 2)}***${token.slice(-2)}`;
  return `${token.slice(0, 4)}***${token.slice(-4)}`;
}

async function requireActor(admin: ReturnType<typeof createClient>, auth: PanelAuth) {
  const usuario = toLowerTrim(auth?.usuario);
  const password = String(auth?.password || "");
  if (!usuario || !password) return { error: "Credenciales incompletas.", status: 401 as const };

  const { data, error } = await admin
    .from("panel_users")
    .select("user_id, role, comercio_id, usuario, password_hash, password_salt, activo")
    .eq("usuario", usuario)
    .maybeSingle();

  if (error) {
    if (isPanelUsersMissingError(error)) {
      return { error: "Falta la tabla panel_users. Ejecuta supabase/schema.sql.", status: 500 as const };
    }
    return { error: `No se pudo validar credenciales: ${error.message}`, status: 500 as const };
  }
  if (!data || data.activo === false) return { error: "Credenciales invalidas.", status: 401 as const };

  const check = await sha256Hex(`${data.password_salt}:${password}`);
  if (check !== data.password_hash) return { error: "Credenciales invalidas.", status: 401 as const };

  return {
    actor: {
      userId: String(data.user_id || ""),
      role: String(data.role || ""),
      comercioId: data.comercio_id == null ? null : Number(data.comercio_id),
      usuario: String(data.usuario || ""),
    },
    status: 200 as const,
  };
}

async function handleCreateComercio(admin: ReturnType<typeof createClient>, payload: Record<string, unknown>) {
  const comercio = (payload?.comercio || {}) as Record<string, unknown>;
  const adminUser = (payload?.adminUser || {}) as Record<string, unknown>;
  const comercioId = Number(comercio.id || 0);
  const usuario = toLowerTrim(adminUser.usuario);
  const nombre = String(adminUser.nombre || comercio.nombre || "");
  const password = String(adminUser.password || "");
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };
  if (!usuario || password.length < 6) return { error: "Usuario/contrasena invalida para comercio.", status: 400 };

  const passwordSalt = randomHex(16);
  const passwordHash = await sha256Hex(`${passwordSalt}:${password}`);

  const row = mapComercioModelToRow(comercio);
  row.contacto = withAdminAuthOnContacto((row.contacto || {}) as Record<string, unknown>, {
    usuario,
    passwordHash,
    passwordSalt,
  });

  const { error: upsertComercioError } = await admin.from("comercios").upsert(row, { onConflict: "id" });
  if (upsertComercioError) return { error: upsertComercioError.message, status: 400 };

  const panelUserRow = mapPanelUserRowForComercio({
    comercioId,
    nombre,
    usuario,
    passwordHash,
    passwordSalt,
  });
  const { error: upsertUserError } = await admin
    .from("panel_users")
    .upsert(panelUserRow, { onConflict: "user_id" });
  if (upsertUserError) {
    if (isPanelUsersMissingError(upsertUserError)) {
      return { error: "Se creo el comercio, pero falta panel_users. Ejecuta supabase/schema.sql.", status: 500 };
    }
    return { error: upsertUserError.message, status: 400 };
  }

  return { data: { comercioId, usuario, passwordHash, passwordSalt } };
}

async function handleDeleteComercio(admin: ReturnType<typeof createClient>, payload: Record<string, unknown>) {
  const comercioId = Number(payload?.comercioId || 0);
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };

  const { error: deleteUserError } = await admin
    .from("panel_users")
    .delete()
    .eq("role", "comercio")
    .eq("comercio_id", comercioId);
  if (deleteUserError && !isPanelUsersMissingError(deleteUserError)) {
    return { error: deleteUserError.message, status: 400 };
  }

  const { error: deletePedidosError } = await admin
    .from("pedidos")
    .delete()
    .eq("comercio_id", comercioId);
  if (deletePedidosError) return { error: deletePedidosError.message, status: 400 };

  const { error: deleteComercioError } = await admin
    .from("comercios")
    .delete()
    .eq("id", comercioId);
  if (deleteComercioError) return { error: deleteComercioError.message, status: 400 };

  return { data: { deleted: true, comercioId } };
}

async function handleUpdateComercioPassword(admin: ReturnType<typeof createClient>, payload: Record<string, unknown>) {
  const comercioId = Number(payload?.comercioId || 0);
  const newPassword = String(payload?.newPassword || "");
  const usuarioPayload = toLowerTrim(payload?.usuario);
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };
  if (newPassword.length < 6) return { error: "La contrasena debe tener al menos 6 caracteres.", status: 400 };

  const passwordSalt = randomHex(16);
  const passwordHash = await sha256Hex(`${passwordSalt}:${newPassword}`);

  const { data: comercio, error: comercioError } = await admin
    .from("comercios")
    .select("id,nombre,contacto")
    .eq("id", comercioId)
    .maybeSingle();
  if (comercioError) return { error: comercioError.message, status: 400 };
  if (!comercio) return { error: "Comercio no encontrado.", status: 404 };

  const contacto = (comercio.contacto || {}) as Record<string, unknown>;
  const usuarioActual = toLowerTrim((contacto?.adminAuth as Record<string, unknown> | undefined)?.usuario);
  const usuario = usuarioPayload || usuarioActual;
  if (!usuario) return { error: "No se pudo determinar usuario del comercio.", status: 400 };

  const nextContacto = withAdminAuthOnContacto(contacto, { usuario, passwordHash, passwordSalt });
  const { error: upsertComercioError } = await admin
    .from("comercios")
    .update({ contacto: nextContacto })
    .eq("id", comercioId);
  if (upsertComercioError) return { error: upsertComercioError.message, status: 400 };

  const panelRow = mapPanelUserRowForComercio({
    comercioId,
    nombre: String(comercio.nombre || ""),
    usuario,
    passwordHash,
    passwordSalt,
  });
  const { error: upsertUserError } = await admin
    .from("panel_users")
    .upsert(panelRow, { onConflict: "user_id" });
  if (upsertUserError && !isPanelUsersMissingError(upsertUserError)) {
    return { error: upsertUserError.message, status: 400 };
  }

  return { data: { comercioId, usuario, passwordHash, passwordSalt } };
}

async function handleGetMercadoPagoConfig(
  admin: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
  actor: { role: string; comercioId: number | null },
) {
  const comercioId = Number(payload?.comercioId || 0);
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };
  if (!canManageComercio(actor, comercioId)) return { error: "No autorizado para ver esta configuracion.", status: 403 };

  const { data, error } = await admin
    .from("comercio_payment_settings")
    .select("comercio_id, mp_public_key, mp_access_token, mp_use_sandbox")
    .eq("comercio_id", comercioId)
    .maybeSingle();
  if (error) return { error: error.message, status: 400 };

  const token = String(data?.mp_access_token || "");
  return {
    data: {
      comercioId,
      publicKey: String(data?.mp_public_key || ""),
      useSandbox: Boolean(data?.mp_use_sandbox),
      hasAccessToken: token.trim().length > 0,
      accessTokenMasked: maskToken(token),
    },
  };
}

async function handleUpsertMercadoPagoConfig(
  admin: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
  actor: { role: string; comercioId: number | null },
) {
  const comercioId = Number(payload?.comercioId || 0);
  if (!Number.isFinite(comercioId) || comercioId <= 0) return { error: "comercioId invalido.", status: 400 };
  if (!canManageComercio(actor, comercioId)) return { error: "No autorizado para guardar esta configuracion.", status: 403 };

  const publicKey = String(payload?.publicKey || "").trim();
  const accessTokenRaw = String(payload?.accessToken || "").trim();
  const useSandbox = payload?.useSandbox === true;

  const { data: current, error: fetchError } = await admin
    .from("comercio_payment_settings")
    .select("mp_access_token")
    .eq("comercio_id", comercioId)
    .maybeSingle();
  if (fetchError) return { error: fetchError.message, status: 400 };

  const accessToken = accessTokenRaw || String(current?.mp_access_token || "").trim();
  if (!accessToken) {
    return { error: "Debes cargar un Access Token de Mercado Pago.", status: 400 };
  }

  const { error } = await admin
    .from("comercio_payment_settings")
    .upsert({
      comercio_id: comercioId,
      mp_public_key: publicKey,
      mp_access_token: accessToken,
      mp_use_sandbox: useSandbox,
    }, { onConflict: "comercio_id" });
  if (error) return { error: error.message, status: 400 };

  return {
    data: {
      comercioId,
      publicKey,
      useSandbox,
      hasAccessToken: true,
      accessTokenMasked: maskToken(accessToken),
    },
  };
}

async function handleRejectPedido(
  admin: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
  actor: { role: string; comercioId: number | null },
) {
  const pedidoId = Number(payload?.pedidoId || 0);
  if (!Number.isFinite(pedidoId) || pedidoId <= 0) return { error: "pedidoId invalido.", status: 400 };

  const { data: pedido, error: pedidoError } = await admin
    .from("pedidos")
    .select("id, comercio_id, estado, pago, total")
    .eq("id", pedidoId)
    .maybeSingle();
  if (pedidoError) return { error: pedidoError.message, status: 400 };
  if (!pedido) return { error: "Pedido no encontrado.", status: 404 };

  const comercioId = Number(pedido.comercio_id || 0);
  if (!canManageComercio(actor, comercioId)) return { error: "No autorizado para rechazar este pedido.", status: 403 };

  const estadoActual = normalizeText(pedido.estado).replace(/\s+/g, "_");
  if (estadoActual === "rechazado") {
    return {
      data: {
        pedidoId,
        comercioId,
        refunded: false,
        alreadyRejected: true,
        pago: pedido.pago || {},
      },
    };
  }

  const pagoActual = (pedido.pago || {}) as Record<string, unknown>;
  const metodoPago = normalizeText(pagoActual?.metodo);
  const estadoPago = normalizeText(pagoActual?.estado).replace(/\s+/g, "_");
  const mpPaymentStatus = normalizeText(pagoActual?.mpPaymentStatus);
  const paymentId = parsePositiveNumber(pagoActual?.mpPaymentId);

  let refunded = false;
  let refundId: string | null = null;
  let refundStatus = "";
  let refundAmount = 0;

  const necesitaDevolucion = metodoPago === "mercado pago"
    && (estadoPago === "acreditado" || mpPaymentStatus === "approved");

  if (necesitaDevolucion) {
    if (paymentId <= 0) {
      return { error: "No se pudo devolver el pago: falta mpPaymentId en el pedido.", status: 400 };
    }

    const { data: cfg, error: cfgError } = await admin
      .from("comercio_payment_settings")
      .select("mp_access_token")
      .eq("comercio_id", comercioId)
      .maybeSingle();
    if (cfgError) return { error: cfgError.message, status: 400 };

    const accessToken = String(cfg?.mp_access_token || "").trim();
    if (!accessToken) {
      return { error: "No se pudo devolver el pago: falta Access Token de Mercado Pago.", status: 400 };
    }

    const refundRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}/refunds`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        "X-Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({}),
    });
    const refundData = await refundRes.json().catch(() => ({}));
    if (!refundRes.ok) {
      const reason = String((refundData as Record<string, unknown>)?.message || "Error de Mercado Pago.");
      return { error: `No se pudo devolver el pago en Mercado Pago (${reason}).`, status: 400 };
    }

    refunded = true;
    refundId = String((refundData as Record<string, unknown>)?.id || "");
    refundStatus = String((refundData as Record<string, unknown>)?.status || "");
    refundAmount = parsePositiveNumber((refundData as Record<string, unknown>)?.amount || pedido.total);
  }

  const pagoActualizado = {
    ...pagoActual,
    estado: "rechazado",
    ...(refunded ? { mpPaymentStatus: "refunded" } : {}),
    ...(refunded ? { mpRefundId: refundId } : {}),
    ...(refunded ? { mpRefundStatus: refundStatus || "approved" } : {}),
    ...(refunded ? { mpRefundAmount: refundAmount } : {}),
    ...(refunded ? { mpRefundedAt: new Date().toISOString() } : {}),
    mpUpdatedAt: new Date().toISOString(),
  };

  const { error: updateError } = await admin
    .from("pedidos")
    .update({
      estado: "rechazado",
      rechazado: true,
      pago: pagoActualizado,
    })
    .eq("id", pedidoId)
    .eq("comercio_id", comercioId);
  if (updateError) return { error: updateError.message, status: 400 };

  return {
    data: {
      pedidoId,
      comercioId,
      refunded,
      alreadyRejected: false,
      pago: pagoActualizado,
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

  const action = String(body.action || "");
  const payload = (body.payload || {}) as Record<string, unknown>;
  const auth = (body.auth || {}) as PanelAuth;
  if (!action) return fail("Falta action.", 400);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const actorRes = await requireActor(admin, auth);
  if ("error" in actorRes && !("actor" in actorRes)) {
    return fail(actorRes.error, actorRes.status);
  }
  const actor = actorRes.actor;

  if (action === "create_comercio") {
    if (actor.role !== "superadmin") return fail("Solo superadmin puede crear comercios.", 403);
    const result = await handleCreateComercio(admin, payload);
    if (result.error) return fail(result.error, result.status || 400);
    return json({ ok: true, data: result.data });
  }

  if (action === "delete_comercio") {
    if (actor.role !== "superadmin") return fail("Solo superadmin puede eliminar comercios.", 403);
    const result = await handleDeleteComercio(admin, payload);
    if (result.error) return fail(result.error, result.status || 400);
    return json({ ok: true, data: result.data });
  }

  if (action === "update_comercio_password") {
    const payloadComercioId = Number(payload?.comercioId || 0);
    const isOwnerComercio = actor.role === "comercio" && actor.comercioId === payloadComercioId;
    if (actor.role !== "superadmin" && !isOwnerComercio) {
      return fail("No autorizado para cambiar esta contrasena.", 403);
    }
    const result = await handleUpdateComercioPassword(admin, payload);
    if (result.error) return fail(result.error, result.status || 400);
    return json({ ok: true, data: result.data });
  }

  if (action === "get_mercadopago_config") {
    const result = await handleGetMercadoPagoConfig(admin, payload, actor);
    if (result.error) return fail(result.error, result.status || 400);
    return json({ ok: true, data: result.data });
  }

  if (action === "upsert_mercadopago_config") {
    const result = await handleUpsertMercadoPagoConfig(admin, payload, actor);
    if (result.error) return fail(result.error, result.status || 400);
    return json({ ok: true, data: result.data });
  }

  if (action === "reject_pedido") {
    const result = await handleRejectPedido(admin, payload, actor);
    if (result.error) return fail(result.error, result.status || 400);
    return json({ ok: true, data: result.data });
  }

  return fail("Accion no soportada.", 400);
});
