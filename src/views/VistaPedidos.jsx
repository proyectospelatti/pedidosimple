import { useState } from "react";
import {
  AppCard,
  ResponsiveTabs,
  SecondaryButton,
  SectionHeader,
} from "../ui/designSystem";

export default function VistaPedidos({
  comercioId,
  comercioNombre,
  pedidos,
  onUpdatePedido,
  isMobile,
  estados,
  ui,
  utils,
}) {
  const [filtro, setFiltro] = useState("activos");
  const [detalle, setDetalle] = useState(null);
  const ESTADOS = estados || [];
  const { Btn, Chip, Divider, Modal, notify, askConfirm } = ui;
  const { timeAgo, getPagoEstadoInfo } = utils;
  const isRejected = (p) => String(p?.estado || "").toLowerCase() === "rechazado" || p?.rechazado === true;
  const isClosed = (p) => String(p?.estado || "").toLowerCase() === "entregado" || isRejected(p);

  const misPedidos = pedidos.filter((p) => p.comercioId === comercioId);
  const activos = misPedidos.filter((p) => !isClosed(p));
  const historial = misPedidos.filter((p) => isClosed(p));
  const visibles = filtro === "activos" ? activos : historial;
  const now = Date.now();

  const pedidosHoy = misPedidos.filter((p) => {
    const fecha = new Date(p.hora);
    const hoy = new Date();
    return (
      fecha.getFullYear() === hoy.getFullYear() &&
      fecha.getMonth() === hoy.getMonth() &&
      fecha.getDate() === hoy.getDate()
    );
  });
  const activosHoy = pedidosHoy.filter((p) => !isClosed(p));
  const nuevosHoy = pedidosHoy.filter((p) => p.estado === "pendiente").length;
  const enCursoHoy = pedidosHoy.filter((p) => p.estado === "preparado" || p.estado === "listo").length;
  const enCaminoHoy = pedidosHoy.filter((p) => p.estado === "en_camino").length;
  const tiempoPromedio = activosHoy.length > 0
    ? Math.max(1, Math.round(activosHoy.reduce((acc, p) => acc + ((now - new Date(p.hora).getTime()) / 60000), 0) / activosHoy.length))
    : 0;

  function nextEstado(pedido) {
    const est = ESTADOS.find((e) => e.id === pedido.estado);
    if (!est?.next) return;
    onUpdatePedido(pedido.id, { estado: est.next });
  }
  function rechazar(id, opts = {}) {
    const executeReject = () => {
      onUpdatePedido(id, { estado: "rechazado", rechazado: true });
      if (typeof opts.onRejected === "function") opts.onRejected();
    };

    if (typeof askConfirm === "function") {
      askConfirm({
        title: "Rechazar pedido",
        message: "Este pedido se marcara como rechazado. Esta accion no se puede deshacer. Queres continuar?",
        confirmLabel: "Si, rechazar",
        cancelLabel: "Cancelar",
        onConfirm: executeReject,
        danger: true,
      });
      return;
    }

    const confirmed = typeof window === "undefined"
      ? true
      : window.confirm("Este pedido se marcara como rechazado. Esta accion no se puede deshacer. Queres continuar?");
    if (confirmed) executeReject();
  }
  function fmtMoney(v) {
    return Number(v || 0).toLocaleString("es-AR");
  }
  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }
  function imprimirTicket(pedido) {
    if (typeof window === "undefined") return;
    const win = window.open("", "_blank", "width=420,height=760");
    if (!win) {
      if (typeof notify === "function") {
        notify("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.", "error");
      } else {
        window.alert("No se pudo abrir la ventana de impresion. Habilita popups para esta pagina.");
      }
      return;
    }

    const fecha = new Date(pedido.hora).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
    const totalItems = (pedido.items || []).reduce((acc, it) => acc + Number(it.qty || 0), 0);
    const itemsHtml = (pedido.items || []).map((it) => {
      const subtotal = Number(it.precio || 0) * Number(it.qty || 0);
      return `
        <div class="item">
          <div class="row strong"><span>${esc(it.nombre)} x${esc(it.qty)}</span><span>$ ${fmtMoney(subtotal)}</span></div>
          <div class="row muted"><span>Unitario</span><span>$ ${fmtMoney(it.precio)}</span></div>
          ${(it.ingredientes || []).length > 0 ? `<div class="ing">${esc(it.ingredientes.join(", "))}</div>` : ""}
        </div>
      `;
    }).join("");

    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Ticket Pedido #${String(pedido.id).padStart(4, "0")}</title>
    <style>
      @page { size: 80mm auto; margin: 3mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        width: 74mm;
        font-family: "Courier New", monospace;
        font-size: 12px;
        color: #111;
      }
      .t { text-align: center; }
      .strong { font-weight: 700; }
      .muted { color: #444; }
      .sep { border-top: 1px dashed #000; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; gap: 8px; }
      .item { margin-bottom: 7px; }
      .ing { font-size: 11px; color: #333; margin-top: 2px; }
      .total { font-size: 15px; font-weight: 700; margin-top: 4px; }
      .foot { margin-top: 10px; text-align: center; font-size: 11px; }
    </style>
  </head>
  <body>
    <div class="t strong">${esc(comercioNombre || "Comercio")}</div>
    <div class="t">Ticket pedido #${String(pedido.id).padStart(4, "0")}</div>
    <div class="t muted">${esc(fecha)}</div>
    <div class="sep"></div>
    <div><span class="strong">Cliente:</span> ${esc(pedido.cliente?.nombre || "-")}</div>
    <div class="muted">Tel: ${esc(pedido.cliente?.telefono || "-")}</div>
    <div class="muted">${esc(pedido.cliente?.direccion || "-")}</div>
    ${String(pedido.cliente?.comentario || "").trim() ? `<div class="muted"><span class="strong">Comentario:</span> ${esc(String(pedido.cliente?.comentario || "").trim())}</div>` : ""}
    <div class="sep"></div>
    <div class="row"><span>Items</span><span>${totalItems}</span></div>
    ${itemsHtml}
    <div class="sep"></div>
    <div class="row"><span>Envio</span><span>${esc(pedido.envio?.tipo || "-")}</span></div>
    <div class="row"><span>Costo envio</span><span>${pedido.envio?.costo === 0 ? "Gratis" : `$ ${fmtMoney(pedido.envio?.costo)}`}</span></div>
    <div class="row"><span>Pago</span><span>${esc(pedido.pago?.metodo || "-")}</span></div>
    ${Number(pedido.pago?.montoCon) > 0 ? `<div class="row"><span>Paga con</span><span>$ ${fmtMoney(pedido.pago?.montoCon)}</span></div>` : ""}
    ${Number(pedido.pago?.cambio) > 0 ? `<div class="row"><span>Cambio</span><span>$ ${fmtMoney(pedido.pago?.cambio)}</span></div>` : ""}
    <div class="sep"></div>
    <div class="row total"><span>Total</span><span>$ ${fmtMoney(pedido.total)}</span></div>
    <div class="foot">Gracias</div>
  </body>
</html>`);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
      win.close();
    }, 250);
  }

  const estadoChip = (p) => {
    if (isRejected(p)) return <Chip c="red">Rechazado</Chip>;
    const e = ESTADOS.find((x) => x.id === p.estado);
    return <Chip c={e?.color || "gray"}>{e?.label || p.estado}</Chip>;
  };

  const pendientes = activos.filter((p) => p.estado === "pendiente").length;
  const PEDIDOS_TABS = [{ id: "activos", label: "Activos", badge: pendientes }, { id: "historial", label: "Historial" }];

  return <div>
    <SectionHeader title="Pedidos" subtitle={pendientes > 0 ? `${pendientes} nuevo${pendientes > 1 ? "s" : ""}` : "Sin pendientes nuevos"} sx={{ mb: 1.5 }} />
    <ResponsiveTabs tabs={PEDIDOS_TABS} value={filtro} onChange={setFiltro} sx={{ mb: 2.25 }} />
    <div style={{ display: "grid", gap: 8, gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)", marginBottom: 14 }}>
      {[
        { label: "Nuevos", value: nuevosHoy, tone: "amber", hint: "pendientes" },
        { label: "En curso", value: enCursoHoy, tone: "blue", hint: "preparando/listo" },
        { label: "En camino", value: enCaminoHoy, tone: "teal", hint: "despachados" },
        { label: "Tiempo promedio", value: `${tiempoPromedio} min`, tone: "gray", hint: "activos de hoy" },
      ].map((card) => (
        <AppCard key={card.label} sx={{ p: "10px 12px", display: "grid", gap: 0.6 }}>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{card.label}</div>
          <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.1 }}>{card.value}</div>
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <Chip c={card.tone} small>{card.hint}</Chip>
          </div>
        </AppCard>
      ))}
    </div>

    {visibles.length === 0 && <div style={{ textAlign: "center", padding: "40px 0", color: "var(--color-text-secondary)" }}>
      <div style={{ fontSize: 32, marginBottom: 8, opacity: .25 }}></div>
      <div style={{ fontSize: 13 }}>{filtro === "activos" ? "No hay pedidos activos." : "Sin historial de pedidos."}</div>
    </div>}

    <div style={{ display: "grid", gap: 10 }}>
      {visibles.sort((a, b) => new Date(b.hora) - new Date(a.hora)).map((ped) => {
        const est = ESTADOS.find((e) => e.id === ped.estado);
        const comentarioPedido = String(ped.cliente?.comentario || "").trim();
        const pagoInfo = typeof getPagoEstadoInfo === "function"
          ? getPagoEstadoInfo(ped.pago?.estado)
          : { label: "", color: "gray" };
        return <AppCard key={ped.id} sx={{ overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "13px 16px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ fontWeight: 500, fontSize: 15 }}>#{String(ped.id).padStart(4, "0")}</span>
                {estadoChip(ped)}
                <span style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginLeft: "auto" }}>{timeAgo(ped.hora)}</span>
              </div>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 2 }}>
                <span style={{ fontWeight: 400, color: "var(--color-text-primary)" }}>{ped.cliente.nombre}</span>
                {"  "}{ped.cliente.direccion}
              </div>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>
                {ped.items.map((i) => `${i.nombre} ${i.qty}`).join(", ")}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                <span style={{ fontSize: 14, fontWeight: 500 }}>$ {ped.total.toLocaleString("es-AR")}</span>
                <Chip c="gray" small>{ped.envio.tipo}</Chip>
                <Chip c="gray" small>{ped.pago.metodo}</Chip>
                {pagoInfo?.label && <Chip c={pagoInfo.color || "gray"} small>{pagoInfo.label}</Chip>}
                {comentarioPedido && <Chip c="amber" small>Comentario</Chip>}
              </div>
              {comentarioPedido && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 6, lineHeight: 1.35 }}>
                {comentarioPedido}
              </div>}
            </div>
          </div>

          {!isClosed(ped) && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "10px 16px", display: "flex", gap: 8, alignItems: "center", flexWrap: isMobile ? "wrap" : "nowrap", background: "var(--color-background-secondary)" }}>
            <SecondaryButton small onClick={() => setDetalle(ped)} sx={{ width: isMobile ? "100%" : "auto" }}>Ver detalle</SecondaryButton>
            {!isMobile && <div style={{ flex: 1 }} />}
            {ped.estado === "pendiente" && <Btn small danger ghost onClick={() => rechazar(ped.id)}>Rechazar</Btn>}
            {est?.next && <Btn small primary onClick={() => nextEstado(ped)}>{est.nextLabel}</Btn>}
          </div>}
          {isClosed(ped) && <div style={{ borderTop: "0.5px solid var(--color-border-tertiary)", padding: "10px 16px", background: "var(--color-background-secondary)" }}>
            <SecondaryButton small onClick={() => setDetalle(ped)} sx={{ width: isMobile ? "100%" : "auto" }}>Ver detalle</SecondaryButton>
          </div>}
        </AppCard>;
      })}
    </div>

    {detalle && <Modal title={`Pedido #${String(detalle.id).padStart(4, "0")}`} onClose={() => setDetalle(null)}>
      <div style={{ display: "grid", gap: 3 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          {estadoChip(detalle)}
          <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{timeAgo(detalle.hora)}</span>
        </div>
        <Divider m="4px 0 10px" />
        <div style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .8, marginBottom: 6 }}>Cliente</div>
        <div style={{ fontSize: 15, fontWeight: 500 }}>{detalle.cliente.nombre}</div>
        {detalle.cliente?.telefono && <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>Tel: {detalle.cliente.telefono}</div>}
        <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>{detalle.cliente.direccion}</div>
        {String(detalle.cliente?.comentario || "").trim() && <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 8 }}>
          <span style={{ color: "var(--color-text-primary)", fontWeight: 500 }}>Comentario:</span> {String(detalle.cliente?.comentario || "").trim()}
        </div>}
        <Divider m="4px 0 10px" />
        <div style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: .8, marginBottom: 6 }}>Productos</div>
        {detalle.items.map((it, i) => <div key={i} style={{ marginBottom: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
            <span style={{ fontWeight: 400 }}>{it.nombre} <span style={{ color: "var(--color-text-secondary)" }}>{it.qty}</span></span>
            <span style={{ fontWeight: 500 }}>$ {(it.precio * it.qty).toLocaleString("es-AR")}</span>
          </div>
          {it.ingredientes?.length > 0 && <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
            {it.ingredientes.map((g, j) => <Chip key={j} c="gray" small>{g}</Chip>)}
          </div>}
        </div>)}
        <Divider m="4px 0 10px" />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>Envio  {detalle.envio.tipo}</span><span>{detalle.envio.costo === 0 ? "Gratis" : `$ ${detalle.envio.costo.toLocaleString("es-AR")}`}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>Metodo de pago</span><span>{detalle.pago.metodo}</span></div>
        {(() => {
          const pagoInfo = typeof getPagoEstadoInfo === "function" ? getPagoEstadoInfo(detalle.pago?.estado) : null;
          if (!pagoInfo?.label) return null;
          return <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}>
            <span style={{ color: "var(--color-text-secondary)" }}>Estado de pago</span>
            <Chip c={pagoInfo.color || "gray"} small>{pagoInfo.label}</Chip>
          </div>;
        })()}
        {detalle.pago?.mpPreferenceId && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "2px 0" }}>
          <span style={{ color: "var(--color-text-secondary)" }}>Referencia MP</span>
          <span>{String(detalle.pago.mpPreferenceId)}</span>
        </div>}
        {Number(detalle.pago?.montoCon) > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>Paga con</span><span>$ {Number(detalle.pago.montoCon).toLocaleString("es-AR")}</span></div>}
        {Number(detalle.pago?.cambio) > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}><span style={{ color: "var(--color-text-secondary)" }}>Cambio</span><span>$ {Number(detalle.pago.cambio).toLocaleString("es-AR")}</span></div>}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 500, paddingTop: 8 }}><span>Total</span><span>$ {detalle.total.toLocaleString("es-AR")}</span></div>
        <div style={{ paddingTop: 8 }}><Btn full onClick={() => imprimirTicket(detalle)}>Imprimir ticket</Btn></div>
        {!isClosed(detalle) && (() => {
          const est = ESTADOS.find((e) => e.id === detalle.estado);
          return <div style={{ display: "flex", gap: 8, paddingTop: 8 }}>
            {detalle.estado === "pendiente" && <Btn danger full onClick={() => rechazar(detalle.id, { onRejected: () => setDetalle(null) })}>Rechazar pedido</Btn>}
            {est?.next && <Btn primary full onClick={() => { nextEstado(detalle); setDetalle({ ...detalle, estado: est.next }); }}>  {est.nextLabel}</Btn>}
          </div>;
        })()}
      </div>
    </Modal>}
  </div>;
}
