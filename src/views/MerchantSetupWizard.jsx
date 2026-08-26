import { useEffect, useMemo, useRef, useState } from "react";

const STEP_DEFINITIONS = [
  { id: "local", eyebrow: "Tu comercio", title: "Contanos lo esencial", description: "Estos datos ayudan a que tus clientes te reconozcan y puedan contactarte." },
  { id: "pedidos", eyebrow: "Recepción", title: "¿Cómo querés gestionar tus pedidos?", description: "Elegí dónde querés recibir cada pedido que arma el cliente." },
  { id: "ventas", eyebrow: "Modalidades", title: "¿Cómo entregás los pedidos?", description: "Elegí al menos una opción. Después podés ajustar costos y horarios por separado." },
  { id: "horarios", eyebrow: "Disponibilidad", title: "¿Cuándo recibís pedidos?", description: "Definí un horario general simple. Más adelante podés agregar franjas distintas por día." },
  { id: "pagos", eyebrow: "Cobros", title: "¿Cómo pueden pagarte?", description: "Activá los medios que ya usás en tu comercio." },
  { id: "menu", eyebrow: "Primer producto", title: "Empecemos tu menú", description: "Creá una categoría y un producto. Las variantes, fotos e ingredientes pueden esperar." },
  { id: "publicar", eyebrow: "Todo listo", title: "Tu comercio ya tiene una base", description: "Podés publicar ahora y seguir mejorándolo cuando quieras." },
];

