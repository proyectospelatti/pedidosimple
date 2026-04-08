import { useEffect, useRef, useState } from "react";
import { fetchMesasState, upsertMesasState } from "../lib/db";

const ESTADOS_MESA = {
  libre: { label: "Libre", color: "#16A34A", bg: "#E8F5E9" },
  ocupada: { label: "Ocupada", color: "#D97706", bg: "#FFFBEA" },
  reservada: { label: "Reservada", color: "#6B7280", bg: "#F3F4F6" },
  sucia: { label: "Sucia", color: "#B45309", bg: "#FEF3C7" },
};

const FORMAS = [
  { id: "cuadrada", label: "Cuadrada" },
  { id: "redonda", label: "Redonda" },
  { id: "rectangular", label: "Rectangular" },
];

const PLANO_WIDTH = 1080;
const PLANO_HEIGHT = 640;
const PLANO_PADDING = 28;
const SNAP_SIZE = 20;
const LARGO_MIN = 1;
const LARGO_MAX = 2.4;

function snapToGrid(value) {
  return Math.round(value / SNAP_SIZE) * SNAP_SIZE;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getMesaRotacion(mesa) {
  return Number(mesa?.rotacion) === 90 ? 90 : 0;
}

function getMesaLargoFactor(mesa) {
  return clamp(Number(mesa?.largoFactor) || 1, LARGO_MIN, LARGO_MAX);
}

function getMesaVisualSize(mesa) {
  const sillas = Number(mesa?.sillas || 4);
  if (mesa?.forma === "redonda") {
    const size = sillas >= 8 ? 104 : sillas >= 6 ? 96 : 88;
    return { width: size, height: size, borderRadius: "50%" };
  }
  if (mesa?.forma === "rectangular") {
    const baseWidth = sillas >= 10 ? 176 : sillas >= 8 ? 160 : sillas >= 6 ? 142 : 124;
    const largoFactor = getMesaLargoFactor(mesa);
    const width = Math.round(baseWidth * largoFactor);
    const height = 82;
    if (getMesaRotacion(mesa) === 90) {
      return { width: height, height: width, borderRadius: 18 };
    }
    return { width, height, borderRadius: 18 };
  }
  const size = sillas >= 8 ? 108 : sillas >= 6 ? 96 : 88;
  return { width: size, height: size, borderRadius: 22 };
}

function isLegacyMesaPosition(mesa) {
  const x = Number(mesa?.x);
  const y = Number(mesa?.y);
  return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 4 && y >= 0 && y <= 20;
}

function getMesaPlanoPosition(mesa) {
  const size = getMesaVisualSize(mesa);
  const maxX = PLANO_WIDTH - size.width - PLANO_PADDING;
  const maxY = PLANO_HEIGHT - size.height - PLANO_PADDING;
  if (isLegacyMesaPosition(mesa)) {
    const legacyX = PLANO_PADDING + (Number(mesa.x) * 156);
    const legacyY = PLANO_PADDING + (Number(mesa.y) * 116);
    return {
      x: clamp(legacyX, PLANO_PADDING, maxX),
      y: clamp(legacyY, PLANO_PADDING, maxY),
    };
  }
  return {
    x: clamp(Number(mesa?.x) || PLANO_PADDING, PLANO_PADDING, maxX),
    y: clamp(Number(mesa?.y) || PLANO_PADDING, PLANO_PADDING, maxY),
  };
}

function tiempoDesde(iso) {
  if (!iso) return "";
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diff < 1) return "recien";
  if (diff < 60) return `${diff} min`;
  return `${Math.floor(diff / 60)}h ${diff % 60}m`;
}

function getMesasLocalKeys(comercioId) {
  if (!comercioId) return { layoutKey: null, cuentasKey: null, historialKey: null };
  return {
    layoutKey: `mesas_layout_${comercioId}`,
    cuentasKey: `mesas_cuentas_${comercioId}`,
    historialKey: `mesas_historial_${comercioId}`,
  };
}

function normalizeMesasStatePayload(input = {}) {
  const mesas = Array.isArray(input?.mesas) ? input.mesas : [];
  const cuentas = input?.cuentas && typeof input.cuentas === "object" ? input.cuentas : {};
  const historial = Array.isArray(input?.historial) ? input.historial : [];
  return { mesas, cuentas, historial };
}

function readMesasLocalState(comercioId) {
  if (typeof window === "undefined" || !comercioId) return { mesas: [], cuentas: {}, historial: [] };
  const { layoutKey, cuentasKey, historialKey } = getMesasLocalKeys(comercioId);
  try {
    const mesas = layoutKey ? JSON.parse(window.localStorage.getItem(layoutKey) || "[]") : [];
    const cuentas = cuentasKey ? JSON.parse(window.localStorage.getItem(cuentasKey) || "{}") : {};
    const historial = historialKey ? JSON.parse(window.localStorage.getItem(historialKey) || "[]") : [];
    return normalizeMesasStatePayload({ mesas, cuentas, historial });
  } catch {
    return { mesas: [], cuentas: {}, historial: [] };
  }
}

function writeMesasLocalState(comercioId, state) {
  if (typeof window === "undefined" || !comercioId) return;
  const { layoutKey, cuentasKey, historialKey } = getMesasLocalKeys(comercioId);
  const normalized = normalizeMesasStatePayload(state);
  try {
    if (layoutKey) window.localStorage.setItem(layoutKey, JSON.stringify(normalized.mesas));
    if (cuentasKey) window.localStorage.setItem(cuentasKey, JSON.stringify(normalized.cuentas));
    if (historialKey) window.localStorage.setItem(historialKey, JSON.stringify(normalized.historial));
  } catch {
    // ignore
  }
}

