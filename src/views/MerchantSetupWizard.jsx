import { useEffect, useMemo, useRef, useState } from "react";
import { commerceLocation } from '../lib/commerceTime';
import CommerceLocationFields from './CommerceLocationFields';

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
    ...commerceLocation(contacto),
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
    productImage: "",
  };
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

async function optimizeProductPhoto(file) {
  if (!String(file?.type || "").startsWith("image/")) throw new Error("Elegí una imagen JPG, PNG o WebP.");
  if (file.size > 8 * 1024 * 1024) throw new Error("La imagen supera el máximo de 8 MB.");
  const source = await fileToDataUrl(file);
  const image = await new Promise((resolve, reject) => {
    const nextImage = new Image();
    nextImage.onload = () => resolve(nextImage);
    nextImage.onerror = () => reject(new Error("No se pudo abrir la imagen."));
    nextImage.src = source;
  });
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return source;
  let scale = Math.min(1, 900 / image.naturalWidth, 900 / image.naturalHeight);
  let quality = 0.86;
  let output = source;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.width = width;
    canvas.height = height;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    output = canvas.toDataURL("image/jpeg", quality);
    if (output.length <= 560000) break;
    if (quality > 0.58) quality -= 0.08;
    else scale *= 0.84;
  }
  return output;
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

function SetupIcon({ name, size = 24 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true };
  if (name === "brand" || name === "app") return <svg {...common}>
    <path d="M5.5 10.3V19h13v-8.7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4.4 5.5h15.2l1 4a2.2 2.2 0 0 1-3.9 1.8A2.3 2.3 0 0 1 12 11a2.3 2.3 0 0 1-4.7.3 2.2 2.2 0 0 1-3.9-1.8l1-4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M9 19v-4.5h6V19M9.2 3h5.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>;
  if (name === "whatsapp") return <svg {...common}>
    <path d="M20.5 11.7a8.3 8.3 0 0 1-12.3 7.2L4 20l1.1-4a8.3 8.3 0 1 1 15.4-4.3Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M8.5 7.8c.2-.4.5-.4.8-.4h.4c.2 0 .4.1.5.4l.8 1.9c.1.3.1.5-.1.7l-.7.8c-.2.2-.1.4 0 .6.6 1.2 1.6 2.1 2.8 2.7.2.1.4.1.6-.1l.9-1.1c.2-.2.4-.3.7-.2l1.9.9c.3.1.4.3.4.6 0 .4-.2 1.3-.8 1.8-.5.5-1.3.8-2.2.8-1 0-2.8-.4-4.8-2.1-2.3-2-3.4-4.5-3.4-5.8 0-.7.2-1.2.6-1.5Z" fill="currentColor" />
  </svg>;
  if (name === "pickup") return <svg {...common}>
    <path d="M5 10h14v10H5zM4 6h16l-1 4H5L4 6ZM8 6V4h8v2M9 14h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
  if (name === "delivery") return <svg {...common}>
    <circle cx="7" cy="18" r="2" stroke="currentColor" strokeWidth="1.8" /><circle cx="18" cy="18" r="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M9 18h5.2l2.1-5.4h-5.1l-1.4 2.5H6.5L5 12h3M16.3 12.6 15 9h2.3l1.2 2M14.4 6.5h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
  if (name === "cash") return <svg {...common}>
    <rect x="3" y="6" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" /><path d="M6 9h.01M18 15h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>;
  if (name === "photo") return <svg {...common}>
    <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="9" cy="10" r="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="m5.5 17 4-4 2.6 2.5 2.3-2.2 4.1 3.7M15.5 8h2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
  return <svg {...common}>
    <path d="M4 8h15m0 0-3-3m3 3-3 3M20 16H5m0 0 3 3m-3-3 3-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function SelectionIcon({ active }) {
  return active ? <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.2 8.3 3 3 6.6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="currentColor" /></svg>;
}

function ChoiceCard({ active, title, detail, onClick, icon }) {
  return <button type="button" className={`merchant-setup-choice${active ? " is-active" : ""}`} aria-pressed={active} onClick={onClick}>
    <span className="merchant-setup-choice__icon"><SetupIcon name={icon} /></span>
    <span><strong>{title}</strong><small>{detail}</small></span>
    <span className="merchant-setup-choice__check"><SelectionIcon active={active} /></span>
  </button>;
}

