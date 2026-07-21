import { useState } from "react";
import { apiRequest } from "../lib/httpBackendClient";

const QUICK_ACTIONS = [
  { label: "¿Qué es PedidoSimple?", keywords: ["que es", "pedido simple", "pedidosimple"], answer: "PedidoSimple es una plataforma para crear un menú digital, recibir pedidos online y organizar delivery o retiro desde un solo lugar." },
  { label: "¿Tiene prueba gratis?", keywords: ["prueba", "gratis", "7 dias", "siete dias"], answer: "Sí. Podés crear tu comercio y probarlo gratis durante 7 días. Después podés continuar con el plan mensual." },
  { label: "¿Cómo funciona el delivery?", keywords: ["delivery", "envio", "reparto", "repartidor"], answer: "Podés ofrecer delivery propio, configurar costos y zonas, asignar pedidos a repartidores y seguir cada entrega." },
  { label: "¿Cómo recibo pedidos?", keywords: ["pedido", "menu", "qr", "online"], answer: "Compartís el link o QR de tu menú. Tus clientes eligen productos, indican sus datos y envían el pedido directamente a tu panel." },
  { label: "Hablar con soporte", keywords: ["soporte", "ayuda", "whatsapp", "persona"], answer: "Podés hablar con nuestro equipo por WhatsApp para recibir ayuda personalizada." },
];

function normalize(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function findAnswer(value) {
  const text = normalize(value);
  const match = QUICK_ACTIONS.find((item) => item.keywords.some((keyword) => text.includes(normalize(keyword))));
  return match?.answer || "Puedo ayudarte con el menú digital, pedidos, delivery, prueba gratis y soporte. Elegí una opción o escribí tu consulta.";
}

export default function SimpleChatbot({ supportUrl = "https://wa.me/542352487435?text=Hola%2C%20necesito%20ayuda%20con%20PedidoSimple." }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([{ role: "assistant", text: "¡Hola! Soy el asistente de PedidoSimple. ¿En qué puedo ayudarte?" }]);

  async function send(text = input) {
    const value = String(text || "").trim();
    if (!value || loading) return;
    const history = messages;
    setMessages((current) => [...current, { role: "user", text: value }]);
    setInput("");
    setLoading(true);
    try {
      const result = await apiRequest("/api/chatbot", { method: "POST", body: { message: value, messages: [...history, { role: "user", text: value }] } });
      const answer = result.data?.answer || findAnswer(value);
      setMessages((current) => [...current, { role: "assistant", text: answer }]);
    } catch {
      setMessages((current) => [...current, { role: "assistant", text: findAnswer(value) }]);
    } finally {
      setLoading(false);
    }
  }

  return <div className="simple-chatbot" aria-live="polite">
    {open && <section className="simple-chatbot__panel" aria-label="Chat de ayuda">
      <header className="simple-chatbot__header">
        <div><strong>Ayuda PedidoSimple</strong><span>Asistente con Gemini</span></div>
        <button type="button" aria-label="Cerrar chatbot" onClick={() => setOpen(false)}>×</button>
      </header>
      <div className="simple-chatbot__messages">
        {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`simple-chatbot__message simple-chatbot__message--${message.role}`}>{message.text}</div>)}
        {loading && <div className="simple-chatbot__message simple-chatbot__message--assistant">Escribiendo...</div>}
      </div>
      <div className="simple-chatbot__quick-actions">
        {QUICK_ACTIONS.slice(0, 3).map((action) => <button key={action.label} type="button" onClick={() => send(action.label)}>{action.label}</button>)}
      </div>
      <form className="simple-chatbot__form" onSubmit={(event) => { event.preventDefault(); send(); }}>
        <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Escribí tu consulta..." aria-label="Escribí tu consulta" />
        <button type="submit" aria-label="Enviar consulta" disabled={!input.trim() || loading}>{loading ? "..." : "Enviar"}</button>
      </form>
      <a className="simple-chatbot__support" href={supportUrl} target="_blank" rel="noreferrer">Hablar con soporte por WhatsApp</a>
    </section>}
    <button type="button" className="simple-chatbot__launcher" aria-expanded={open} aria-label={open ? "Cerrar ayuda" : "Abrir ayuda"} onClick={() => setOpen((value) => !value)}>
      <span aria-hidden="true">?</span><span>{open ? "Cerrar" : "Ayuda"}</span>
    </button>
  </div>;
}
