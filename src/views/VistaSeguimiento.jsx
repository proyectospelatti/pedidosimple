import { useEffect, useMemo, useRef, useState } from "react";

export default function VistaSeguimiento({ pedido, comercio, estados, ui, utils, onBack, onRatePedido }) {
  const { Btn, Chip, Avatar, Divider, Dot, notify, S } = ui;
  const { timeAgo, getPagoEstadoInfo, getWhatsAppComprobanteUrl } = utils;

  const estadoActual = pedido?.estado;
  const pedidoRechazado = String(estadoActual || "").toLowerCase() === "rechazado" || pedido?.rechazado === true;
  const pagoInfo = typeof getPagoEstadoInfo === "function"
    ? getPagoEstadoInfo(pedido?.pago?.estado, pedido?.pago?.metodo)
    : { label: "", color: "gray" };
  const ordenEstados = useMemo(() => (estados || []).map((e) => e.id), [estados]);
  const idxActual = Math.max(0, ordenEstados.findIndex((id) => id === estadoActual));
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
        <path d="M20 6L9 17l-5-5" stroke="#1D9E75" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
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

  return <div style={{ maxWidth: 560, margin: "0 auto", padding: "24px 0" }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
      <Btn ghost small onClick={onBack}>Volver</Btn>
      <Chip c="teal" small>Tiempo real</Chip>
    </div>


    <div style={{ ...S.card, padding: "16px 18px", marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Avatar siglas={siglas} color={color} textColor={textColor} size={42} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 500 }}>{nombreComercio}</div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>Pedido #{String(pedido.id).padStart(4, "0")}  {timeAgo(pedido.hora)}</div>
        </div>
      </div>
      <Divider m="12px 0" />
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
        <div style={{ display: "grid", gap: 8 }}>
          {(estados || []).map((estado, i) => {
            const done = i < idxActual;
            const current = i === idxActual;
            return <div key={estado.id} style={{
              border: current ? "1px solid var(--color-text-primary)" : "1px solid var(--color-border-tertiary)",
              borderRadius: 12,
              padding: "10px 12px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: current ? "var(--color-background-secondary)" : "var(--color-background-primary)",
              opacity: done || current ? 1 : 0.65,
            }}>
              <div style={{ width: 18, display: "flex", justifyContent: "center", flexShrink: 0 }}>
                {done ? <DoneIcon /> : <Dot color={current ? "#1D9E75" : "var(--color-border-secondary)"} />}
              </div>
              <div style={{ flex: 1, fontSize: 14 }}>{estado.label}</div>
              {current && <Chip c={estado.color || "gray"} small>Actual</Chip>}
            </div>
          })}
        </div>
      )}
    </div>

    <div style={{ ...S.card, padding: "16px 18px", marginBottom: 12 }}>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>Cliente</div>
      <div style={{ fontSize: 15, fontWeight: 500 }}>{pedido?.cliente?.nombre || "-"}</div>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>{pedido?.cliente?.telefono || "-"}</div>
      <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>{pedido?.cliente?.direccion || "-"}</div>
      <Divider m="12px 0" />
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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, marginTop: 8 }}>
        <span style={{ color: "var(--color-text-secondary)" }}>Pago ({pedido?.pago?.metodo || "-"})</span>
        {pagoInfo?.label ? <Chip c={pagoInfo.color || "gray"} small>{pagoInfo.label}</Chip> : <span>-</span>}
      </div>
      {pedido?.pago?.transferencia && <>
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "0.5px solid var(--color-border-tertiary)", padding: "12px", background: "#E6F1FB", borderRadius: 8, borderLeft: "4px solid #0C447C" }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#0C447C", textTransform: "uppercase", letterSpacing: .7, marginBottom: 12 }}>🏦 Datos para transferencia</div>
          {pedido.pago.transferencia.alias && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 0", marginBottom: 10, borderBottom: "1px solid rgba(12, 68, 124, 0.2)" }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 500, color: "#0C447C", textTransform: "uppercase", letterSpacing: .5, marginBottom: 2 }}>Alias</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#0C447C" }}>{pedido.pago.transferencia.alias}</div>
            </div>
            <button onClick={() => { navigator.clipboard.writeText(pedido.pago.transferencia.alias); }} style={{ flexShrink: 0, background: "#0C447C", color: "#fff", border: "none", borderRadius: 6, padding: "6px 10px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>📋 Copiar</button>
          </div>}
          {pedido.pago.transferencia.cbu && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(12, 68, 124, 0.2)" }}><span style={{ color: "#0C447C", fontSize: 12, fontWeight: 600 }}>CBU</span><span style={{ textAlign: "right", fontWeight: 500, color: "#0C447C" }}>{pedido.pago.transferencia.cbu}</span></div>}
          {pedido.pago.transferencia.cuit && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(12, 68, 124, 0.2)" }}><span style={{ color: "#0C447C", fontSize: 12, fontWeight: 600 }}>CUIT</span><span style={{ textAlign: "right", fontWeight: 500, color: "#0C447C" }}>{pedido.pago.transferencia.cuit}</span></div>}
          {pedido.pago.transferencia.titular && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0" }}><span style={{ color: "#0C447C", fontSize: 12, fontWeight: 600 }}>Titular</span><span style={{ textAlign: "right", fontWeight: 500, color: "#0C447C" }}>{pedido.pago.transferencia.titular}</span></div>}
        </div>
        {pedido.pago.comprobanteWhatsapp && (pedido.pago?.comprobanteTransferenciaRecibido ?
          <div style={{ marginTop: 12, padding: "12px 14px", background: "#E8F5E9", border: "1px solid #4CAF50", borderRadius: 10, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 20 }}>✓</div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#1B5E20", textTransform: "uppercase", letterSpacing: .5, marginBottom: 2 }}>Comprobante acreditado</div>
              <div style={{ fontSize: 13, color: "#2E7D32" }}>Tu transferencia fue verificada</div>
            </div>
          </div>
          : <div style={{ marginTop: 12, padding: "12px 14px", background: "#F0F8F6", border: "1px solid #25D366", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#0B5E52", textTransform: "uppercase", letterSpacing: .5, marginBottom: 2 }}>Comprobante pendiente</div>
              <div style={{ fontSize: 13, color: "#0B5E52" }}>Envía el comprobante al comercio</div>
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
      <div style={{ ...S.card, padding: "16px 18px", marginBottom: 12, display: "grid", gap: 12, background: "linear-gradient(180deg, rgba(245,158,11,0.08), transparent 58%)" }}>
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
            <Btn full primary disabled={enviandoCalificacion || normalizeCalificacion(calificacionSeleccionada) == null} onClick={enviarCalificacion}>
              {enviandoCalificacion ? "Guardando..." : "Enviar calificacion"}
            </Btn>
          </>
        )}
      </div>
    )}

    <div style={{ display: "grid", gap: 8 }}>
      <Btn full onClick={copiarEnlace}>Copiar enlace de seguimiento</Btn>
    </div>
  </div>;
}
