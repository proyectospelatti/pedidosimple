import "dotenv/config";

export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || "0.0.0.0",
  appBaseUrl: String(process.env.APP_BASE_URL || "").replace(/\/+$/, ""),
  mysql: {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "",
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  },
  mercadoPago: {
    timeoutMs: Number(process.env.MP_TIMEOUT_MS || 20000),
    subscriptionAccessToken: String(process.env.MP_SUBSCRIPTION_ACCESS_TOKEN || "").trim(),
    subscriptionPlanId: String(process.env.MP_SUBSCRIPTION_PLAN_ID || "").trim(),
    subscriptionWebhookSecret: String(process.env.MP_SUBSCRIPTION_WEBHOOK_SECRET || "").trim(),
  },
  webPush: {
    publicKey: String(process.env.WEB_PUSH_VAPID_PUBLIC_KEY || "").trim(),
    privateKey: String(process.env.WEB_PUSH_VAPID_PRIVATE_KEY || "").trim(),
    subject: String(process.env.WEB_PUSH_VAPID_SUBJECT || "mailto:admin@pedidosimple.online").trim(),
  },
  mail: {
    host: String(process.env.SMTP_HOST || "smtp.hostinger.com").trim(),
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true").trim().toLowerCase() !== "false",
    user: String(process.env.SMTP_USER || "noreply@pedidosimple.online").trim(),
    password: String(process.env.SMTP_PASSWORD || "").trim(),
    from: String(process.env.MAIL_FROM || "PedidoSimple <noreply@pedidosimple.online>").trim(),
    adminRecoveryEmail: String(process.env.ADMIN_RECOVERY_EMAIL || process.env.SMTP_USER || "").trim().toLowerCase(),
    resetTtlMinutes: Math.min(120, Math.max(10, Number(process.env.PASSWORD_RESET_TTL_MINUTES || 30))),
    verificationTtlMinutes: Math.min(10080, Math.max(30, Number(process.env.EMAIL_VERIFICATION_TTL_MINUTES || 1440))),
  },
};

export function hasMysqlConfig() {
  const { host, user, database } = config.mysql;
  return Boolean(host && user && database);
}