const normalizeText = (value) => String(value || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const isPickup = (value) => normalizeText(value).includes("retiro") || normalizeText(value).includes("local");
const isDelivery = (value) => normalizeText(value).includes("delivery") || normalizeText(value).includes("envio");
const isCash = (value) => normalizeText(value).includes("efectivo");
const isTransfer = (value) => normalizeText(value).includes("transfer");
const nextId = (items) => Math.max(0, ...(Array.isArray(items) ? items : []).map((item) => Number(item?.id) || 0)) + 1;

function getInitialStep(comercio) {
  const contacto = comercio?.contacto || {};
  if (!String(contacto.telefono || "").trim()) return 0;
  if (!String(contacto.gestionPedidos || "").trim()) return 1;
  if (!(comercio?.envios || []).some((item) => item?.on !== false)) return 2;
  if (!Array.isArray(contacto.horarios) || contacto.horarios.length === 0) return 3;
  if (!(comercio?.pagos || []).some((item) => item?.on !== false)) return 4;
  if (!(comercio?.menu || []).some((item) => item?.on !== false && Number(item?.precio || 0) > 0)) return 5;
  return 6;
}

function createDraft(comercio) {
  const contacto = comercio?.contacto || {};
  const envios = Array.isArray(comercio?.envios) ? comercio.envios : [];
  const pagos = Array.isArray(comercio?.pagos) ? comercio.pagos : [];
  const firstSchedule = Array.isArray(contacto.horarios) ? contacto.horarios[0] : null;
  const scheduleMatch = String(firstSchedule?.hora || "").match(/(\d{1,2}:\d{2}).*?(\d{1,2}:\d{2})/);
  const transferData = contacto.transferencia || {};
  return {
    nombre: String(comercio?.nombre || ""),
    descripcion: String(comercio?.descripcion || ""),
    telefono: String(contacto.telefono || ""),
    direccion: String(contacto.direccion || ""),
    orderMode: contacto.gestionPedidos === "whatsapp" ? "whatsapp" : "app",
    orderWhatsapp: String(contacto.pedidosWhatsapp || contacto.telefono || ""),
    retiro: envios.some((item) => item?.on !== false && isPickup(item?.tipo)),
    delivery: envios.some((item) => item?.on !== false && isDelivery(item?.tipo) && !isPickup(item?.tipo)),
    deliveryCost: String(envios.find((item) => isDelivery(item?.tipo) && !isPickup(item?.tipo))?.costo || "0"),
    scheduleDays: normalizeText(firstSchedule?.dia).includes("domingo") ? "todos" : "semana",
    openTime: scheduleMatch?.[1] || "09:00",
    closeTime: scheduleMatch?.[2] || "22:00",
    cash: pagos.some((item) => item?.on !== false && isCash(item?.metodo)),
    transfer: pagos.some((item) => item?.on !== false && isTransfer(item?.metodo)),
    transferAlias: String(transferData.alias || ""),
    category: String(contacto.menuCategorias?.[0] || comercio?.menu?.[0]?.cat || "Principales"),
    productName: "",
    productDescription: "",
    productPrice: "",
  };
}

function upsertOption(items, predicate, create, enabled) {
  const list = Array.isArray(items) ? [...items] : [];
  const index = list.findIndex(predicate);
  if (index >= 0) {
    list[index] = { ...list[index], on: enabled };
    return list;
  }
  if (enabled) list.push(create(nextId(list)));
  return list;
}

function ChoiceCard({ active, title, detail, onClick, icon }) {
  return <button type="button" className={`merchant-setup-choice${active ? " is-active" : ""}`} aria-pressed={active} onClick={onClick}>
    <span className="merchant-setup-choice__icon" aria-hidden="true">{icon}</span>
    <span><strong>{title}</strong><small>{detail}</small></span>
    <span className="merchant-setup-choice__check" aria-hidden="true">{active ? "✓" : "+"}</span>
  </button>;
}

export default function MerchantSetupWizard({ open, comercio, mandatory = false, onSave, onFinish, onClose }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(() => createDraft(comercio));
  const [error, setError] = useState("");
  const initializedRef = useRef("");

  useEffect(() => {
    if (!open) {
      initializedRef.current = "";
      return;
    }
    const key = `${comercio?.id || "new"}:${mandatory ? "required" : "manual"}`;
    if (initializedRef.current === key) return;
    initializedRef.current = key;
    setDraft(createDraft(comercio));
    setStep(mandatory ? getInitialStep(comercio) : 0);
    setError("");
  }, [open, comercio?.id, mandatory]);

  const current = STEP_DEFINITIONS[step];
  const progress = Math.round(((step + 1) / STEP_DEFINITIONS.length) * 100);
  const activeShippingCount = Number(draft.retiro) + Number(draft.delivery);
  const activePaymentCount = Number(draft.cash) + Number(draft.transfer);
  const hasExistingMenu = (comercio?.menu || []).length > 0;
  const summary = useMemo(() => [
    { label: "Contacto", value: draft.telefono || "Sin teléfono" },
    { label: "Pedidos", value: draft.orderMode === "whatsapp" ? "Por WhatsApp" : "En PedidoSimple" },
    { label: "Entrega", value: [draft.retiro && "Retiro", draft.delivery && "Delivery"].filter(Boolean).join(" + ") || "Sin definir" },
    { label: "Horario", value: `${draft.scheduleDays === "todos" ? "Todos los días" : "Lunes a viernes"}, ${draft.openTime} a ${draft.closeTime}` },
    { label: "Pagos", value: [draft.cash && "Efectivo", draft.transfer && "Transferencia"].filter(Boolean).join(" + ") || "Sin definir" },
    { label: "Menú", value: draft.productName ? `${draft.category} · ${draft.productName}` : hasExistingMenu ? `${comercio.menu.length} productos existentes` : "Sin producto" },
  ], [draft, comercio?.menu, hasExistingMenu]);

  if (!open || !comercio) return null;

  const update = (field, value) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setError("");
  };

  const buildStepUpdate = () => {
    const contacto = { ...(comercio.contacto || {}) };
    if (current.id === "local") {
      return {
        ...comercio,
        nombre: draft.nombre.trim(),
        descripcion: draft.descripcion.trim(),
        contacto: { ...contacto, telefono: draft.telefono.trim(), direccion: draft.direccion.trim() },
      };
    }
    if (current.id === "pedidos") {
      return { ...comercio, contacto: { ...contacto, gestionPedidos: draft.orderMode, pedidosWhatsapp: draft.orderMode === "whatsapp" ? draft.orderWhatsapp.trim() : "" } };
    }
    if (current.id === "ventas") {
      let envios = Array.isArray(comercio.envios) ? [...comercio.envios] : [];
      envios = upsertOption(envios, (item) => isPickup(item?.tipo), (id) => ({ id, tipo: "Retiro en local", costo: 0, on: true, horarios: [] }), draft.retiro);
      envios = upsertOption(envios, (item) => isDelivery(item?.tipo) && !isPickup(item?.tipo), (id) => ({ id, tipo: "Delivery", costo: Math.max(0, Number(draft.deliveryCost || 0)), on: true, horarios: [] }), draft.delivery);
      envios = envios.map((item) => isDelivery(item?.tipo) && !isPickup(item?.tipo) ? { ...item, costo: Math.max(0, Number(draft.deliveryCost || 0)) } : item);
      return { ...comercio, envios };
    }
    if (current.id === "horarios") {
      return { ...comercio, contacto: { ...contacto, horarios: [{ dia: draft.scheduleDays === "todos" ? "Lunes a domingo" : "Lunes a viernes", hora: `${draft.openTime} ${draft.closeTime}` }] } };
    }
    if (current.id === "pagos") {
      let pagos = Array.isArray(comercio.pagos) ? [...comercio.pagos] : [];
      pagos = upsertOption(pagos, (item) => isCash(item?.metodo), (id) => ({ id, metodo: "Efectivo", on: true }), draft.cash);
      pagos = upsertOption(pagos, (item) => isTransfer(item?.metodo), (id) => ({ id, metodo: "Transferencia", on: true }), draft.transfer);
      return { ...comercio, pagos, contacto: { ...contacto, transferencia: { ...(contacto.transferencia || {}), alias: draft.transferAlias.trim() } } };
    }
    if (current.id === "menu") {
      if (!draft.productName.trim() && hasExistingMenu) return comercio;
      const category = draft.category.trim();
      const product = {
        id: nextId(comercio.menu),
        cat: category,
        nombre: draft.productName.trim(),
        descripcion: draft.productDescription.trim(),
        precio: Math.max(0, Number(draft.productPrice || 0)),
        on: true,
        disponibleEnApp: true,
        disponibleParaDelivery: true,
        ingredientes: [],
        unidades: [],
      };
      const categories = [...new Set([...(Array.isArray(contacto.menuCategorias) ? contacto.menuCategorias : []), category].filter(Boolean))];
      return { ...comercio, menu: [...(comercio.menu || []), product], contacto: { ...contacto, menuCategorias: categories } };
    }
    return comercio;
  };

  const validateStep = () => {
    if (current.id === "local" && !draft.nombre.trim()) return "Escribí el nombre de tu comercio.";
    if (current.id === "local" && !draft.telefono.trim()) return "Ingresá un teléfono o WhatsApp de contacto.";
    if (current.id === "pedidos" && draft.orderMode === "whatsapp" && !draft.orderWhatsapp.replace(/\D/g, "")) return "Ingresá el WhatsApp que recibirá los pedidos.";
    if (current.id === "ventas" && activeShippingCount === 0) return "Elegí retiro, delivery o ambas opciones.";
    if (current.id === "horarios" && (!draft.openTime || !draft.closeTime || draft.openTime === draft.closeTime)) return "Elegí un horario de apertura y cierre válido.";
    if (current.id === "pagos" && activePaymentCount === 0) return "Activá al menos un medio de pago.";
    if (current.id === "pagos" && draft.transfer && !draft.transferAlias.trim()) return "Ingresá el alias de la cuenta para transferencia.";
    if (current.id === "menu" && !hasExistingMenu && !draft.category.trim()) return "Escribí el nombre de la categoría.";
    if (current.id === "menu" && !hasExistingMenu && !draft.productName.trim()) return "Escribí el nombre de tu primer producto.";
    if (current.id === "menu" && !hasExistingMenu && Number(draft.productPrice || 0) <= 0) return "Ingresá un precio mayor a cero.";
    if (current.id === "menu" && draft.productName.trim() && Number(draft.productPrice || 0) <= 0) return "Ingresá un precio mayor a cero.";
    return "";
  };

  const goNext = () => {
    const validationError = validateStep();
    if (validationError) {
      setError(validationError);
      return;
    }
    if (current.id !== "publicar") {
      const updated = buildStepUpdate();
      onSave?.(updated);
      setStep((value) => Math.min(STEP_DEFINITIONS.length - 1, value + 1));
      return;
    }
    onFinish?.();
  };

  return <div className="merchant-setup-overlay" role="presentation">
    <section className="merchant-setup-dialog" role="dialog" aria-modal="true" aria-labelledby="merchant-setup-title">
      <aside className="merchant-setup-sidebar" aria-label="Pasos del configurador">
        <div className="merchant-setup-brand"><span aria-hidden="true">PS</span><div><strong>Configuración inicial</strong><small>Tu comercio, paso a paso</small></div></div>
        <div className="merchant-setup-progress-copy"><strong>{progress}%</strong><span>completado</span></div>
        <div className="merchant-setup-progress" aria-label={`Progreso ${progress}%`}><span style={{ width: `${progress}%` }} /></div>
        <ol className="merchant-setup-steps">
          {STEP_DEFINITIONS.map((item, index) => <li key={item.id} className={`${index === step ? "is-active" : ""}${index < step ? " is-done" : ""}`}><span>{index < step ? "✓" : index + 1}</span><div><strong>{item.eyebrow}</strong><small>{index < step ? "Listo" : index === step ? "En curso" : "Pendiente"}</small></div></li>)}
        </ol>
        <div className="merchant-setup-help"><strong>Sin palabras técnicas</strong><span>Luego vas a poder ajustar cada detalle desde Configuración.</span></div>
      </aside>

      <div className="merchant-setup-main">
        {!mandatory && <button type="button" className="merchant-setup-close" aria-label="Cerrar configurador" onClick={onClose}>×</button>}
        <div className="merchant-setup-mobile-progress"><span>Paso {step + 1} de {STEP_DEFINITIONS.length}</span><strong>{progress}%</strong></div>
        <div className="merchant-setup-slide" key={current.id}>
          <header className="merchant-setup-header"><span>{current.eyebrow}</span><h2 id="merchant-setup-title">{current.title}</h2><p>{current.description}</p></header>

          {current.id === "local" && <div className="merchant-setup-form">
            <label><span>Nombre del comercio</span><input value={draft.nombre} onChange={(event) => update("nombre", event.target.value)} autoFocus placeholder="Ej: La Esquina" /></label>
            <label><span>Descripción breve <small>Opcional</small></span><input value={draft.descripcion} onChange={(event) => update("descripcion", event.target.value)} placeholder="Ej: Hamburguesas caseras y papas" /></label>
            <div className="merchant-setup-field-grid">
              <label><span>WhatsApp o teléfono</span><input value={draft.telefono} onChange={(event) => update("telefono", event.target.value)} inputMode="tel" placeholder="Ej: 11 2345-6789" /></label>
              <label><span>Dirección <small>Opcional</small></span><input value={draft.direccion} onChange={(event) => update("direccion", event.target.value)} placeholder="Ej: Av. San Martín 123" /></label>
            </div>
          </div>}

          {current.id === "pedidos" && <div className="merchant-setup-choice-grid">
            <ChoiceCard active={draft.orderMode === "app"} onClick={() => update("orderMode", "app")} icon="PS" title="Desde PedidoSimple" detail="Recibís pedidos en el panel, con estados, historial, reportes y seguimiento." />
            <ChoiceCard active={draft.orderMode === "whatsapp"} onClick={() => update("orderMode", "whatsapp")} icon="W" title="Por WhatsApp" detail="El cliente arma el pedido y abre un mensaje listo para enviarte." />
            {draft.orderMode === "whatsapp" && <label className="merchant-setup-inline-field"><span>WhatsApp que recibe pedidos</span><input value={draft.orderWhatsapp} onChange={(event) => update("orderWhatsapp", event.target.value)} inputMode="tel" placeholder="Ej: +54 9 11 2345-6789" /><small>Usá código de país. El cliente deberá tocar “Enviar” en WhatsApp.</small></label>}
            {draft.orderMode === "whatsapp" && <div className="merchant-setup-tip"><span aria-hidden="true">i</span><p>En este modo el pedido <strong>no aparece en el panel ni tiene seguimiento</strong>. Podés cambiar a PedidoSimple más adelante.</p></div>}
          </div>}

          {current.id === "ventas" && <div className="merchant-setup-choice-grid">
            <ChoiceCard active={draft.retiro} onClick={() => update("retiro", !draft.retiro)} icon="⌂" title="Retiro en el local" detail="El cliente pasa a buscar su pedido." />
            <ChoiceCard active={draft.delivery} onClick={() => update("delivery", !draft.delivery)} icon="▸" title="Delivery" detail="Llevás el pedido hasta el cliente." />
            {draft.delivery && <label className="merchant-setup-inline-field"><span>Costo de delivery</span><div><b>$</b><input type="number" min="0" value={draft.deliveryCost} onChange={(event) => update("deliveryCost", event.target.value)} inputMode="decimal" /></div><small>Podés poner 0 si es gratis.</small></label>}
          </div>}

          {current.id === "horarios" && <div className="merchant-setup-form">
            <div className="merchant-setup-segmented" role="group" aria-label="Días de atención">
              <button type="button" className={draft.scheduleDays === "semana" ? "is-active" : ""} onClick={() => update("scheduleDays", "semana")}>Lunes a viernes</button>
              <button type="button" className={draft.scheduleDays === "todos" ? "is-active" : ""} onClick={() => update("scheduleDays", "todos")}>Todos los días</button>
            </div>
            <div className="merchant-setup-time-grid">
              <label><span>Desde</span><input type="time" value={draft.openTime} onChange={(event) => update("openTime", event.target.value)} /></label>
              <span aria-hidden="true">→</span>
              <label><span>Hasta</span><input type="time" value={draft.closeTime} onChange={(event) => update("closeTime", event.target.value)} /></label>
            </div>
            <div className="merchant-setup-tip"><span aria-hidden="true">i</span><p>Si abrís en horarios diferentes, terminá esta guía y editá las franjas desde <strong>Configuración → Perfil del comercio</strong>.</p></div>
          </div>}

          {current.id === "pagos" && <div className="merchant-setup-choice-grid">
            <ChoiceCard active={draft.cash} onClick={() => update("cash", !draft.cash)} icon="$" title="Efectivo" detail="El cliente paga al retirar o recibir." />
            <ChoiceCard active={draft.transfer} onClick={() => update("transfer", !draft.transfer)} icon="↔" title="Transferencia" detail="Mostrás el alias al confirmar el pedido." />
            {draft.transfer && <label className="merchant-setup-inline-field"><span>Alias para transferencias</span><input value={draft.transferAlias} onChange={(event) => update("transferAlias", event.target.value)} placeholder="Ej: mi.comercio.mp" /><small>El CBU, CUIT y titular se pueden agregar después.</small></label>}
          </div>}

          {current.id === "menu" && <div className="merchant-setup-form">
            {hasExistingMenu && <div className="merchant-setup-existing"><span aria-hidden="true">✓</span><div><strong>Ya tenés {comercio.menu.length} producto{comercio.menu.length === 1 ? "" : "s"}</strong><small>Podés continuar sin crear otro o agregar uno ahora.</small></div></div>}
            <div className="merchant-setup-field-grid">
              <label><span>Categoría</span><input value={draft.category} onChange={(event) => update("category", event.target.value)} placeholder="Ej: Hamburguesas" /></label>
              <label><span>Precio</span><div className="merchant-setup-price-field"><b>$</b><input type="number" min="0" value={draft.productPrice} onChange={(event) => update("productPrice", event.target.value)} inputMode="decimal" placeholder="0" /></div></label>
            </div>
            <label><span>Nombre del producto</span><input value={draft.productName} onChange={(event) => update("productName", event.target.value)} placeholder="Ej: Hamburguesa completa" /></label>
            <label><span>Descripción <small>Opcional</small></span><textarea rows="3" value={draft.productDescription} onChange={(event) => update("productDescription", event.target.value)} placeholder="Ej: Carne, cheddar, lechuga y tomate" /></label>
            <div className="merchant-setup-tip"><span aria-hidden="true">✓</span><p>Con nombre, categoría y precio alcanza para publicar. Foto, ingredientes, variantes y promociones son opcionales.</p></div>
          </div>}

          {current.id === "publicar" && <div className="merchant-setup-summary">
            {summary.map((item) => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong><i aria-hidden="true">✓</i></div>)}
            <div className="merchant-setup-ready"><span aria-hidden="true">✓</span><div><strong>La configuración básica está completa</strong><small>Ahora podés entrar al editor simplificado, agregar fotos o crear más productos.</small></div></div>
          </div>}

          {error && <div className="merchant-setup-error" role="alert">{error}</div>}
        </div>

        <footer className="merchant-setup-actions">
          <button type="button" className="merchant-setup-secondary" disabled={step === 0} onClick={() => { setError(""); setStep((value) => Math.max(0, value - 1)); }}>Atrás</button>
          <span>{step + 1} / {STEP_DEFINITIONS.length}</span>
          <button type="button" className="merchant-setup-primary" onClick={goNext}>{current.id === "publicar" ? "Entrar a mi comercio" : current.id === "menu" && hasExistingMenu && !draft.productName.trim() ? "Continuar" : "Guardar y continuar"}<b aria-hidden="true">→</b></button>
        </footer>
      </div>
    </section>
  </div>;
}
