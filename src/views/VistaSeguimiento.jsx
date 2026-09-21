import { useEffect, useMemo, useRef, useState } from "react";
import { MENU_FONTS } from "../ui/colors";
import { getDetalleCustomizaciones } from "../lib/pedidoCustomizations";

function parseThemeColor(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return null;
  const hex = match[1].length === 3
    ? match[1].split("").map((char) => `${char}${char}`).join("")
    : match[1];
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function themeColorToRgba(value, alpha, fallback) {
  const rgb = parseThemeColor(value);
  return rgb ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})` : fallback;
}

function themeLuminance(value) {
  const rgb = parseThemeColor(value);
  if (!rgb) return null;
  const channels = rgb.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return (0.2126 * channels[0]) + (0.7152 * channels[1]) + (0.0722 * channels[2]);
}

function readableThemeText(background, preferred, lightFallback = "#F8FAFC", darkFallback = "#17233D") {
  const backgroundLuminance = themeLuminance(background);
  const preferredLuminance = themeLuminance(preferred);
  if (backgroundLuminance == null) return preferred;
  if (preferredLuminance != null) {
    const light = Math.max(backgroundLuminance, preferredLuminance);
    const dark = Math.min(backgroundLuminance, preferredLuminance);
    if ((light + 0.05) / (dark + 0.05) >= 4.5) return preferred;
  }
  return backgroundLuminance < 0.35 ? lightFallback : darkFallback;
}

export default function VistaSeguimiento({ pedido, comercio, estados, ui, utils, onBack, onRatePedido }) {
  const { Chip, Avatar, Dot, notify, S } = ui;
  const { timeAgo, getPagoEstadoInfo, getWhatsAppComprobanteUrl } = utils;

  const estadoActual = pedido?.estado;
  const pedidoRechazado = String(estadoActual || "").toLowerCase() === "rechazado" || pedido?.rechazado === true;
  const pagoInfo = typeof getPagoEstadoInfo === "function"
    ? getPagoEstadoInfo(pedido?.pago?.estado, pedido?.pago?.metodo)
    : { label: "", color: "gray" };
  const ordenEstados = useMemo(() => (estados || []).map((e) => e.id), [estados]);
  const idxActual = Math.max(0, ordenEstados.findIndex((id) => id === estadoActual));
  const estadoActualInfo = (estados || []).find((estado) => estado.id === estadoActual) || null;
  const total = Number(pedido?.total || 0);
  const calificacionEtiquetas = {
    1: "Muy mala",
    2: "Mala",
    3: "Regular",
    4: "Buena",
    5: "Excelente",
  };

  const nombreComercio = comercio?.nombre || `Comercio #${pedido?.comercioId ?? "-"}`;
  const siglas = comercio?.siglas || "PD";
  const color = comercio?.color || "#E6F1FB";
  const textColor = comercio?.textColor || "#0C447C";
  const menuThemeId = String(comercio?.menuTema || "clasico");
  const isDarkTheme = menuThemeId === "oscuro";
  const isModernTheme = menuThemeId === "moderno";
  const isMinimalTheme = menuThemeId === "minimal";
  const isPesoTheme = menuThemeId === "peso";
  const trackingBackground = comercio?.colorFondo || (isPesoTheme ? "#F6F8FF" : isDarkTheme ? "#0F172A" : "#F8FAFC");
  const trackingCard = comercio?.colorCard || (isPesoTheme ? "#DCE7FA" : isDarkTheme ? "#1E293B" : "#FFFFFF");
  const preferredTrackingText = comercio?.colorTextoGeneral || (isPesoTheme ? "#171B80" : isDarkTheme ? "#F1F5F9" : "#17233D");
  const trackingText = readableThemeText(trackingCard, preferredTrackingText);
  const trackingPageText = readableThemeText(trackingBackground, preferredTrackingText);
  const trackingMuted = readableThemeText(trackingCard, isDarkTheme ? "#CBD5E1" : isPesoTheme ? "#3D4F83" : "#526078");
  const trackingPageMuted = readableThemeText(trackingBackground, isDarkTheme ? "#CBD5E1" : isPesoTheme ? "#3D4F83" : "#526078");
  const trackingAccent = comercio?.colorPrimario || (isPesoTheme ? "#2020D4" : isDarkTheme ? "#F1F5F9" : "#17233D");
  const trackingAccentText = readableThemeText(trackingAccent, comercio?.colorTexto || (isDarkTheme ? "#0F172A" : "#FFFFFF"));
  const trackingBorderColor = comercio?.colorBordeBtn || (isPesoTheme ? "#A9BDE6" : isDarkTheme ? "#475569" : themeColorToRgba(trackingText, 0.2, "rgba(15,23,42,0.14)"));
  const trackingSoft = themeColorToRgba(trackingAccent, isDarkTheme ? 0.2 : 0.1, isDarkTheme ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.06)");
  const trackingAccentBorder = themeColorToRgba(trackingAccent, isDarkTheme ? 0.5 : 0.28, trackingBorderColor);
  const trackingFont = MENU_FONTS.find((font) => font.id === (comercio?.menuFuente || "default"))?.family || "inherit";
  const trackingRadius = isMinimalTheme ? "10px" : isModernTheme ? "20px" : isPesoTheme ? "18px" : "16px";
  const trackingShadow = isMinimalTheme
    ? "none"
    : isPesoTheme
      ? "0 10px 28px rgba(9,14,95,0.16)"
      : isDarkTheme
        ? "0 14px 30px rgba(0,0,0,0.22)"
        : "0 12px 30px rgba(12,28,55,0.08)";
  const lastTrackingStateRef = useRef({ pedidoId: null, estado: "", pagoEstado: "" });
  const normalizeCalificacion = (value) => {
    const parsed = Math.floor(Number(value));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5) return null;
    return parsed;
  };
  const calificacionActual = normalizeCalificacion(
    pedido?.calificacion ?? pedido?.cliente?._pedidoCalificacion ?? pedido?.cliente?.calificacion,
  );
  const motivoRechazoTexto = String(
    pedido?.motivoRechazoTexto ?? pedido?.cliente?._motivoRechazoTexto ?? pedido?.cliente?.motivoRechazoTexto ?? "",
  ).trim();
  const estadoActualKey = normalizeKey(estadoActual);
  const puedeCalificar = estadoActualKey === "entregado" && !pedidoRechazado && calificacionActual == null;
  const [calificacionSeleccionada, setCalificacionSeleccionada] = useState(() => calificacionActual || 0);
  const [enviandoCalificacion, setEnviandoCalificacion] = useState(false);
  const calificacionAt = (() => {
    if (!pedido?.calificacionAt) return "";
    const parsed = new Date(pedido.calificacionAt);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
  })();

  function normalizeKey(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, "_")
      .trim();
  }

  useEffect(() => {
    setCalificacionSeleccionada(calificacionActual || 0);
    setEnviandoCalificacion(false);
  }, [pedido?.id, calificacionActual]);

  function pushClientNotification(title, body) {
    if (typeof window === "undefined" || typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    try {
      const n = new Notification(String(title || "Seguimiento del pedido"), {
        body: String(body || ""),
        tag: `tracking_${String(pedido?.id || "")}`,
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        renotify: true,
        silent: false,
      });
      n.onclick = () => {
        try { window.focus(); } catch {
          // ignore
        }
        n.close();
      };
      window.setTimeout(() => {
        try { n.close(); } catch {
          // ignore
        }
      }, 10000);
    } catch {
      // ignore notification failures
    }
  }

  useEffect(() => {
    const pedidoId = pedido?.id ?? null;
    if (!pedidoId) return;
    const estadoActualKey = normalizeKey(pedido?.estado);
    const pagoActualKey = normalizeKey(pedido?.pago?.estado);
    const prev = lastTrackingStateRef.current;

    if (prev.pedidoId !== pedidoId) {
      lastTrackingStateRef.current = { pedidoId, estado: estadoActualKey, pagoEstado: pagoActualKey };
      return;
    }

    const estadoCambio = prev.estado !== estadoActualKey;
    const pagoCambio = prev.pagoEstado !== pagoActualKey;
    if (!estadoCambio && !pagoCambio) return;

    lastTrackingStateRef.current = { pedidoId, estado: estadoActualKey, pagoEstado: pagoActualKey };

    if (estadoCambio) {
      const estadoInfo = (estados || []).find((e) => e.id === pedido?.estado);
      const estadoLabel = estadoInfo?.label || String(pedido?.estado || "Actualizado");
      const isRejected = estadoActualKey === "rechazado";
      const isDelivered = estadoActualKey === "entregado";
      const msg = isRejected
        ? (motivoRechazoTexto ? `Tu pedido fue rechazado: ${motivoRechazoTexto}` : "Tu pedido fue rechazado por el comercio.")
        : isDelivered
          ? "Tu pedido fue entregado."
          : `Tu pedido ahora esta: ${estadoLabel}.`;
      const tone = isRejected ? "error" : isDelivered ? "success" : "info";
      if (typeof notify === "function") notify(msg, tone);
      pushClientNotification(`${nombreComercio} - estado actualizado`, msg);
    }

    if (pagoCambio) {
      if (pagoActualKey === "acreditado" || pagoActualKey === "rechazado") {
        const pagoInfoActual = typeof getPagoEstadoInfo === "function"
          ? getPagoEstadoInfo(pedido?.pago?.estado, pedido?.pago?.metodo)
          : null;
        const pagoMsg = pagoActualKey === "acreditado"
          ? "Pago acreditado correctamente."
          : "El pago fue rechazado.";
        const tone = pagoActualKey === "acreditado" ? "success" : "error";
        if (typeof notify === "function") {
          notify(
            pagoInfoActual?.label
              ? `${pagoMsg} Estado: ${pagoInfoActual.label}.`
              : pagoMsg,
            tone,
          );
        }
        pushClientNotification(`${nombreComercio} - pago actualizado`, pagoMsg);
      }
    }
  }, [pedido?.id, pedido?.estado, pedido?.pago?.estado, pedido?.pago?.metodo, estados, notify, getPagoEstadoInfo, nombreComercio, motivoRechazoTexto]);

  async function copiarEnlace() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      if (typeof notify === "function") {
        notify("Enlace de seguimiento copiado.", "success");
      } else {
        window.alert("Enlace de seguimiento copiado.");
      }
    } catch {
      if (typeof notify === "function") {
        notify("No se pudo copiar el enlace.", "error");
      } else {
        window.alert("No se pudo copiar el enlace.");
      }
    }
  }

  async function copiarDatoTransferencia(value, label) {
    const text = String(value || "").trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (typeof notify === "function") notify(`${label} copiado.`, "success");
    } catch {
      if (typeof notify === "function") notify(`No se pudo copiar ${label.toLowerCase()}.`, "error");
    }
  }

  async function enviarCalificacion() {
    if (!puedeCalificar) return;
    const score = normalizeCalificacion(calificacionSeleccionada);
    if (score == null) {
      if (typeof notify === "function") notify("Selecciona una calificacion entre 1 y 5.", "warning");
      return;
    }
    if (typeof onRatePedido !== "function") {
      if (typeof notify === "function") notify("No se pudo guardar la calificacion en este momento.", "error");
      return;
    }
    setEnviandoCalificacion(true);
    try {
      const result = await onRatePedido(pedido?.id, score);
      if (!result?.ok) {
        const message = String(result?.error?.message || "No se pudo guardar la calificacion.");
        if (typeof notify === "function") notify(message, "error");
        return;
      }
      if (typeof notify === "function") notify("Gracias por tu calificacion.", "success");
    } finally {
      setEnviandoCalificacion(false);
    }
  }

  function DoneIcon() {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 6L9 17l-5-5" stroke={trackingAccent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  function StarIcon({ filled = false, size = 20 }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 2.7l2.8 5.67 6.26.91-4.53 4.42 1.07 6.24L12 16.97 6.4 19.94l1.07-6.24L2.94 9.28l6.26-.91L12 2.7z"
          fill={filled ? "#F59E0B" : "transparent"}
          stroke={filled ? "#F59E0B" : "var(--color-text-tertiary)"}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return <div className="public-live-tracking" style={{
    "--tracking-bg": trackingBackground,
    "--tracking-card": trackingCard,
    "--tracking-text": trackingText,
    "--tracking-page-text": trackingPageText,
    "--tracking-muted": trackingMuted,
    "--tracking-page-muted": trackingPageMuted,
    "--tracking-accent": trackingAccent,
    "--tracking-accent-text": trackingAccentText,
    "--tracking-border": trackingBorderColor,
    "--tracking-accent-border": trackingAccentBorder,
    "--tracking-soft": trackingSoft,
    "--tracking-radius": trackingRadius,
    "--tracking-shadow": trackingShadow,
    "--color-background-primary": trackingCard,
    "--color-background-secondary": trackingSoft,
    "--color-text-primary": trackingText,
    "--color-text-secondary": trackingMuted,
    "--color-text-tertiary": trackingMuted,
    "--color-border-secondary": trackingBorderColor,
    "--color-border-tertiary": trackingBorderColor,
    minHeight: "100vh",
    padding: "24px clamp(12px, 4vw, 24px)",
    background: trackingBackground,
    color: trackingPageText,
    fontFamily: trackingFont,
  }}>
    <div className="public-live-tracking__topbar">
      <button type="button" className="public-live-tracking__back" onClick={onBack}>
        <span aria-hidden="true">←</span> Volver al menú
      </button>
      <span className="public-live-tracking__live"><i />Tiempo real</span>
    </div>

    <section className="public-live-tracking__status" style={{ ...S.card, background: trackingCard, color: trackingText, border: `1px solid ${trackingBorderColor}`, borderRadius: trackingRadius, boxShadow: trackingShadow }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Avatar siglas={siglas} color={color} textColor={textColor} size={42} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 500 }}>{nombreComercio}</div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>Pedido #{String(pedido.id).padStart(4, "0")}  {timeAgo(pedido.hora)}</div>
        </div>
      </div>
      <div className="public-live-tracking__divider" />
      {!pedidoRechazado && <div className="public-live-tracking__current">
        <span className="public-live-tracking__current-icon"><i /></span>
        <div><small>Estado actual</small><strong>Pedido: {estadoActualInfo?.label || String(estadoActual || "Pendiente")}</strong><p>Esta pantalla se actualiza automáticamente.</p></div>
      </div>}
      {pedidoRechazado ? (
        <div style={{
          border: "1px solid var(--color-border-danger)",
          borderRadius: 12,
          padding: "12px 14px",
          background: "var(--color-background-danger)",
          display: "grid",
          gap: 6,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Dot color="#E5484D" />
            <span style={{ fontSize: 14, fontWeight: 600 }}>Pedido rechazado</span>
            <Chip c="red" small>Actual</Chip>
          </div>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
            {motivoRechazoTexto ? `Motivo: ${motivoRechazoTexto}` : "El comercio marco este pedido como rechazado."}
          </div>
        </div>
      ) : (
        <div className="public-live-tracking__timeline">
          {(estados || []).map((estado, i) => {
            const done = i < idxActual;
            const current = i === idxActual;
            return <div className={`public-live-tracking__timeline-step${current ? " is-current" : ""}${done ? " is-done" : ""}`} key={estado.id} style={{
              border: current ? `1px solid ${trackingAccentBorder}` : `1px solid ${trackingBorderColor}`,
              background: current ? trackingSoft : trackingCard,
              opacity: done || current ? 1 : 0.65,
            }}>
              <div style={{ width: 18, display: "flex", justifyContent: "center", flexShrink: 0 }}>
                {done ? <DoneIcon /> : <Dot color={current ? trackingAccent : trackingBorderColor} />}
              </div>
              <div style={{ flex: 1, fontSize: 14 }}>{estado.label}</div>
              {current && <Chip c={estado.color || "gray"} small>Actual</Chip>}
            </div>
          })}
        </div>
      )}
    </section>

    <div className="public-live-tracking__card" style={{ ...S.card, padding: "16px 18px", marginBottom: 12, background: trackingCard, color: trackingText, border: `1px solid ${trackingBorderColor}`, borderRadius: trackingRadius, boxShadow: trackingShadow }}>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>Cliente</div>
      <div style={{ fontSize: 15, fontWeight: 500 }}>{pedido?.cliente?.nombre || "-"}</div>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>{pedido?.cliente?.telefono || "-"}</div>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>{pedido?.cliente?.direccion || "-"}</div>
      {Array.isArray(pedido?.items) && pedido.items.length > 0 && (
        <div style={{ margin: "12px 0", paddingTop: 12, borderTop: `1px solid ${trackingBorderColor}`, display: "grid", gap: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: trackingMuted, textTransform: "uppercase", letterSpacing: 0.6 }}>Productos</div>
          {pedido.items.map((it, idx) => {
            const custom = getDetalleCustomizaciones(it, comercio?.menu);
            return (
              <div key={idx} style={{ display: "grid", gap: 4, fontSize: 13, paddingBottom: idx < pedido.items.length - 1 ? 8 : 0, borderBottom: idx < pedido.items.length - 1 ? `1px dashed ${trackingBorderColor}` : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <span style={{ color: trackingText }}><strong style={{ color: trackingAccent }}>{it.qty}x</strong> {it.nombre}</span>
                  <span style={{ fontWeight: 600, color: trackingText, whiteSpace: "nowrap" }}>$ {Number((it.precio || 0) * (it.qty || 1)).toLocaleString("es-AR")}</span>
                </div>
                {custom.hasCustomizations && (
                  <div style={{ paddingLeft: 18, display: "grid", gap: 3, fontSize: 12, color: trackingMuted }}>
                    {custom.grupos.map((grp, gIdx) => (
                      <div key={gIdx} style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "baseline" }}>
                        <span style={{ fontWeight: 600, color: trackingText }}>{grp.nombre}:</span>
                        <span>{grp.items.map((i) => i.extra > 0 ? `${i.nombre} (+$ ${Number(i.extra).toLocaleString("es-AR")})` : i.nombre).join(", ")}</span>
                      </div>
                    ))}
                    {custom.quitados.length > 0 && (
                      <div style={{ color: "#E5484D", fontWeight: 600 }}>
                        Sin: {custom.quitados.map((q) => q.nombre).join(", ")}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="public-live-tracking__divider" />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
        <span style={{ color: "var(--color-text-secondary)" }}>Total</span>
        <span style={{ fontWeight: 500 }}>$ {total.toLocaleString("es-AR")}</span>
      </div>
      {Number(pedido?.pago?.descuentoCupon || 0) > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 8 }}>
          <span style={{ color: "var(--color-text-secondary)" }}>Cupon {pedido?.pago?.cupon?.codigo || ""}</span>
          <span style={{ fontWeight: 700, color: "#16A34A" }}>- $ {Number(pedido.pago.descuentoCupon).toLocaleString("es-AR")}</span>
        </div>
      )}
      {Number(pedido?.pago?.recargoMonto || 0) > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 8 }}>
          <span style={{ color: "var(--color-text-secondary)" }}>Recargo {pedido?.pago?.metodo || "pago"}{pedido?.pago?.recargoPorcentaje ? ` (${pedido.pago.recargoPorcentaje}%)` : ""}</span>
          <span style={{ fontWeight: 700, color: "var(--color-text-primary)" }}>+ $ {Number(pedido.pago.recargoMonto).toLocaleString("es-AR")}</span>
        </div>
      )}
      {Number(pedido?.pago?.descuentoMonto || 0) > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 8 }}>
          <span style={{ color: "var(--color-text-secondary)" }}>Descuento {pedido?.pago?.metodo || "pago"}{pedido?.pago?.descuentoPorcentaje ? ` (${pedido.pago.descuentoPorcentaje}%)` : ""}</span>
          <span style={{ fontWeight: 700, color: "#16A34A" }}>- $ {Number(pedido.pago.descuentoMonto).toLocaleString("es-AR")}</span>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, marginTop: 8 }}>
        <span style={{ color: "var(--color-text-secondary)" }}>Pago ({pedido?.pago?.metodo || "-"})</span>
        {pagoInfo?.label ? <Chip c={pagoInfo.color || "gray"} small>{pagoInfo.label}</Chip> : <span>-</span>}
      </div>
      {pedido?.pago?.transferencia && <>
        <div className="public-live-transfer">
          <div className="public-live-transfer__title"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg><span>Datos para transferencia</span></div>
          {pedido.pago.transferencia.alias && <div className="public-live-transfer__row">
            <div>
              <span>Alias</span>
              <strong>{pedido.pago.transferencia.alias}</strong>
            </div>
            <button onClick={() => copiarDatoTransferencia(pedido.pago.transferencia.alias, "Alias")}>Copiar</button>
          </div>}
          {pedido.pago.transferencia.cbu && <div className="public-live-transfer__row"><div><span>CBU / CVU</span><strong>{pedido.pago.transferencia.cbu}</strong></div><button onClick={() => copiarDatoTransferencia(pedido.pago.transferencia.cbu, "CBU")}>Copiar</button></div>}
          {pedido.pago.transferencia.cuit && <div className="public-live-transfer__row"><div><span>CUIT</span><strong>{pedido.pago.transferencia.cuit}</strong></div><button onClick={() => copiarDatoTransferencia(pedido.pago.transferencia.cuit, "CUIT")}>Copiar</button></div>}
          {pedido.pago.transferencia.titular && <div className="public-live-transfer__row"><div><span>Titular</span><strong>{pedido.pago.transferencia.titular}</strong></div></div>}
        </div>
        {pedido.pago.comprobanteWhatsapp && (pedido.pago?.comprobanteTransferenciaRecibido ?
          <div style={{ marginTop: 12, padding: "12px 14px", background: trackingSoft, border: `1px solid ${trackingAccentBorder}`, borderRadius: 10, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 20, color: trackingAccent }}>✓</div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: trackingText, textTransform: "uppercase", letterSpacing: .5, marginBottom: 2 }}>Comprobante acreditado</div>
              <div style={{ fontSize: 13, color: trackingMuted }}>Tu transferencia fue verificada</div>
            </div>
          </div>
          : <div style={{ marginTop: 12, padding: "12px 14px", background: trackingSoft, border: `1px solid ${trackingAccentBorder}`, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: trackingText, textTransform: "uppercase", letterSpacing: .5, marginBottom: 2 }}>Comprobante pendiente</div>
              <div style={{ fontSize: 13, color: trackingMuted }}>Envía el comprobante al comercio</div>
            </div>
            <a href={typeof getWhatsAppComprobanteUrl === "function" ? getWhatsAppComprobanteUrl(pedido.pago.comprobanteWhatsapp, `Hola!, te adjunto el comprobante de transferencia, Pedido N° ${String(pedido.id).padStart(4, "0")}`) : "#"} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "#fff", background: "#25D366", borderRadius: 8, padding: "10px 14px", textDecoration: "none", flexShrink: 0, whiteSpace: "nowrap" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11.5a8.5 8.5 0 10-15.5 4.8L4 21l4.9-1.3A8.5 8.5 0 1020 11.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M9.6 8.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4.2.5.8 1.9.9 2 .1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.2.3.7 1.2 1.8 1.9 1.4.9 2.5 1.2 2.8 1.3.3.1.5.1.7-.1l.8-.9c.2-.2.4-.3.7-.2.2.1 1.6.8 1.9.9.3.1.4.2.5.3.1.1.1.7-.2 1.3-.3.6-1.6 1.2-2.2 1.3-.6.1-1.4.1-2.3-.2-.5-.2-1.1-.5-1.9-.9-3.4-1.9-5.6-5.1-5.8-5.3-.2-.2-1.4-1.8-1.4-3.4 0-1.6.8-2.4 1.1-2.7z" fill="currentColor" /></svg>
              Enviar comprobante
            </a>
          </div>
        )}
      </>}
    </div>


    {(estadoActualKey === "entregado" && !pedidoRechazado) && (
      <div className="public-live-tracking__card" style={{ ...S.card, padding: "16px 18px", marginBottom: 12, display: "grid", gap: 12, background: trackingCard, color: trackingText, border: `1px solid ${trackingBorderColor}`, borderRadius: trackingRadius, boxShadow: trackingShadow }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Calificacion del pedido</div>
          <Chip c="amber" small>1 a 5 estrellas</Chip>
        </div>
        {calificacionActual != null ? (
          <>
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {[1, 2, 3, 4, 5].map((score) => (
                  <StarIcon key={score} filled={score <= calificacionActual} size={21} />
                ))}
                <span style={{ fontSize: 16, fontWeight: 700, color: "#92400E", marginLeft: 4 }}>{calificacionActual}/5</span>
              </div>
              <div style={{ display: "inline-flex" }}>
                <Chip c="blue" small>{calificacionEtiquetas[calificacionActual]}</Chip>
              </div>
            </div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
              Ya calificaste este pedido{calificacionAt ? ` (${calificacionAt})` : ""}.
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
              Tu opinion nos ayuda a mejorar. ¿Como estuvo tu experiencia?
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              {[1, 2, 3, 4, 5].map((score) => {
                const active = Number(calificacionSeleccionada) === score;
                const selected = normalizeCalificacion(calificacionSeleccionada);
                return (
                  <button
                    key={score}
                    type="button"
                    disabled={enviandoCalificacion}
                    onClick={() => setCalificacionSeleccionada(score)}
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      border: active ? "1px solid #F59E0B" : "1px solid var(--color-border-secondary)",
                      background: active ? "rgba(245,158,11,0.16)" : "var(--color-background-primary)",
                      color: active ? "#92400E" : "var(--color-text-primary)",
                      fontWeight: 700,
                      cursor: enviandoCalificacion ? "default" : "pointer",
                      fontFamily: "inherit",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: active ? "0 6px 16px rgba(245,158,11,0.25)" : "none",
                      transform: active ? "translateY(-1px)" : "none",
                      transition: "all 0.16s ease",
                    }}
                    aria-label={`Puntuar ${score} estrella${score === 1 ? "" : "s"}`}
                    title={`${score}/5`}
                  >
                    <StarIcon filled={active || (selected != null && score <= selected)} size={24} />
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: 12, color: "var(--color-text-secondary)", textAlign: "center" }}>
              {normalizeCalificacion(calificacionSeleccionada)
                ? `${calificacionSeleccionada}/5 · ${calificacionEtiquetas[calificacionSeleccionada]}`
                : "Selecciona un puntaje"}
            </div>
            <button type="button" className="public-live-tracking__primary" disabled={enviandoCalificacion || normalizeCalificacion(calificacionSeleccionada) == null} onClick={enviarCalificacion}>
              {enviandoCalificacion ? "Guardando..." : "Enviar calificacion"}
            </button>
          </>
        )}
      </div>
    )}

    <div style={{ display: "grid", gap: 8 }}>
      <button type="button" className="public-live-tracking__copy-link" onClick={copiarEnlace}>Copiar enlace de seguimiento</button>
    </div>
  </div>;
}