export default function MerchantSetupWizard({ open, comercio, mandatory = false, onSave, onFinish, onClose }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(() => createDraft(comercio));
  const [error, setError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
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
    setPhotoBusy(false);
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
    { label: "Horario", value: draft.scheduleDays === "todos" ? "Todos los días · Todo el día" : `Lunes a viernes, ${draft.openTime} a ${draft.closeTime}` },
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
        contacto: { ...contacto, ...commerceLocation(draft), ...(draft.moneda ? { moneda: draft.moneda } : {}), telefono: draft.telefono.trim(), direccion: draft.direccion.trim() },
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
      return { ...comercio, contacto: { ...contacto, horarios: [{ dia: draft.scheduleDays === "todos" ? "Lunes a domingo" : "Lunes a viernes", hora: draft.scheduleDays === "todos" ? "00:00 23:59" : `${draft.openTime} ${draft.closeTime}` }] } };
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
        imagen: draft.productImage,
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
    if (current.id === "horarios" && draft.scheduleDays !== "todos" && (!draft.openTime || !draft.closeTime || draft.openTime === draft.closeTime)) return "Elegí un horario de apertura y cierre válido.";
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

  const onProductPhotoChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    setError("");
    try {
      const productImage = await optimizeProductPhoto(file);
      update("productImage", productImage);
    } catch (photoError) {
      setError(String(photoError?.message || "No se pudo cargar la imagen."));
    } finally {
      setPhotoBusy(false);
    }
  };

  return <div className="merchant-setup-overlay" role="presentation">
    <section className="merchant-setup-dialog" role="dialog" aria-modal="true" aria-labelledby="merchant-setup-title">
      <aside className="merchant-setup-sidebar" aria-label="Pasos del configurador">
        <div className="merchant-setup-brand"><span><SetupIcon name="brand" size={25} /></span><div><strong>Configuración inicial</strong><small>Tu comercio, paso a paso</small></div></div>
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

          {current.id === "local" && <CommerceLocationFields value={draft} onChange={location => setDraft(d => ({ ...d, ...location }))} />}
          {current.id === "pedidos" && <div className="merchant-setup-choice-grid">
            <ChoiceCard active={draft.orderMode === "app"} onClick={() => update("orderMode", "app")} icon="app" title="Desde PedidoSimple" detail="Recibís pedidos en el panel, con estados, historial, reportes y seguimiento." />
            <ChoiceCard active={draft.orderMode === "whatsapp"} onClick={() => update("orderMode", "whatsapp")} icon="whatsapp" title="Por WhatsApp" detail="El pedido también queda registrado en tu panel y el cliente lo envía por WhatsApp." />
            {draft.orderMode === "app" && <div className="merchant-setup-benefits">
              <div><span aria-hidden="true">✓</span><p><strong>Todo ordenado en un solo lugar</strong><small>Los pedidos nuevos aparecen automáticamente en el panel.</small></p></div>
              <div><span aria-hidden="true">✓</span><p><strong>Menos errores al tomar pedidos</strong><small>Ves productos, cantidades, datos del cliente y forma de pago.</small></p></div>
              <div><span aria-hidden="true">✓</span><p><strong>Seguimiento e historial</strong><small>Actualizás estados, asignás delivery y consultás reportes de venta.</small></p></div>
            </div>}
            {draft.orderMode === "whatsapp" && <label className="merchant-setup-inline-field"><span>WhatsApp que recibe pedidos</span><input value={draft.orderWhatsapp} onChange={(event) => update("orderWhatsapp", event.target.value)} inputMode="tel" placeholder="Ej: +54 9 11 2345-6789" /><small>Usá código de país. El cliente deberá tocar “Enviar” en WhatsApp.</small></label>}
            {draft.orderMode === "whatsapp" && <div className="merchant-setup-benefits">
              <div><span aria-hidden="true">✓</span><p><strong>Mensaje directo a tu WhatsApp</strong><small>El cliente te envía el pedido con el detalle completo.</small></p></div>
              <div><span aria-hidden="true">✓</span><p><strong>También queda en tu aplicación</strong><small>El pedido se registra en el panel para que lo gestiones desde PedidoSimple.</small></p></div>
              <div><span aria-hidden="true">✓</span><p><strong>Un paso importante</strong><small>El cliente debe tocar “Enviar” en WhatsApp para que recibas el mensaje; revisá el panel antes de tomarlo.</small></p></div>
            </div>}
          </div>}

          {current.id === "ventas" && <div className="merchant-setup-choice-grid">
            <ChoiceCard active={draft.retiro} onClick={() => update("retiro", !draft.retiro)} icon="pickup" title="Retiro en el local" detail="El cliente pasa a buscar su pedido." />
            <ChoiceCard active={draft.delivery} onClick={() => update("delivery", !draft.delivery)} icon="delivery" title="Delivery" detail="Llevás el pedido hasta el cliente." />
            {draft.delivery && <label className="merchant-setup-inline-field"><span>Costo de delivery</span><div><b>$</b><input type="number" min="0" value={draft.deliveryCost} onChange={(event) => update("deliveryCost", event.target.value)} inputMode="decimal" /></div><small>Podés poner 0 si es gratis.</small></label>}
          </div>}

          {current.id === "horarios" && <div className="merchant-setup-form">
            <div className="merchant-setup-segmented" role="group" aria-label="Días de atención">
              <button type="button" className={draft.scheduleDays === "semana" ? "is-active" : ""} onClick={() => update("scheduleDays", "semana")}>Lunes a viernes</button>
              <button type="button" className={draft.scheduleDays === "todos" ? "is-active" : ""} onClick={() => update("scheduleDays", "todos")}>Todos los días</button>
            </div>
            {draft.scheduleDays !== "todos" && <div className="merchant-setup-time-grid">
              <label><span>Desde</span><input type="time" value={draft.openTime} onChange={(event) => update("openTime", event.target.value)} /></label>
              <span aria-hidden="true">→</span>
              <label><span>Hasta</span><input type="time" value={draft.closeTime} onChange={(event) => update("closeTime", event.target.value)} /></label>
            </div>}
            {draft.scheduleDays === "todos" ? <div className="merchant-setup-all-day"><span aria-hidden="true"><SetupIcon name="app" size={21} /></span><div><strong>Disponible todos los días</strong><small>El menú podrá recibir pedidos durante todo el día, sin limitarlo a una franja horaria.</small></div></div> : <div className="merchant-setup-tip"><span aria-hidden="true">i</span><p>Si abrís en horarios diferentes, terminá esta guía y editá las franjas desde <strong>Configuración → Perfil del comercio</strong>.</p></div>}
          </div>}

          {current.id === "pagos" && <div className="merchant-setup-choice-grid">
            <ChoiceCard active={draft.cash} onClick={() => update("cash", !draft.cash)} icon="cash" title="Efectivo" detail="El cliente paga al retirar o recibir." />
            <ChoiceCard active={draft.transfer} onClick={() => update("transfer", !draft.transfer)} icon="transfer" title="Transferencia" detail="Mostrás el alias al confirmar el pedido." />
            {draft.transfer && <label className="merchant-setup-inline-field"><span>Alias para transferencias</span><input value={draft.transferAlias} onChange={(event) => update("transferAlias", event.target.value)} placeholder="Ej: mi.comercio.mp" /><small>El titular se puede completar después desde Configuración → Pagos.</small></label>}
          </div>}

          {current.id === "menu" && <div className="merchant-setup-form">
            {hasExistingMenu && <div className="merchant-setup-existing"><span aria-hidden="true">✓</span><div><strong>Ya tenés {comercio.menu.length} producto{comercio.menu.length === 1 ? "" : "s"}</strong><small>Podés continuar sin crear otro o agregar uno ahora.</small></div></div>}
            <div className="merchant-setup-field-grid">
              <label><span>Categoría</span><input value={draft.category} onChange={(event) => update("category", event.target.value)} placeholder="Ej: Hamburguesas" /></label>
              <label><span>Precio</span><div className="merchant-setup-price-field"><b>$</b><input type="number" min="0" value={draft.productPrice} onChange={(event) => update("productPrice", event.target.value)} inputMode="decimal" placeholder="0" /></div></label>
            </div>
            <label><span>Nombre del producto</span><input value={draft.productName} onChange={(event) => update("productName", event.target.value)} placeholder="Ej: Hamburguesa completa" /></label>
            <label><span>Descripción <small>Opcional</small></span><textarea rows="3" value={draft.productDescription} onChange={(event) => update("productDescription", event.target.value)} placeholder="Ej: Carne, cheddar, lechuga y tomate" /></label>
            <div className={`merchant-setup-photo${draft.productImage ? " has-image" : ""}`}>
              {draft.productImage ? <img src={draft.productImage} alt={`Vista previa de ${draft.productName || "tu producto"}`} /> : <span className="merchant-setup-photo__icon" aria-hidden="true"><SetupIcon name="photo" size={26} /></span>}
              <div className="merchant-setup-photo__copy">
                <strong>Foto del producto <small>Opcional</small></strong>
                <span>{draft.productImage ? "La foto está lista. Podés cambiarla o quitarla." : "Ayuda a que el producto se destaque en el menú online."}</span>
                <div className="merchant-setup-photo__actions">
                  <label htmlFor="merchant-setup-product-photo" className={photoBusy ? "is-disabled" : ""}>{photoBusy ? "Preparando foto…" : draft.productImage ? "Cambiar foto" : "Elegir foto"}</label>
                  <input id="merchant-setup-product-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={onProductPhotoChange} disabled={photoBusy} />
                  {draft.productImage && <button type="button" onClick={() => update("productImage", "")}>Quitar</button>}
                </div>
              </div>
            </div>
            <div className="merchant-setup-tip"><span aria-hidden="true">✓</span><p>Con nombre, categoría y precio alcanza para publicar. La foto también es opcional y puede agregarse después.</p></div>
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
          <button type="button" className="merchant-setup-primary" onClick={goNext}>{current.id === "publicar" ? "Entrar a mi comercio" : current.id === "menu" && hasExistingMenu && !draft.productName.trim() ? "Continuar" : "Guardar y continuar"}<b aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M3 8h9m0 0L8.5 4.5M12 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></b></button>
        </footer>
      </div>
    </section>
  </div>;
}
