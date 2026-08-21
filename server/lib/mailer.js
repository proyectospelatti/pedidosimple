import nodemailer from "nodemailer";
import { config } from "./config.js";

let transporter = null;

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getTransporter() {
  if (!config.mail.user || !config.mail.password) {
    throw new Error("Falta configurar SMTP_USER y SMTP_PASSWORD.");
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure,
      auth: { user: config.mail.user, pass: config.mail.password },
    });
  }
  return transporter;
}

function emailLayout({ title, intro, actionLabel, actionUrl, note }) {
  const safeTitle = escapeHtml(title);
  const safeIntro = escapeHtml(intro);
  const safeActionLabel = escapeHtml(actionLabel);
  const safeActionUrl = escapeHtml(actionUrl);
  const safeNote = escapeHtml(note);
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f3f6fb;font-family:Arial,sans-serif;color:#152033"><div style="max-width:580px;margin:0 auto;padding:28px 16px"><div style="background:#10274a;color:#fff;border-radius:18px 18px 0 0;padding:22px 26px;font-size:20px;font-weight:800">PedidoSimple</div><div style="background:#fff;border:1px solid #dce4ef;border-top:0;border-radius:0 0 18px 18px;padding:28px 26px"><h1 style="margin:0 0 14px;font-size:24px;color:#10274a">${safeTitle}</h1><p style="margin:0;color:#5f6d82;line-height:1.6">${safeIntro}</p><p style="margin:26px 0"><a href="${safeActionUrl}" style="display:inline-block;padding:14px 20px;border-radius:11px;background:#3157d6;color:#fff;text-decoration:none;font-weight:800">${safeActionLabel}</a></p><p style="margin:0;color:#7a849b;font-size:13px;line-height:1.55">${safeNote}</p><p style="margin:18px 0 0;color:#98a1b1;font-size:11px;word-break:break-all">${safeActionUrl}</p></div></div></body></html>`;
}

export async function sendPasswordResetEmail({ to, displayName, resetUrl, expiresMinutes }) {
  const name = String(displayName || "").trim();
  return getTransporter().sendMail({
    from: config.mail.from,
    to,
    subject: "Recuperá tu acceso a PedidoSimple",
    text: `${name ? `Hola ${name}. ` : ""}Recibimos una solicitud para cambiar tu contraseña. Abrí este enlace: ${resetUrl}. Vence en ${expiresMinutes} minutos. Si no fuiste vos, ignorá este correo.`,
    html: emailLayout({
      title: "Recuperá tu contraseña",
      intro: `${name ? `Hola ${name}. ` : ""}Recibimos una solicitud para cambiar la contraseña de tu cuenta.`,
      actionLabel: "Crear una nueva contraseña",
      actionUrl: resetUrl,
      note: `El enlace vence en ${expiresMinutes} minutos y funciona una sola vez. Si no solicitaste el cambio, podés ignorar este correo.`,
    }),
  });
}

export async function sendVerificationEmail({ to, displayName, verificationUrl, expiresMinutes }) {
  const name = String(displayName || "").trim();
  return getTransporter().sendMail({
    from: config.mail.from,
    to,
    subject: "Verificá tu correo en PedidoSimple",
    text: `${name ? `Hola ${name}. ` : ""}Confirmá tu correo para activar el acceso: ${verificationUrl}. El enlace vence en ${expiresMinutes} minutos.`,
    html: emailLayout({
      title: "Confirmá tu correo",
      intro: `${name ? `Hola ${name}. ` : ""}Solo falta confirmar esta dirección para habilitar el acceso a tu comercio.`,
      actionLabel: "Verificar mi correo",
      actionUrl: verificationUrl,
      note: `El enlace vence en ${expiresMinutes} minutos y funciona una sola vez. Si no creaste esta cuenta, podés ignorar el mensaje.`,
    }),
  });
}
