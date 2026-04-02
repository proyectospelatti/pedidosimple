import { useMemo } from "react";

export default function VistaSeguimiento({ pedido, comercio, estados, ui, utils, onBack }) {
  const { Btn, Chip, Avatar, Divider, Dot, notify, S } = ui;
  const { timeAgo, getPagoEstadoInfo } = utils;

  const estadoActual = pedido?.estado;
  const pedidoRechazado = String(estadoActual || "").toLowerCase() === "rechazado" || pedido?.rechazado === true;
  const pagoInfo = typeof getPagoEstadoInfo === "function"
    ? getPagoEstadoInfo(pedido?.pago?.estado)
    : { label: "", color: "gray" };
  const ordenEstados = useMemo(() => (estados || []).map((e) => e.id), [estados]);
  const idxActual = Math.max(0, ordenEstados.findIndex((id) => id === estadoActual));
  const total = Number(pedido?.total || 0);

  const nombreComercio = comercio?.nombre || `Comercio #${pedido?.comercioId ?? "-"}`;
  const siglas = comercio?.siglas || "PD";
  const color = comercio?.color || "#E6F1FB";
  const textColor = comercio?.textColor || "#0C447C";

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

  function DoneIcon() {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 6L9 17l-5-5" stroke="#1D9E75" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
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
            El comercio marco este pedido como rechazado.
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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, marginTop: 8 }}>
        <span style={{ color: "var(--color-text-secondary)" }}>Pago ({pedido?.pago?.metodo || "-"})</span>
        {pagoInfo?.label ? <Chip c={pagoInfo.color || "gray"} small>{pagoInfo.label}</Chip> : <span>-</span>}
      </div>
    </div>

    <div style={{ display: "grid", gap: 8 }}>
      <Btn full onClick={copiarEnlace}>Copiar enlace de seguimiento</Btn>
    </div>
  </div>;
}
