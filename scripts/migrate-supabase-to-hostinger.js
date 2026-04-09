import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import mysql from "mysql2/promise";
import {
  mapComercioModelToDbRow,
  mapPedidoModelToDbRow,
  mapPanelUserModelToDbRow,
  mapDeliveryUserModelToDbRow,
  normalizeComercioContacto,
  toLowerTrim,
  toNumber,
} from "../server/lib/utils.js";

const supabaseUrl = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
const supabaseKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();

if (!supabaseUrl || !supabaseKey) {
  console.error("Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY/SUPABASE_ANON_KEY.");
  process.exit(1);
}

const mysqlConfig = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "",
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  namedPlaceholders: true,
  decimalNumbers: true,
};

if (!mysqlConfig.user || !mysqlConfig.database) {
  console.error("Faltan DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD para MySQL.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const mysqlPool = mysql.createPool(mysqlConfig);

function mapComercioRowToModel(row) {
  const contacto = row.contacto || {};
  const tiempoCancelacion = row.tiempo_cancelacion ?? contacto?.tiempoCancelacion ?? 0;
  return {
    id: toNumber(row.id),
    nombre: row.nombre,
    siglas: row.siglas,
    slug: row.slug,
    color: row.color,
    textColor: row.text_color,
    activo: Boolean(row.activo),
    descripcion: row.descripcion || "",
    contacto: normalizeComercioContacto({
      ...contacto,
      tiempoCancelacion: typeof tiempoCancelacion === "number" ? tiempoCancelacion : 0,
    }),
    menu: row.menu || [],
    envios: row.envios || [],
    pagos: row.pagos || [],
    mitadItemRequerido: Boolean(row.mitad_item_requerido ?? contacto?.mitadItemRequerido ?? contacto?.mitadPizzaRequerida),
    forzarCierre: Boolean(row.forzar_cierre ?? contacto?.forzarCierre),
    avisoDemora: Boolean(contacto?.avisoDemora),
    deliverySuspendido: Boolean(contacto?.deliverySuspendido),
    softDeleted: Boolean(row.soft_deleted ?? contacto?._deleted),
    softDeletedAt: row.soft_deleted_at ?? contacto?._deletedAt ?? null,
    menuTema: row.menu_tema || "clasico",
    menuFuente: row.menu_fuente || "default",
    bannerEstilo: row.banner_estilo || "completo",
    logoUrl: row.logo_url || null,
    colorPrimario: row.color_primario || null,
    colorTexto: row.color_texto || null,
    colorFondo: row.color_fondo || null,
    colorCard: row.color_card || null,
    colorTextoGeneral: row.color_texto_general || null,
    colorBordeBtn: row.color_borde_btn || null,
  };
}

function mapPedidoRowToModel(row) {
  return {
    id: toNumber(row.id),
    comercioId: toNumber(row.comercio_id),
    estado: row.estado,
    hora: row.hora,
    createdAt: row.created_at || row.hora || null,
    updatedAt: row.updated_at || null,
    cliente: row.cliente || {},
    items: row.items || [],
    envio: row.envio || {},
    pago: row.pago || {},
    total: row.total,
    rechazado: Boolean(row.rechazado),
    urgente: Boolean(row.urgente),
    deliveryAt: row.delivery_at,
    deliveryUserId: row.delivery_user_id,
    notasInternas: row.notas_internas || null,
    notaInterna: row.nota_interna || null,
    notaInternaAt: row.nota_interna_at || null,
  };
}

function mapPanelUserRowToModel(row) {
  const role =
    row.role === "delivery"
      ? "delivery"
      : row.role === "comercio"
        ? "comercio"
        : row.role === "mozo"
          ? "mozo"
          : "superadmin";
  const comercioId = row.comercio_id != null ? toNumber(row.comercio_id, null) : null;
  return {
    id: row.user_id,
    role,
    comercioId,
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== false,
  };
}

function mapDeliveryUserRowToModel(row) {
  return {
    id: `du:${row.id}`,
    role: "delivery",
    comercioId: toNumber(row.comercio_id),
    nombre: row.nombre,
    usuario: row.usuario,
    passwordHash: row.password_hash || "",
    passwordSalt: row.password_salt || "",
    activo: row.activo !== false,
  };
}

async function fetchAll(table, orderBy = null) {
  let query = supabase.from(table).select("*");
  if (orderBy) query = query.order(orderBy);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

async function upsertComercios(rows) {
  for (const source of rows) {
    const row = mapComercioModelToDbRow(mapComercioRowToModel(source));
    await mysqlPool.query(
      `INSERT INTO comercios (id,nombre,siglas,slug,color,text_color,activo,descripcion,soft_deleted,soft_deleted_at,mitad_item_requerido,forzar_cierre,tiempo_cancelacion,contacto_json,menu_json,envios_json,pagos_json,menu_tema,menu_fuente,banner_estilo,logo_url,color_primario,color_texto,color_fondo,color_card,color_texto_general,color_borde_btn)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),siglas=VALUES(siglas),slug=VALUES(slug),color=VALUES(color),text_color=VALUES(text_color),activo=VALUES(activo),descripcion=VALUES(descripcion),soft_deleted=VALUES(soft_deleted),soft_deleted_at=VALUES(soft_deleted_at),mitad_item_requerido=VALUES(mitad_item_requerido),forzar_cierre=VALUES(forzar_cierre),tiempo_cancelacion=VALUES(tiempo_cancelacion),contacto_json=VALUES(contacto_json),menu_json=VALUES(menu_json),envios_json=VALUES(envios_json),pagos_json=VALUES(pagos_json),menu_tema=VALUES(menu_tema),menu_fuente=VALUES(menu_fuente),banner_estilo=VALUES(banner_estilo),logo_url=VALUES(logo_url),color_primario=VALUES(color_primario),color_texto=VALUES(color_texto),color_fondo=VALUES(color_fondo),color_card=VALUES(color_card),color_texto_general=VALUES(color_texto_general),color_borde_btn=VALUES(color_borde_btn),updated_at=CURRENT_TIMESTAMP`,
      Object.values(row),
    );
  }
}

async function upsertPedidos(rows) {
  for (const source of rows) {
    const row = mapPedidoModelToDbRow(mapPedidoRowToModel(source));
    await mysqlPool.query(
      `INSERT INTO pedidos (id,comercio_id,estado,hora,cliente_json,items_json,envio_json,pago_json,total,rechazado,urgente,delivery_at,delivery_user_id,created_at,updated_at,notas_internas,nota_interna,nota_interna_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE comercio_id=VALUES(comercio_id),estado=VALUES(estado),hora=VALUES(hora),cliente_json=VALUES(cliente_json),items_json=VALUES(items_json),envio_json=VALUES(envio_json),pago_json=VALUES(pago_json),total=VALUES(total),rechazado=VALUES(rechazado),urgente=VALUES(urgente),delivery_at=VALUES(delivery_at),delivery_user_id=VALUES(delivery_user_id),created_at=VALUES(created_at),updated_at=VALUES(updated_at),notas_internas=VALUES(notas_internas),nota_interna=VALUES(nota_interna),nota_interna_at=VALUES(nota_interna_at)`,
      [row.id,row.comercio_id,row.estado,row.hora,row.cliente_json,row.items_json,row.envio_json,row.pago_json,row.total,row.rechazado,row.urgente,row.delivery_at,row.delivery_user_id,row.created_at,row.updated_at || row.created_at,row.notas_internas,row.nota_interna,row.nota_interna_at],
    );
  }
}

async function upsertPanelUsers(rows) {
  for (const source of rows) {
    const row = mapPanelUserModelToDbRow(mapPanelUserRowToModel(source));
    await mysqlPool.query(
      `INSERT INTO panel_users (user_id,role,comercio_id,nombre,usuario,password_hash,password_salt,activo)
       VALUES (?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE role=VALUES(role),comercio_id=VALUES(comercio_id),nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=VALUES(activo),updated_at=CURRENT_TIMESTAMP`,
      [row.user_id,row.role,row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo],
    );
  }
}

async function upsertDeliveryUsers(rows) {
  for (const source of rows) {
    const row = mapDeliveryUserModelToDbRow(mapDeliveryUserRowToModel(source));
    if (row.id) {
      await mysqlPool.query(
        `INSERT INTO delivery_users (id,comercio_id,nombre,usuario,password_hash,password_salt,activo)
         VALUES (?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE comercio_id=VALUES(comercio_id),nombre=VALUES(nombre),usuario=VALUES(usuario),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=VALUES(activo),updated_at=CURRENT_TIMESTAMP`,
        [row.id,row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo],
      );
    } else {
      await mysqlPool.query(
        `INSERT INTO delivery_users (comercio_id,nombre,usuario,password_hash,password_salt,activo)
         VALUES (?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE nombre=VALUES(nombre),password_hash=VALUES(password_hash),password_salt=VALUES(password_salt),activo=VALUES(activo),updated_at=CURRENT_TIMESTAMP`,
        [row.comercio_id,row.nombre,row.usuario,row.password_hash,row.password_salt,row.activo],
      );
    }
  }
}

async function upsertPaymentSettings(rows) {
  for (const row of rows) {
    await mysqlPool.query(
      `INSERT INTO comercio_payment_settings (comercio_id,mp_public_key,mp_access_token,mp_use_sandbox,created_at,updated_at)
       VALUES (?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE mp_public_key=VALUES(mp_public_key),mp_access_token=VALUES(mp_access_token),mp_use_sandbox=VALUES(mp_use_sandbox),created_at=VALUES(created_at),updated_at=VALUES(updated_at)`,
      [row.comercio_id, row.mp_public_key || "", row.mp_access_token || "", row.mp_use_sandbox ? 1 : 0, row.created_at || new Date(), row.updated_at || row.created_at || new Date()],
    );
  }
}

async function upsertPushSubscriptions(rows) {
  for (const row of rows) {
    await mysqlPool.query(
      `INSERT INTO push_subscriptions (id,comercio_id,user_id,usuario,endpoint,p256dh,auth,enabled,user_agent,created_at,updated_at,last_seen_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE comercio_id=VALUES(comercio_id),user_id=VALUES(user_id),usuario=VALUES(usuario),endpoint=VALUES(endpoint),p256dh=VALUES(p256dh),auth=VALUES(auth),enabled=VALUES(enabled),user_agent=VALUES(user_agent),created_at=VALUES(created_at),updated_at=VALUES(updated_at),last_seen_at=VALUES(last_seen_at)`,
      [row.id, row.comercio_id || null, row.user_id || null, toLowerTrim(row.usuario) || null, row.endpoint, row.p256dh, row.auth, row.enabled !== false ? 1 : 0, String(row.user_agent || "").slice(0, 500), row.created_at || new Date(), row.updated_at || row.created_at || new Date(), row.last_seen_at || row.updated_at || row.created_at || new Date()],
    );
  }
}

async function upsertPushEvents(rows) {
  for (const row of rows) {
    await mysqlPool.query(
      `INSERT INTO pedido_push_events (pedido_id, notified_at)
       VALUES (?,?)
       ON DUPLICATE KEY UPDATE notified_at=VALUES(notified_at)`,
      [row.pedido_id, row.notified_at || new Date()],
    );
  }
}

async function countMysql(table) {
  const [rows] = await mysqlPool.query(`SELECT COUNT(*) AS count FROM ${table}`);
  return Number(rows?.[0]?.count || 0);
}

async function main() {
  console.log("Leyendo desde Supabase...");
  const [comercios, pedidos, panelUsers, deliveryUsers, paymentSettings, pushSubscriptions, pushEvents] = await Promise.all([
    fetchAll("comercios", "id"),
    fetchAll("pedidos", "created_at"),
    fetchAll("panel_users", "usuario"),
    fetchAll("delivery_users", "usuario"),
    fetchAll("comercio_payment_settings", "comercio_id"),
    fetchAll("push_subscriptions", "id"),
    fetchAll("pedido_push_events", "pedido_id"),
  ]);

  console.log(`Supabase: comercios=${comercios.length}, pedidos=${pedidos.length}, panel_users=${panelUsers.length}, delivery_users=${deliveryUsers.length}`);
  console.log(`Supabase: payment_settings=${paymentSettings.length}, push_subscriptions=${pushSubscriptions.length}, push_events=${pushEvents.length}`);

  console.log("Escribiendo en MySQL...");
  await upsertComercios(comercios);
  await upsertPanelUsers(panelUsers);
  await upsertDeliveryUsers(deliveryUsers);
  await upsertPaymentSettings(paymentSettings);
  await upsertPedidos(pedidos);
  await upsertPushSubscriptions(pushSubscriptions);
  await upsertPushEvents(pushEvents);

  const counts = {
    comercios: await countMysql("comercios"),
    pedidos: await countMysql("pedidos"),
    panel_users: await countMysql("panel_users"),
    delivery_users: await countMysql("delivery_users"),
    comercio_payment_settings: await countMysql("comercio_payment_settings"),
    push_subscriptions: await countMysql("push_subscriptions"),
    pedido_push_events: await countMysql("pedido_push_events"),
  };

  console.log("Migracion completa. Conteos en MySQL:");
  console.table(counts);
}

main()
  .catch((error) => {
    console.error("Fallo la migracion:", error?.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mysqlPool.end();
  });