export default function VistaMesas({ comercio, onBack, ui, utils }) {
  const { Btn, Chip, Divider, Field, Modal, notify, S, R } = ui;
  const { normalizeText } = utils;
  const cId = comercio?.id;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const planoRef = useRef(null);
  const dragMesaRef = useRef(null);

  // Persistencia (DB + cache local)
  const [mesas, setMesas] = useState(() => readMesasLocalState(cId).mesas);
  const [cuentas, setCuentas] = useState(() => readMesasLocalState(cId).cuentas);
  const [historial, setHistorial] = useState(() => readMesasLocalState(cId).historial);
  const [mesasHydrated, setMesasHydrated] = useState(false);
  const loadWarnedRef = useRef(false);
  const saveWarnedRef = useRef(false);

  useEffect(() => {
    if (!cId) {
      setMesas([]);
      setCuentas({});
      setHistorial([]);
      setMesasHydrated(false);
      return;
    }

    const localState = readMesasLocalState(cId);
    setMesas(localState.mesas);
    setCuentas(localState.cuentas);
    setHistorial(localState.historial);
    setMesasHydrated(false);

    let cancelled = false;
    (async () => {
      const { data, error } = await fetchMesasState(cId);
      if (cancelled) return;
      if (error) {
        if (!loadWarnedRef.current && typeof notifyRef.current === "function") {
          notifyRef.current("No se pudo sincronizar mesas con la base. Se usa cache local.", "warning");
          loadWarnedRef.current = true;
        }
        setMesasHydrated(true);
        return;
      }
      if (data == null) {
        setMesasHydrated(true);
        return;
      }

      const nextState = normalizeMesasStatePayload(data || {});
      setMesas(nextState.mesas);
      setCuentas(nextState.cuentas);
      setHistorial(nextState.historial);
      writeMesasLocalState(cId, nextState);
      loadWarnedRef.current = false;
      setMesasHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [cId]);

  useEffect(() => {
    if (!cId) return;
    const nextState = normalizeMesasStatePayload({ mesas, cuentas, historial });
    writeMesasLocalState(cId, nextState);
    if (!mesasHydrated) return;

    const timer = setTimeout(async () => {
      const { error } = await upsertMesasState(cId, nextState);
      if (error) {
        if (!saveWarnedRef.current && typeof notifyRef.current === "function") {
          notifyRef.current("No se pudo guardar mesas en la base. Reintentando en segundo plano.", "error");
          saveWarnedRef.current = true;
        }
        return;
      }
      saveWarnedRef.current = false;
    }, 300);

    return () => clearTimeout(timer);
  }, [mesas, cuentas, historial, cId, mesasHydrated]);

  // UI State
  const [vista, setVista] = useState("mapa");
  const [mesaActiva, setMesaActiva] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showTempForm, setShowTempForm] = useState(false);
  const [tempNombre, setTempNombre] = useState("");
  const [tempPrecio, setTempPrecio] = useState("");
  const [busquedaMenu, setBusquedaMenu] = useState("");
  const [catActiva, setCatActiva] = useState(null);
  const [showResumen, setShowResumen] = useState(false);
  const [showDividir, setShowDividir] = useState(false);
  const [nPersonas, setNPersonas] = useState(2);
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== "undefined" ? window.innerWidth >= 980 : false);
  const [mesaEditando, setMesaEditando] = useState(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsDesktop(window.innerWidth >= 980);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Menu del comercio
  const menuActivos = (comercio?.menu || []).filter(i => i.on);
  const cats = [...new Set(menuActivos.map(i => i.cat))];
  const menuFiltrado = menuActivos.filter(item => {
    if (catActiva && item.cat !== catActiva) return false;
    if (!busquedaMenu) return true;
    return normalizeText(`${item.nombre} ${item.descripcion || ""}`).includes(normalizeText(busquedaMenu));
  });

  // Helpers
  const getMesaEstado = (mesa) => mesa.estado || "libre";

  const getCuentaTotal = (mesaId) => {
    const cuenta = cuentas[mesaId];
    if (!cuenta?.items?.length) return 0;
    return cuenta.items.reduce((acc, i) => acc + (i.precio * i.qty), 0);
  };

  const getCuentaItems = (mesaId) => cuentas[mesaId]?.items || [];

  const nextId = () => Math.max(0, ...mesas.map(m => m.id)) + 1;
  const nextItemId = (mesaId) => {
    const items = getCuentaItems(mesaId);
    return Math.max(0, ...items.map(i => i.id || 0)) + 1;
  };
  const moveMesa = (mesaId, nextX, nextY) => {
    setMesas(prev => prev.map(m => {
      if (m.id !== mesaId) return m;
      const size = getMesaVisualSize(m);
      const x = clamp(snapToGrid(nextX), PLANO_PADDING, PLANO_WIDTH - size.width - PLANO_PADDING);
      const y = clamp(snapToGrid(nextY), PLANO_PADDING, PLANO_HEIGHT - size.height - PLANO_PADDING);
      if (Number(m.x) === x && Number(m.y) === y) return m;
      return { ...m, x, y };
    }));
  };

  useEffect(() => {
    const handlePointerMove = (event) => {
      const drag = dragMesaRef.current;
      if (!drag || !planoRef.current) return;
      const rect = planoRef.current.getBoundingClientRect();
      const scaleX = rect.width > 0 ? PLANO_WIDTH / rect.width : 1;
      const scaleY = rect.height > 0 ? PLANO_HEIGHT / rect.height : 1;
      const nextX = (event.clientX - rect.left) * scaleX - drag.offsetX;
      const nextY = (event.clientY - rect.top) * scaleY - drag.offsetY;
      moveMesa(drag.id, nextX, nextY);
    };
    const stopDragging = () => {
      dragMesaRef.current = null;
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, []);

  // Acciones mesas
  const agregarMesa = () => {
    const id = nextId();
    let x = 0;
    let y = 0;
    if (isDesktop) {
      const size = getMesaVisualSize({ forma: "cuadrada", sillas: 4 });
      const stepX = 150;
      const stepY = 120;
      const cols = 6;
      const usedPositions = new Set(
        mesas.map((m) => {
          const pos = getMesaPlanoPosition(m);
          return `${Math.round(pos.x / stepX)},${Math.round(pos.y / stepY)}`;
        })
      );
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < cols; col++) {
          const key = `${col},${row}`;
          if (usedPositions.has(key)) continue;
          x = clamp(snapToGrid(PLANO_PADDING + (col * stepX)), PLANO_PADDING, PLANO_WIDTH - size.width - PLANO_PADDING);
          y = clamp(snapToGrid(PLANO_PADDING + (row * stepY)), PLANO_PADDING, PLANO_HEIGHT - size.height - PLANO_PADDING);
          row = 20;
          break;
        }
      }
    } else {
      const cols = 4;
      const usedPositions = new Set(mesas.map(m => `${m.x},${m.y}`));
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < cols; col++) {
          if (!usedPositions.has(`${col},${row}`)) { x = col; y = row; row = 20; break; }
        }
      }
    }
    setMesas(prev => [...prev, { id, numero: String(id), x, y, sillas: 4, forma: "cuadrada", estado: "libre", rotacion: 0, largoFactor: 1 }]);
    setMesaEditando(id);
  };

  const eliminarMesa = (id) => {
    setMesas(prev => prev.filter(m => m.id !== id));
    setCuentas(prev => { const next = { ...prev }; delete next[id]; return next; });
    if (mesaActiva === id) setMesaActiva(null);
  };

  const updateMesa = (id, changes) => {
    setMesas(prev => prev.map(m => m.id === id ? { ...m, ...changes } : m));
  };
  const startMesaDrag = (mesa, event) => {
    if (!isDesktop || vista !== "editar" || !planoRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = planoRef.current.getBoundingClientRect();
    const pos = getMesaPlanoPosition(mesa);
    const scaleX = rect.width > 0 ? PLANO_WIDTH / rect.width : 1;
    const scaleY = rect.height > 0 ? PLANO_HEIGHT / rect.height : 1;
    dragMesaRef.current = {
      id: mesa.id,
      offsetX: ((event.clientX - rect.left) * scaleX) - pos.x,
      offsetY: ((event.clientY - rect.top) * scaleY) - pos.y,
    };
    setMesaEditando(mesa.id);
  };

  const setEstadoMesa = (mesaId, estado) => {
    updateMesa(mesaId, { estado });
  };

  // Acciones cuenta
  const abrirMesa = (mesaId, cliente = "") => {
    setCuentas(prev => ({
      ...prev,
      [mesaId]: prev[mesaId] || { abiertaEn: new Date().toISOString(), items: [], cliente, notas: "" }
    }));
    updateMesa(mesaId, { estado: "ocupada" });
    setMesaActiva(mesaId);
  };

  const agregarItemCuenta = (mesaId, item, esTemporario = false) => {
    setCuentas(prev => {
      const cuenta = prev[mesaId] || { abiertaEn: new Date().toISOString(), items: [], cliente: "", notas: "" };
      const existente = cuenta.items.find(i => i.nombre === item.nombre && i.precio === item.precio && i.esTemporario === esTemporario);
      if (existente) {
        return { ...prev, [mesaId]: { ...cuenta, items: cuenta.items.map(i => i === existente ? { ...i, qty: i.qty + 1 } : i) } };
      }
      return { ...prev, [mesaId]: { ...cuenta, items: [...cuenta.items, { id: nextItemId(mesaId), nombre: item.nombre, precio: Number(item.precio || 0), qty: 1, esTemporario }] } };
    });
  };

  const cambiarQtyItem = (mesaId, itemId, delta) => {
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      const items = cuenta.items.map(i => i.id === itemId ? { ...i, qty: Math.max(0, i.qty + delta) } : i).filter(i => i.qty > 0);
      return { ...prev, [mesaId]: { ...cuenta, items } };
    });
  };

  const eliminarItemCuenta = (mesaId, itemId) => {
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, items: cuenta.items.filter(i => i.id !== itemId) } };
    });
  };

  const pedirCuenta = (mesaId) => {
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, pideCuenta: true } };
    });
    setShowResumen(true);
  };

  const cerrarMesa = (mesaId) => {
    const cuenta = cuentas[mesaId];
    if (cuenta) {
      setHistorial(prev => [{
        mesaId,
        numero: mesas.find(m => m.id === mesaId)?.numero || "?",
        cerradaEn: new Date().toISOString(),
        abiertaEn: cuenta.abiertaEn,
        items: cuenta.items,
        total: getCuentaTotal(mesaId),
        cliente: cuenta.cliente,
      }, ...prev].slice(0, 50));
    }
    setCuentas(prev => { const next = { ...prev }; delete next[mesaId]; return next; });
    updateMesa(mesaId, { estado: "sucia" });
    setMesaActiva(null);
    setShowResumen(false);
    setShowDividir(false);
    if (typeof notify === "function") notify("Mesa cerrada", "success");
  };

  const handleCambiarEstado = (mesaId, nuevoEstado) => {
    if (nuevoEstado === "libre") {
      const cuenta = cuentas[mesaId];
      if (cuenta) {
        const ok = window.confirm("Cambiar a libre va a borrar la cuenta abierta. Continuar?");
        if (!ok) return;
        setCuentas(prev => { const next = { ...prev }; delete next[mesaId]; return next; });
      }
    }
    if (nuevoEstado === "ocupada") {
      const cuenta = cuentas[mesaId];
      if (!cuenta) {
        setCuentas(prev => ({
          ...prev,
          [mesaId]: { abiertaEn: new Date().toISOString(), items: [], cliente: "", notas: "" }
        }));
      }
    }
    setEstadoMesa(mesaId, nuevoEstado);
    setShowResumen(false);
    setShowDividir(false);
  };

  const updateNotasCuenta = (mesaId, notas) => {
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, notas } };
    });
  };

  const updateClienteCuenta = (mesaId, cliente) => {
    setCuentas(prev => {
      const cuenta = prev[mesaId];
      if (!cuenta) return prev;
      return { ...prev, [mesaId]: { ...cuenta, cliente } };
    });
  };

  // Imprimir comanda
  const imprimirComanda = (mesaId) => {
    const mesa = mesas.find(m => m.id === mesaId);
    if (!mesa) return;
    const items = getCuentaItems(mesaId);
    if (!items.length) return;
    const w = window.open("", "_blank", "width=400,height=600");
    if (!w) return;
    w.document.write(`<html><head><title>Comanda</title>
<style>
  body { font-family: monospace; padding: 16px; font-size: 14px; }
  h2 { text-align: center; border-bottom: 2px solid #000; padding-bottom: 8px; }
  .item { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dotted #ccc; }
  .qty { font-weight: bold; font-size: 18px; margin-right: 8px; }
  .meta { font-size: 11px; color: #666; text-align: center; margin-bottom: 12px; }
</style>
</head><body>
<h2>COMANDA</h2>
<div class="meta">Mesa ${mesa.numero} \u2014 ${new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</div>
${items.map(i => `<div class="item"><span><span class="qty">${i.qty}x</span>${i.nombre}</span></div>`).join("")}
</body></html>`);
    w.document.close();
    w.print();
    w.close();
  };

  // Stats
  const mesasOcupadas = mesas.filter(m => getMesaEstado(m) === "ocupada").length;
  const mesasLibres = mesas.filter(m => getMesaEstado(m) === "libre").length;
  const mesasSucias = mesas.filter(m => getMesaEstado(m) === "sucia").length;
  const historialHoy = historial.filter(h => {
    const d = new Date(h.cerradaEn);
    const hoy = new Date();
    return d.getDate() === hoy.getDate() && d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear();
  });
  const totalHoy = historialHoy.reduce((acc, h) => acc + (h.total || 0), 0);

  // Render
  const mesaActivaObj = mesas.find(m => m.id === mesaActiva);
  const mesaEditandoObj = mesas.find(m => m.id === mesaEditando) || mesas[0] || null;
  const cuentaActiva = mesaActiva ? cuentas[mesaActiva] : null;
  const formatMoney = (v) => Number(v || 0).toLocaleString("es-AR");
  const pageWidth = isDesktop ? 1180 : 600;

  useEffect(() => {
    if (!mesaEditandoObj && mesaEditando != null) {
      setMesaEditando(null);
      return;
    }
    if (mesaEditandoObj && mesaEditando == null) {
      setMesaEditando(mesaEditandoObj.id);
    }
  }, [mesaEditandoObj, mesaEditando]);

  if (vista === "editar" && isDesktop) return <div style={{ maxWidth: pageWidth, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontWeight: 600, fontSize: 18 }}>Editar layout</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Arrastra las mesas para acomodarlas como estan en el local. El plano ahora ajusta a grilla.</div>
      </div>
      <Btn small primary onClick={agregarMesa}>+ Mesa</Btn>
    </div>
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>Mesa</div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>Sin mesas</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>Agrega tu primera mesa para empezar.</div>
        </div>
      : <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 16, alignItems: "start" }}>
          <div style={{ ...S.card, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>Plano del salon</div>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Selecciona y arrastra mesas para ubicarlas fisicamente. Snap: {SNAP_SIZE}px.</div>
              </div>
              <Chip c="gray">{mesas.length} mesas</Chip>
            </div>
            <div
              ref={planoRef}
              style={{
                position: "relative",
                width: "100%",
                aspectRatio: `${PLANO_WIDTH} / ${PLANO_HEIGHT}`,
                overflow: "hidden",
                borderRadius: 26,
                border: "1px solid var(--color-border-tertiary)",
                background: [
                  "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.06), transparent 18%)",
                  "radial-gradient(circle at 85% 30%, rgba(255,255,255,0.04), transparent 16%)",
                  "linear-gradient(180deg, rgba(255,255,255,0.02), rgba(0,0,0,0.04))",
                  "repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 90px)",
                  "repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 90px)",
                  "linear-gradient(135deg, #171717, #232323)"
                ].join(", "),
              }}
            >
              <div style={{ position: "absolute", left: 24, top: 18, fontSize: 11, letterSpacing: 1.1, color: "rgba(255,255,255,0.5)", textTransform: "uppercase" }}>Ingreso</div>
              <div style={{ position: "absolute", left: 24, bottom: 18, fontSize: 11, letterSpacing: 1.1, color: "rgba(255,255,255,0.35)", textTransform: "uppercase" }}>Barra / Caja</div>
              {mesas.map((m) => {
                const estado = ESTADOS_MESA[getMesaEstado(m)] || ESTADOS_MESA.libre;
                const size = getMesaVisualSize(m);
                const pos = getMesaPlanoPosition(m);
                const selected = mesaEditando === m.id;
                return <div
                  key={m.id}
                  onPointerDown={(event) => startMesaDrag(m, event)}
                  onClick={() => setMesaEditando(m.id)}
                  style={{
                    position: "absolute",
                    left: `${(pos.x / PLANO_WIDTH) * 100}%`,
                    top: `${(pos.y / PLANO_HEIGHT) * 100}%`,
                    width: `${(size.width / PLANO_WIDTH) * 100}%`,
                    height: `${(size.height / PLANO_HEIGHT) * 100}%`,
                    borderRadius: size.borderRadius,
                    transform: selected ? "scale(1.03)" : "scale(1)",
                    transition: dragMesaRef.current?.id === m.id ? "none" : "transform 0.12s ease, box-shadow 0.12s ease",
                    background: `linear-gradient(180deg, ${estado.bg}, rgba(255,255,255,0.94))`,
                    border: `2px solid ${selected ? "#F59E0B" : estado.color}`,
                    boxShadow: selected ? "0 16px 30px rgba(0,0,0,0.22)" : "0 10px 22px rgba(0,0,0,0.16)",
                    color: estado.color,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    cursor: "grab",
                    userSelect: "none",
                  }}
                >
                  <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{m.numero}</div>
                  <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.7 }}>{m.sillas} sillas</div>
                </div>;
              })}
            </div>
          </div>
          <div style={{ display: "grid", gap: 12 }}>
            {mesaEditandoObj && <div style={{ ...S.card, padding: "16px" }}>
              <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 10 }}>Mesa seleccionada</div>
              <div style={{ display: "grid", gap: 10 }}>
                <Field label="Numero">
                  <input value={mesaEditandoObj.numero} onChange={e => updateMesa(mesaEditandoObj.id, { numero: e.target.value })} placeholder="N" style={{ width: "100%", boxSizing: "border-box", textAlign: "center", fontWeight: 600 }} />
                </Field>
                <Field label="Sillas">
                  <select value={mesaEditandoObj.sillas} onChange={e => updateMesa(mesaEditandoObj.id, { sillas: Number(e.target.value) })} style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}>
                    {[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} sillas</option>)}
                  </select>
                </Field>
                <Field label="Forma">
                  <select value={mesaEditandoObj.forma} onChange={e => updateMesa(mesaEditandoObj.id, { forma: e.target.value })} style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }}>
                    {FORMAS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </Field>
                <Field label="Orientacion">
                  <select
                    value={String(getMesaRotacion(mesaEditandoObj))}
                    onChange={e => updateMesa(mesaEditandoObj.id, { rotacion: Number(e.target.value) })}
                    disabled={mesaEditandoObj.forma !== "rectangular"}
                    style={{ width: "100%", boxSizing: "border-box", fontSize: 13, opacity: mesaEditandoObj.forma === "rectangular" ? 1 : 0.6 }}
                  >
                    <option value="0">Horizontal</option>
                    <option value="90">Vertical</option>
                  </select>
                </Field>
                <Field label="Largo">
                  <div style={{ display: "grid", gap: 6, opacity: mesaEditandoObj.forma === "rectangular" ? 1 : 0.6 }}>
                    <input
                      type="range"
                      min={LARGO_MIN}
                      max={LARGO_MAX}
                      step="0.1"
                      value={getMesaLargoFactor(mesaEditandoObj)}
                      disabled={mesaEditandoObj.forma !== "rectangular"}
                      onChange={e => updateMesa(mesaEditandoObj.id, { largoFactor: Number(e.target.value) })}
                    />
                    <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
                      {mesaEditandoObj.forma === "rectangular"
                        ? `${Math.round(getMesaLargoFactor(mesaEditandoObj) * 100)}% del largo base`
                        : "Disponible solo para mesas rectangulares"}
                    </div>
                  </div>
                </Field>
                <Field label="Posicion">
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <input type="number" value={Math.round(getMesaPlanoPosition(mesaEditandoObj).x)} onChange={e => moveMesa(mesaEditandoObj.id, Number(e.target.value || 0), getMesaPlanoPosition(mesaEditandoObj).y)} />
                    <input type="number" value={Math.round(getMesaPlanoPosition(mesaEditandoObj).y)} onChange={e => moveMesa(mesaEditandoObj.id, getMesaPlanoPosition(mesaEditandoObj).x, Number(e.target.value || 0))} />
                  </div>
                </Field>
                <Btn small danger onClick={() => eliminarMesa(mesaEditandoObj.id)}>Eliminar mesa</Btn>
              </div>
            </div>}
            <div style={{ ...S.card, padding: "14px 16px", display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Mesas del salon</div>
              <div style={{ display: "grid", gap: 6, maxHeight: 360, overflowY: "auto" }}>
                {mesas.map((m) => {
                  const active = mesaEditando === m.id;
                  const descripcionMesa = `${m.forma} - ${m.sillas} sillas${m.forma === "rectangular" ? ` - ${getMesaRotacion(m) === 90 ? "vertical" : "horizontal"} - ${Math.round(getMesaLargoFactor(m) * 100)}%` : ""}`;
                  return <button
                    key={m.id}
                    onClick={() => setMesaEditando(m.id)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      borderRadius: 14,
                      padding: "10px 12px",
                      border: active ? "1px solid #F59E0B" : "1px solid var(--color-border-tertiary)",
                      background: active ? "rgba(245,158,11,0.08)" : "var(--color-background-secondary)",
                      cursor: "pointer",
                      color: "var(--color-text-primary)",
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>Mesa {m.numero}</div>
                    <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{descripcionMesa}</div>
                  </button>;
                })}
              </div>
            </div>
          </div>
        </div>}
  </div>;

  // VISTA EDITAR LAYOUT
  if (vista === "editar") return <div style={{ maxWidth: 600, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
      <div style={{ flex: 1, fontWeight: 600, fontSize: 18 }}>Editar layout</div>
      <Btn small primary onClick={agregarMesa}>+ Mesa</Btn>
    </div>
    {mesas.length === 0 && <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>Mesa</div>
      <div style={{ fontSize: 14, fontWeight: 500 }}>Sin mesas</div>
      <div style={{ fontSize: 12, marginTop: 4 }}>Agrega tu primera mesa para empezar.</div>
    </div>}
    <div style={{ display: "grid", gap: 10 }}>
      {mesas.map(m => <div key={m.id} style={{ ...S.card, padding: "14px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: m.forma === "redonda" ? "50%" : m.forma === "rectangular" ? 6 : 8, background: ESTADOS_MESA.libre.bg, border: `2px solid ${ESTADOS_MESA.libre.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, color: ESTADOS_MESA.libre.color, flexShrink: 0 }}>{m.numero}</div>
          <div style={{ flex: 1, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input value={m.numero} onChange={e => updateMesa(m.id, { numero: e.target.value })} placeholder="N" style={{ width: 48, textAlign: "center", fontWeight: 600 }} />
              <select value={m.sillas} onChange={e => updateMesa(m.id, { sillas: Number(e.target.value) })} style={{ fontSize: 13 }}>
                {[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} sillas</option>)}
              </select>
              <select value={m.forma} onChange={e => updateMesa(m.id, { forma: e.target.value })} style={{ fontSize: 13 }}>
                {FORMAS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </div>
          </div>
          <Btn small danger onClick={() => eliminarMesa(m.id)}>x</Btn>
        </div>
      </div>)}
    </div>
  </div>;

  // VISTA HISTORIAL
  if (vista === "historial") return <div style={{ maxWidth: 600, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
      <div style={{ flex: 1, fontWeight: 600, fontSize: 18 }}>Historial de hoy</div>
      <Chip c="green">${formatMoney(totalHoy)}</Chip>
    </div>
    {historialHoy.length === 0 && <div style={{ ...S.card, padding: "30px 20px", textAlign: "center", color: "var(--color-text-secondary)", fontSize: 14 }}>Sin mesas cerradas hoy.</div>}
    <div style={{ display: "grid", gap: 8 }}>
      {historialHoy.map((h, i) => {
        const hora = new Date(h.cerradaEn);
        return <div key={i} style={{ ...S.card, padding: "12px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontWeight: 600 }}>Mesa {h.numero}</span>
              {h.cliente && <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{h.cliente}</span>}
            </div>
            <span style={{ fontWeight: 600 }}>$ {formatMoney(h.total)}</span>
          </div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
            {hora.getHours()}:{String(hora.getMinutes()).padStart(2, "0")} - {(h.items || []).map(it => `${it.nombre} x${it.qty}`).join(", ")}
          </div>
        </div>;
      })}
    </div>
  </div>;

  // VISTA MAPA (principal)
  if (isDesktop) return <div style={{ maxWidth: pageWidth, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
      <Btn small onClick={onBack}>Panel</Btn>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 18 }}>Mesas</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{comercio?.nombre}</div>
      </div>
      <Btn small onClick={() => setVista("historial")}>Historial</Btn>
      <Btn small onClick={() => setVista("editar")}>Editar</Btn>
    </div>
    <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#16A34A" }}>{mesasLibres}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Libres</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#D97706" }}>{mesasOcupadas}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Ocupadas</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#B45309" }}>{mesasSucias}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Sucias</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700 }}>$ {formatMoney(totalHoy)}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Hoy</div>
      </div>
    </div>
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div style={{ fontSize: 14, fontWeight: 500 }}>No hay mesas configuradas</div>
          <div style={{ fontSize: 12, marginTop: 4, marginBottom: 12 }}>Configura el layout de tu local para empezar.</div>
          <Btn small primary onClick={() => setVista("editar")}>Configurar mesas</Btn>
        </div>
      : <div style={{ ...S.card, padding: 16, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Plano del salon</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Vista fisica de las mesas para trabajar mas rapido en PC.</div>
            </div>
            <Btn small onClick={() => setVista("editar")}>Editar layout</Btn>
          </div>
          <div
            style={{
              position: "relative",
              width: "100%",
              aspectRatio: `${PLANO_WIDTH} / ${PLANO_HEIGHT}`,
              overflow: "hidden",
              borderRadius: 26,
              border: "1px solid var(--color-border-tertiary)",
              background: [
                "radial-gradient(circle at 16% 18%, rgba(255,255,255,0.05), transparent 18%)",
                "radial-gradient(circle at 86% 22%, rgba(255,255,255,0.04), transparent 16%)",
                "linear-gradient(180deg, rgba(255,255,255,0.02), rgba(0,0,0,0.05))",
                "repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 90px)",
                "repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 90px)",
                "linear-gradient(135deg, #171717, #232323)"
              ].join(", "),
            }}
          >
            {mesas.map((m) => {
              const estado = getMesaEstado(m);
              const est = ESTADOS_MESA[estado] || ESTADOS_MESA.libre;
              const cuenta = cuentas[m.id];
              const total = getCuentaTotal(m.id);
              const itemCount = (cuenta?.items || []).reduce((a, i) => a + i.qty, 0);
              const pideCuenta = cuenta?.pideCuenta;
              const pos = getMesaPlanoPosition(m);
              const size = getMesaVisualSize(m);
              return <div
                key={m.id}
                onClick={() => setMesaActiva(m.id)}
                style={{
                  position: "absolute",
                  left: `${(pos.x / PLANO_WIDTH) * 100}%`,
                  top: `${(pos.y / PLANO_HEIGHT) * 100}%`,
                  width: `${(size.width / PLANO_WIDTH) * 100}%`,
                  height: `${(size.height / PLANO_HEIGHT) * 100}%`,
                  borderRadius: size.borderRadius,
                  border: `2px solid ${est.color}`,
                  background: `linear-gradient(180deg, ${est.bg}, rgba(255,255,255,0.96))`,
                  boxShadow: "0 10px 24px rgba(0,0,0,0.16)",
                  color: est.color,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  cursor: "pointer",
                  textAlign: "center",
                  userSelect: "none",
                }}
              >
                {pideCuenta && <div style={{ position: "absolute", top: 8, right: 8, width: 10, height: 10, borderRadius: "50%", background: "#DC2626", border: "2px solid white" }} />}
                <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{m.numero}</div>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.7 }}>{est.label}</div>
                <div style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>{m.sillas} sillas</div>
                {estado === "ocupada" && cuenta?.abiertaEn && <div style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>{tiempoDesde(cuenta.abiertaEn)}</div>}
                {estado === "ocupada" && itemCount > 0 && <div style={{ fontSize: 12, fontWeight: 700 }}>$ {formatMoney(total)}</div>}
              </div>;
            })}
          </div>
        </div>}
  </div>;

  return <div style={{ maxWidth: 600, margin: "0 auto", padding: "16px" }}>
    {/* Header */}
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
      <Btn small onClick={onBack}>Panel</Btn>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 18 }}>Mesas</div>
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{comercio?.nombre}</div>
      </div>
      <Btn small onClick={() => setVista("historial")}>Historial</Btn>
      <Btn small onClick={() => setVista("editar")}>Editar</Btn>
    </div>

    {/* Stats */}
    <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#16A34A" }}>{mesasLibres}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Libres</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#D97706" }}>{mesasOcupadas}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Ocupadas</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: "#B45309" }}>{mesasSucias}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Sucias</div>
      </div>
      <div style={{ ...S.card, padding: "10px 14px", flex: 1, minWidth: 70, textAlign: "center" }}>
        <div style={{ fontSize: 20, fontWeight: 700 }}>$ {formatMoney(totalHoy)}</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>Hoy</div>
      </div>
    </div>

    {/* Grilla de mesas */}
    {mesas.length === 0
      ? <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>Mesa</div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>No hay mesas configuradas</div>
          <div style={{ fontSize: 12, marginTop: 4, marginBottom: 12 }}>Configura el layout de tu local para empezar.</div>
          <Btn small primary onClick={() => setVista("editar")}>Configurar mesas</Btn>
        </div>
      : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10, marginBottom: 16 }}>
          {mesas.map(m => {
            const estado = getMesaEstado(m);
            const est = ESTADOS_MESA[estado] || ESTADOS_MESA.libre;
            const cuenta = cuentas[m.id];
            const total = getCuentaTotal(m.id);
            const itemCount = (cuenta?.items || []).reduce((a, i) => a + i.qty, 0);
            const pideCuenta = cuenta?.pideCuenta;
            return <div key={m.id}
              onClick={() => setMesaActiva(m.id)}
              style={{
                ...S.card, padding: "16px 12px", cursor: "pointer", textAlign: "center",
                borderLeft: `4px solid ${est.color}`, background: est.bg,
                borderRadius: m.forma === "redonda" ? 999 : undefined,
                minHeight: m.forma === "redonda" ? 130 : undefined,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
                transition: "transform 0.1s", position: "relative",
              }}
            >
              {pideCuenta && <div style={{ position: "absolute", top: 6, right: 6, width: 10, height: 10, borderRadius: "50%", background: "#DC2626", border: "2px solid white" }} />}
              <div style={{ fontSize: 22, fontWeight: 800, color: est.color }}>{m.numero}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: est.color, textTransform: "uppercase", letterSpacing: 0.5 }}>{est.label}</div>
              <div style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>{m.sillas} sillas</div>
              {estado === "ocupada" && <>
                {cuenta?.abiertaEn && <div style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>{tiempoDesde(cuenta.abiertaEn)}</div>}
                {itemCount > 0 && <div style={{ fontSize: 12, fontWeight: 600, color: est.color }}>$ {formatMoney(total)}</div>}
              </>}
            </div>;
          })}
        </div>
    }

    {/* Modal cuenta de mesa */}
    {mesaActiva && mesaActivaObj && (() => {
      const estadoActual = getMesaEstado(mesaActivaObj);
      const estActual = ESTADOS_MESA[estadoActual] || ESTADOS_MESA.libre;
      const itemsCount = getCuentaItems(mesaActiva).length;
      return <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(0,0,0,.4)" }}>
        <div style={{ background: "var(--color-background-primary)", width: "100%", maxWidth: 500, maxHeight: "85vh", display: "flex", flexDirection: "column", borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>

          {/* Header */}
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--color-border-tertiary)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
              <div style={{ width: 40, height: 40, borderRadius: mesaActivaObj.forma === "redonda" ? "50%" : 8, background: estActual.bg, border: `2px solid ${estActual.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, color: estActual.color }}>{mesaActivaObj.numero}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 16 }}>Mesa {mesaActivaObj.numero}</div>
                {cuentaActiva?.abiertaEn && <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>Abierta hace {tiempoDesde(cuentaActiva.abiertaEn)}</div>}
              </div>
              <button onClick={() => { setMesaActiva(null); setShowMenu(false); setShowTempForm(false); setShowResumen(false); setShowDividir(false); }} style={{ background: "var(--color-background-secondary)", border: "none", width: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)" }}>x</button>
            </div>
            {/* Pills de estado */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {Object.entries(ESTADOS_MESA).map(([key, est]) => {
                const isActive = estadoActual === key;
                return <button key={key} onClick={() => handleCambiarEstado(mesaActiva, key)} style={{ fontSize: 11, padding: "3px 10px", borderRadius: 20, border: `1.5px solid ${est.color}`, background: isActive ? est.color : "transparent", color: isActive ? "white" : est.color, cursor: "pointer", fontWeight: isActive ? 700 : 400, transition: "all 0.15s" }}>{est.label}</button>;
              })}
            </div>
          </div>

          {/* Contenido: libre sin cuenta */}
          {estadoActual === "libre" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>Mesa libre. Abrila para empezar a tomar pedidos.</div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir mesa</Btn>
            </div>
          </>

          : estadoActual === "reservada" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>Mesa reservada.</div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir mesa</Btn>
            </div>
          </>

          : estadoActual === "sucia" && !cuentaActiva ? <>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-secondary)", fontSize: 14, padding: 20 }}>Mesa sucia. Limpiala antes de usarla.</div>
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)", display: "flex", gap: 8 }}>
              <Btn small full onClick={() => handleCambiarEstado(mesaActiva, "libre")}>Marcar como limpia</Btn>
              <Btn small full primary onClick={() => abrirMesa(mesaActiva)}>Abrir igual</Btn>
            </div>
          </>

          : <>
            {/* Resumen de cuenta */}
            {showResumen && cuentaActiva ? <div style={{ flex: 1, overflowY: "auto", padding: "0 20px" }}>
              <div style={{ textAlign: "center", padding: "18px 0 10px", borderBottom: "2px solid var(--color-text-primary)" }}>
                <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1 }}>{comercio?.nombre || "Restaurante"}</div>
                {comercio?.direccion && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{comercio.direccion}</div>}
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>Mesa {mesaActivaObj.numero}{cuentaActiva.cliente ? ` - ${cuentaActiva.cliente}` : ""}</div>
                <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 4 }}>{new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" })} {new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</div>
              </div>
              <div style={{ borderBottom: "1px dashed var(--color-border-secondary)", padding: "10px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>
                  <span style={{ flex: 1 }}>Item</span>
                  <span style={{ width: 36, textAlign: "center" }}>Cant</span>
                  <span style={{ width: 70, textAlign: "right" }}>P.Unit</span>
                  <span style={{ width: 80, textAlign: "right" }}>Subtotal</span>
                </div>
                {getCuentaItems(mesaActiva).map((item, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px dotted var(--color-border-tertiary)", fontSize: 14 }}>
                    <span style={{ flex: 1, fontWeight: 500 }}>{item.nombre}{item.esTemporario ? " *" : ""}</span>
                    <span style={{ width: 36, textAlign: "center", color: "var(--color-text-secondary)" }}>{item.qty}</span>
                    <span style={{ width: 70, textAlign: "right", color: "var(--color-text-secondary)" }}>$ {formatMoney(item.precio)}</span>
                    <span style={{ width: 80, textAlign: "right", fontWeight: 600 }}>$ {formatMoney(item.precio * item.qty)}</span>
                  </div>
                ))}
              </div>
              <div style={{ padding: "14px 0 8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 18, fontWeight: 800 }}>TOTAL</span>
                <span style={{ fontSize: 22, fontWeight: 800 }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</span>
              </div>
              {getCuentaItems(mesaActiva).some(i => i.esTemporario) && <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", fontStyle: "italic", paddingBottom: 8 }}>* Item temporario</div>}
              {cuentaActiva.notas && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", padding: "4px 0 12px" }}>Notas: {cuentaActiva.notas}</div>}
              <div style={{ textAlign: "center", fontSize: 11, color: "var(--color-text-tertiary)", padding: "10px 0 16px" }}>Gracias por su visita</div>
            </div>

            : <>
              {/* Cliente y notas */}
              {cuentaActiva && <div style={{ padding: "10px 20px", display: "flex", gap: 8 }}>
                <input value={cuentaActiva.cliente || ""} onChange={e => updateClienteCuenta(mesaActiva, e.target.value)} placeholder="Cliente (opcional)" style={{ flex: 1, fontSize: 13 }} />
                <input value={cuentaActiva.notas || ""} onChange={e => updateNotasCuenta(mesaActiva, e.target.value)} placeholder="Notas" style={{ flex: 1, fontSize: 13 }} />
              </div>}

              {/* Items */}
              <div style={{ flex: 1, overflowY: "auto", padding: "0 20px" }}>
                {getCuentaItems(mesaActiva).length === 0
                  ? <div style={{ padding: "30px 0", textAlign: "center", color: "var(--color-text-secondary)", fontSize: 13 }}>Sin items. Agrega del menu o crea un item temporario.</div>
                  : <div style={{ display: "grid", gap: 2 }}>
                      {getCuentaItems(mesaActiva).map(item => (
                        <div key={item.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "0.5px solid var(--color-border-tertiary)" }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}>
                              {item.nombre}
                              {item.esTemporario && <span style={{ fontSize: 10, background: "#DBEAFE", color: "#1D4ED8", padding: "1px 6px", borderRadius: 4, fontWeight: 600 }}>temp</span>}
                            </div>
                            <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>$ {formatMoney(item.precio)} c/u</div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <button onClick={() => cambiarQtyItem(mesaActiva, item.id, -1)} style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>-</button>
                            <span style={{ fontWeight: 600, fontSize: 14, minWidth: 20, textAlign: "center" }}>{item.qty}</span>
                            <button onClick={() => cambiarQtyItem(mesaActiva, item.id, 1)} style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
                          </div>
                          <span style={{ fontWeight: 600, fontSize: 14, minWidth: 60, textAlign: "right" }}>$ {formatMoney(item.precio * item.qty)}</span>
                          <button onClick={() => eliminarItemCuenta(mesaActiva, item.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-tertiary)", fontSize: 14 }}>x</button>
                        </div>
                      ))}
                    </div>
                }

                {/* Selector menu */}
                {showMenu && <div style={{ marginTop: 12, borderTop: "1px solid var(--color-border-tertiary)", paddingTop: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                    <input value={busquedaMenu} onChange={e => setBusquedaMenu(e.target.value)} placeholder="Buscar..." style={{ flex: 1, fontSize: 13 }} />
                    <button onClick={() => { setShowMenu(false); setBusquedaMenu(""); setCatActiva(null); }} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)", fontSize: 14 }}>x</button>
                  </div>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 10 }}>
                    <button onClick={() => setCatActiva(null)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 12, border: "0.5px solid var(--color-border-secondary)", background: !catActiva ? "var(--color-text-primary)" : "var(--color-background-primary)", color: !catActiva ? "var(--color-background-primary)" : "var(--color-text-primary)", cursor: "pointer" }}>Todo</button>
                    {cats.map(c => <button key={c} onClick={() => setCatActiva(catActiva === c ? null : c)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 12, border: "0.5px solid var(--color-border-secondary)", background: catActiva === c ? "var(--color-text-primary)" : "var(--color-background-primary)", color: catActiva === c ? "var(--color-background-primary)" : "var(--color-text-primary)", cursor: "pointer" }}>{c}</button>)}
                  </div>
                  <div style={{ maxHeight: 200, overflowY: "auto", display: "grid", gap: 2 }}>
                    {menuFiltrado.map(item => (
                      <div key={item.id} onClick={() => agregarItemCuenta(mesaActiva, item)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", cursor: "pointer", borderRadius: 6, fontSize: 13, background: "var(--color-background-secondary)" }}>
                        <span>{item.nombre}</span>
                        <span style={{ fontWeight: 600, color: "var(--color-text-secondary)" }}>$ {formatMoney(item.precio)}</span>
                      </div>
                    ))}
                    {menuFiltrado.length === 0 && <div style={{ padding: 10, fontSize: 12, color: "var(--color-text-secondary)", textAlign: "center" }}>Sin resultados</div>}
                  </div>
                </div>}

                {/* Form item temporario */}
                {showTempForm && <div style={{ marginTop: 12, borderTop: "1px solid var(--color-border-tertiary)", paddingTop: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Item temporario</div>
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 2 }}>Nombre</div>
                      <input value={tempNombre} onChange={e => setTempNombre(e.target.value)} placeholder="Ej: Menu infantil" style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }} />
                    </div>
                    <div style={{ width: 90 }}>
                      <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 2 }}>Precio</div>
                      <input type="number" value={tempPrecio} onChange={e => setTempPrecio(e.target.value)} placeholder="0" style={{ width: "100%", boxSizing: "border-box", fontSize: 13 }} />
                    </div>
                    <Btn small primary disabled={!tempNombre.trim() || !tempPrecio} onClick={() => {
                      agregarItemCuenta(mesaActiva, { nombre: tempNombre.trim(), precio: Number(tempPrecio) }, true);
                      setTempNombre(""); setTempPrecio(""); setShowTempForm(false);
                      if (typeof notify === "function") notify("Item temporario agregado", "success");
                    }}>+</Btn>
                    <button onClick={() => { setShowTempForm(false); setTempNombre(""); setTempPrecio(""); }} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)", fontSize: 14 }}>x</button>
                  </div>
                </div>}

                {/* Panel dividir cuenta */}
                {showDividir && <div style={{ marginTop: 12, borderTop: "1px solid var(--color-border-tertiary)", padding: "12px 0" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, textAlign: "center", color: "var(--color-text-secondary)" }}>Dividir cuenta</div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: 12 }}>
                    <span style={{ fontSize: 13 }}>Personas:</span>
                    <button onClick={() => setNPersonas(p => Math.max(2, p - 1))} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>-</button>
                    <span style={{ fontWeight: 700, fontSize: 16, minWidth: 24, textAlign: "center" }}>{nPersonas}</span>
                    <button onClick={() => setNPersonas(p => p + 1)} style={{ width: 28, height: 28, borderRadius: 6, border: "1px solid var(--color-border-secondary)", background: "var(--color-background-secondary)", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                    <div style={{ ...S.card, padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Total</div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</div>
                    </div>
                    <div style={{ ...S.card, padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4 }}>Por persona</div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>$ {formatMoney(Math.ceil(getCuentaTotal(mesaActiva) / nPersonas))}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <button onClick={() => setShowDividir(false)} style={{ fontSize: 12, background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)", textDecoration: "underline" }}>x cerrar</button>
                  </div>
                </div>}
              </div>
            </>}

            {/* Footer */}
            <div style={{ padding: "14px 20px", borderTop: "1px solid var(--color-border-tertiary)" }}>
              {showResumen ? <>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn small full onClick={() => setShowResumen(false)}>Volver a editar</Btn>
                  <Btn small full danger onClick={() => cerrarMesa(mesaActiva)}>Cerrar mesa</Btn>
                </div>
              </> : <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>Total</span>
                  <span style={{ fontSize: 20, fontWeight: 800 }}>$ {formatMoney(getCuentaTotal(mesaActiva))}</span>
                </div>
                <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                  <Btn small full onClick={() => { setShowMenu(!showMenu); setShowTempForm(false); }}>{showMenu ? "Cerrar menu" : "Agregar del menu"}</Btn>
                  <Btn small full onClick={() => { setShowTempForm(!showTempForm); setShowMenu(false); }}>{showTempForm ? "Cancelar" : "Item temp"}</Btn>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {itemsCount > 0 && <Btn small full onClick={() => pedirCuenta(mesaActiva)}>Pedir cuenta</Btn>}
                  {estadoActual === "ocupada" && itemsCount > 0 && <Btn small full onClick={() => { setShowDividir(!showDividir); setShowMenu(false); setShowTempForm(false); }}>{showDividir ? "Dividir x" : "Dividir"}</Btn>}
                  {estadoActual === "ocupada" && itemsCount > 0 && <Btn small full onClick={() => imprimirComanda(mesaActiva)}>Comanda</Btn>}
                  <Btn small full danger onClick={() => cerrarMesa(mesaActiva)}>Cerrar mesa</Btn>
                </div>
              </>}
            </div>
          </>}
        </div>
      </div>;
    })()}
  </div>;
}
