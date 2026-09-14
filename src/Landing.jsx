import { useEffect, useState } from "react";
import { trackAcquisition } from './lib/acquisition';
import './landing-conversion.css';

function DemoMenu() {
  const [quantities, setQuantities] = useState([0, 0, 0]);
  const [channel, setChannel] = useState('app');
  const [sent, setSent] = useState(false);
  const products = [{ name: 'Pizza mozzarella', price: 12500 }, { name: 'Hamburguesa doble', price: 10500 }, { name: 'Papas fritas', price: 4500 }];
  const total = products.reduce((sum, item, i) => sum + item.price * quantities[i], 0);
  const money = value => `$ ${value.toLocaleString('es-AR')}`;
  return <section id="demo" className="demo-section"><div className="ps-shell">
    <span className="eyebrow">Probalo ahora</span><h2>Armá un pedido. Mirá cómo llega.</h2>
    <p>Demostración con productos y precios de ejemplo. No se envían pedidos ni se realizan cobros.</p>
    <div className="demo-grid"><div className="demo-card"><h3>Lo que ve tu cliente</h3>{products.map((item, index) => <div className="demo-product" key={item.name}><div><strong>{item.name}</strong><span>{money(item.price)}</span></div><div className="demo-quantity"><button type="button" aria-label={`Quitar ${item.name}`} disabled={!quantities[index]} onClick={() => { setSent(false); setQuantities(q => q.map((value, i) => i === index ? Math.max(0, value - 1) : value)); }}>−</button><output aria-label={`Cantidad de ${item.name}`}>{quantities[index]}</output><button type="button" aria-label={`Añadir ${item.name}`} onClick={() => { setSent(false); setQuantities(q => q.map((value, i) => i === index ? value + 1 : value)); trackAcquisition('demo_product_added'); }}>+</button></div></div>)}</div>
    <div className="demo-card"><h3>Lo que recibe tu comercio</h3><div className="demo-modes" role="group" aria-label="Modalidad de la demo">{[['app', 'Aplicación'], ['whatsapp', 'WhatsApp']].map(([id, label]) => <button type="button" key={id} aria-pressed={channel === id} onClick={() => { setChannel(id); setSent(false); trackAcquisition('demo_channel_selected', { channel: id }); }}>{label}</button>)}</div>
    <div className="demo-receipt" aria-live="polite">{!total ? <p>Sumá un producto para ver el pedido.</p> : <><strong>{channel === 'app' ? 'Pedido #DEMO · Pendiente' : '¡Hola! Quiero hacer este pedido:'}</strong>{products.map((item, index) => quantities[index] > 0 && <p key={item.name}>{quantities[index]} × {item.name} · {money(item.price * quantities[index])}</p>)}<strong>Total: {money(total)}</strong><p>Retiro en local · Pago en efectivo</p></>}</div>
    <button type="button" className="button-primary" disabled={!total} onClick={() => { setSent(true); trackAcquisition('demo_completed', { channel }); }}>{channel === 'app' ? 'Simular recepción en el panel' : 'Ver mensaje listo para enviar'}</button>
    {sent && <p role="status">{channel === 'app' ? 'Así comienza el pedido en tu panel. Luego podés prepararlo y marcarlo como entregado.' : 'El cliente abre WhatsApp con este resumen y toca Enviar para mandarlo a tu comercio.'}</p>}
    </div></div><a className="button-text" href="/crear-comercio">Ahora crear mi propio menú →</a>
  </div></section>;
}

const SUPPORT_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20conocer%20PedidoSimple.";
const TRANSFER_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20pagar%20mi%20plan%20de%20PedidoSimple%20por%20transferencia.";

const BENEFITS = [
  { number: "01", title: "Tu menú, tu marca y tu QR", text: "Te damos un código QR listo para imprimir y colocar en mesas, mostrador o vidriera." },
  { number: "02", title: "Pedidos ordenados", text: "Productos, notas, pagos y estados claros para cocina y mostrador." },
  { number: "03", title: "Delivery en ruta", text: "Asigná pedidos a tus repartidores y seguí cada entrega hasta que llega al cliente." },
];

export const FAQS = [
  ["¿Qué es un menú digital?", "Es un menú que tus clientes abren desde un link o QR. En PedidoSimple también pueden hacer el pedido desde ahí."],
  ["¿Es lo mismo que un menú online o menú virtual?", "Sí. Son distintas formas de nombrar el menú que compartís por internet; la diferencia está en que además te ayuda a gestionar los pedidos."],
  ["¿Sirve para restaurantes, bares y rotiserías?", "Sí. Podés adaptar categorías, horarios, retiro, delivery y formas de pago a restaurantes, bares, cafeterías, pizzerías, rotiserías, panaderías y otros comercios gastronómicos."],
  ["¿Puedo administrar mesas y reservas?", "Sí. El plan Menú online + mesas permite diseñar el salón, crear sectores, abrir cuentas, tomar reservas y dar acceso independiente a los mozos."],
  ["¿Puedo usar PedidoSimple desde el celular?", "Sí. El panel, el menú online, el acceso de mozos y el de delivery se adaptan a celulares, tablets y computadoras."],
  ["¿Los pedidos pueden llegar por WhatsApp?", "Sí. Elegís si querés gestionar los pedidos dentro de PedidoSimple o recibir por WhatsApp un mensaje armado con productos, cantidades, datos del cliente y total. Podés cambiar esta opción cuando lo necesites."],
  ["¿PedidoSimple cobra comisión por venta?", "No. El plan es mensual y tu comercio no paga comisión por cada pedido recibido."],
  ["¿Se puede utilizar en cualquier país de Sudamérica?", "Sí. PedidoSimple está listo para funcionar en toda Sudamérica (Argentina, Chile, Uruguay, Paraguay, Bolivia, Perú, Colombia, Ecuador y más). Podés configurar la moneda local de tu país ($ ARS, CLP, UYU, COP, USD), la zona horaria y tu número de WhatsApp."],
  ["¿Cómo funciona la prueba?", "Tenés 1 mes gratis para probar el sistema. Luego podés continuar el plan pagando por transferencia."],
];

const USE_CASES = [
  ["Restaurantes y bares", "Centralizá pedidos, cocina, salón, reservas y cobros sin mezclar la operación."],
  ["Pizzerías y hamburgueserías", "Ofrecé tamaños, variedades, ingredientes y promociones con precios claros."],
  ["Rotiserías y casas de comida", "Actualizá el menú del día y organizá retiro en local o delivery propio."],
  ["Cafeterías y panaderías", "Mostrá productos por horarios, cargá pedidos rápidos y atendé mesas desde el celular."],
];

const FEATURE_GROUPS = [
  { icon: "menu", title: "Menú y productos", text: "Armá una carta con categorías, fotos, variantes, ingredientes, promociones, horarios y disponibilidad.", items: ["Edición desde celular", "Precios y variantes", "QR y enlace propio"] },
  { icon: "orders", title: "Pedidos como vos prefieras", text: "Elegí entre gestionarlos dentro de PedidoSimple o recibir el pedido completo por WhatsApp. También podés cargarlos manualmente.", items: ["Panel o WhatsApp", "Estados en tiempo real", "Tickets personalizables"] },
  { icon: "delivery", title: "Delivery y retiro", text: "Configurá zonas, costos y tiempos. Asigná repartidores y seguí cada entrega sin mezclar comercios.", items: ["Acceso para delivery", "Recargos configurables", "Seguimiento del pedido"] },
  { icon: "tables", title: "Salón y mesas", text: "Diseñá sectores y planos, abrí mesas, cargá consumos y administrá reservas desde cualquier dispositivo.", items: ["Mozos independientes", "Reservas y sectores", "Modo offline"] },
  { icon: "payments", title: "Pagos y promociones", text: "Ofrecé efectivo o transferencia, registrá pagos y creá cupones con límites, fechas y condiciones.", items: ["Historial de pagos", "Cupones controlados", "Recargo por transferencia"] },
  { icon: "team", title: "Equipo y accesos", text: "Creá usuarios para administración, mozos y delivery con accesos separados y seguros para cada comercio.", items: ["Usuarios por comercio", "Roles y permisos", "Trabajo simultáneo"] },
  { icon: "reports", title: "Reportes para decidir", text: "Consultá ventas, productos más y menos vendidos, medios de pago e información útil de cada jornada.", items: ["Ventas del día", "Productos rentables", "Historial por fechas"] },
  { icon: "settings", title: "Tu marca y operación", text: "Personalizá colores, logo, ticket, horarios y mensajes. Pausá temporalmente el comercio cuando lo necesites.", items: ["Temas personalizados", "Avisos programados", "Soporte por WhatsApp"] },
];

function useReveal() {
  useEffect(() => {
    const nodes = [...document.querySelectorAll("[data-reveal]")];
    if (!("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible", "reveal-enter");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
}

function Arrow() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function FeatureIcon({ name }) {
  const paths = {
    menu: <><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
    orders: <><path d="M7 4h10l2 3v13H5V7z" /><path d="M9 4v4h6V4M9 12h6M9 16h4" /></>,
    delivery: <><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
    tables: <><rect x="4" y="5" width="16" height="10" rx="2" /><path d="M8 15v5M16 15v5M4 10H2M22 10h-2" /></>,
    payments: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
    team: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="10" r="2" /><path d="M3 20c0-4 2-6 6-6s6 2 6 6M15 15c3 0 5 2 5 5" /></>,
    reports: <><path d="M4 20V9M10 20V4M16 20v-7M22 20H2" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1A8 8 0 0 0 15 6l-.3-2.6h-4L10.4 6a8 8 0 0 0-1.5.9l-2.4-1-2 3.4 2 1.5a7 7 0 0 0 0 2.2l-2 1.5 2 3.4 2.4-1a8 8 0 0 0 1.5.9l.3 2.6h4l.3-2.6a8 8 0 0 0 1.5-.9l2.4 1 2-3.4-2-1.5a7 7 0 0 0 .1-1z" /></>,
  };
  return <span className="feature-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg></span>;
}

function Logo() {
  return <span className="ps-logo" aria-label="PedidoSimple"><img src="/pedidosimple-icon.png" alt="" /><img src="/pedidosimple-wordmark.png" alt="" /></span>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return <header className="ps-header">
    <div className="ps-shell header-inner">
      <a href="/" onClick={close}><Logo /></a>
      <nav className="desktop-nav" aria-label="Principal"><a href="/#como-funciona">Cómo funciona</a><a href="/#funciones">Funciones</a><a href="/#demo">Demostración</a><a href="/#plan">Planes</a></nav>
      <div className="header-actions"><a className="login-link" href="/login">Ingresar</a><a className="header-cta" href="/crear-comercio">Probar gratis <Arrow /></a></div>
      <button type="button" className={`menu-toggle${open ? " is-open" : ""}`} aria-label={open ? "Cerrar menú" : "Abrir menú"} aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen((value) => !value)}><span /><span /></button>
    </div>
    {open && <nav id="mobile-navigation" className="mobile-nav ps-shell" aria-label="Navegación móvil"><a href="/#como-funciona" onClick={close}>Cómo funciona</a><a href="/#funciones" onClick={close}>Funciones</a><a href="/#demo" onClick={close}>Demostración</a><a href="/#plan" onClick={close}>Planes</a><a href="/login" onClick={close}>Ingresar</a><a className="mobile-cta" href="/crear-comercio" onClick={close}>Empezar 1 mes gratis</a></nav>}
  </header>;
}

function Hero() {
  return <section className="hero-section">
    <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
    <div className="ps-shell hero-grid">
      <div className="hero-copy" data-reveal>
        <span className="eyebrow"><span className="live-dot" aria-hidden="true" /> Para restaurantes en Argentina y toda Sudamérica</span>
        <h1>Tu <em>menú digital con QR.</em> Tus pedidos, más simples.</h1>
        <p>Tus clientes eligen desde el celular. Vos recibís el pedido armado por WhatsApp o lo gestionás en PedidoSimple, con delivery, retiro y seguimiento.</p>
        <div className="hero-buttons"><a className="button-primary" href="/crear-comercio">Probar 1 mes gratis <Arrow /></a><a className="button-text button-demo-glass" href="#demo">Ver demo sin registrarme <span>↓</span></a></div>
        <div className="hero-trust-badges">
          <span><i className="badge-check">✓</i> Sin tarjeta de crédito</span>
          <span><i className="badge-check">✓</i> Listo en 10 min</span>
          <span><i className="badge-check">✓</i> 1 mes gratis</span>
          <span><i className="badge-check">✓</i> Cancelás cuando quieras</span>
          <span><i className="badge-check">🌎</i> Toda Sudamérica</span>
        </div>
        <div className="hero-proof"><span><b>1 mes</b> de prueba gratis</span><span><b>0%</b> de comisión por pedido</span><span><b>QR incluido</b> listo para imprimir</span><span><b>🌎 Sudamérica:</b> Monedas y husos horarios locales</span></div>
      </div>
      <div className="hero-preview" data-reveal>
        <div className="preview-phone">
          <div className="phone-notch"><span className="notch-speaker" /><span className="notch-cam" /></div>
          <div className="preview-window">
            <div className="preview-content">
              <div className="preview-store">
                <div className="preview-logo">BR</div>
                <div>
                  <strong>Brasa Restaurante</strong>
                  <small><span className="live-dot-sm" /> Abierto ahora · 15-25 min</small>
                </div>
              </div>
              <div className="phone-pills" aria-hidden="true">
                <span className="phone-pill active">🔥 Populares</span>
                <span className="phone-pill">🍕 Pizzas</span>
                <span className="phone-pill">🍔 Burgers</span>
              </div>
              <div className="phone-dish-card">
                <div className="phone-dish-img-wrap">
                  <img src="/landing-pizza.jpg" width="420" height="190" fetchpriority="high" alt="Ejemplo de menú digital para restaurante" />
                  <span className="phone-dish-badge">Especialidad</span>
                </div>
                <div className="preview-title">
                  <div className="phone-title-row">
                    <strong>Pizza de masa madre</strong>
                    <span className="phone-price-tag">$ 12.500</span>
                  </div>
                  <p>Mozzarella fior di latte, albahaca fresca y tomate San Marzano.</p>
                </div>
                <div className="preview-bottom">
                  <b>$ 12.500</b>
                  <a href="#demo" className="phone-add-btn" aria-label="Probar el menú de demostración">+ Agregar</a>
                </div>
              </div>
              <div className="phone-floating-cart" aria-hidden="true">
                <span>🛍️ Ver pedido (1 producto)</span>
                <b>$ 12.500 →</b>
              </div>
            </div>
          </div>
        </div>
        <div className="whatsapp-floating-bubble">
          <span className="wa-bubble-icon" aria-hidden="true">💬</span>
          <div>
            <small>Notificación en WhatsApp</small>
            <strong>Nuevo pedido #142 · Burger + Papas ($ 14.500)</strong>
          </div>
        </div>
        <div className="order-toast"><span>✓</span><div><small>Así se ve en tu panel</small><strong>Pedido recibido · Para preparar</strong></div></div>
        <div className="preview-caption">Tu marca. Tu menú. Una experiencia más simple.</div>
      </div>
    </div>
  </section>;
}


function SavingsCalculator() {
  const [sales, setSales] = useState(2500000);
  const commissionRate = 0.27;
  const commissionLost = Math.round(sales * commissionRate);
  const fixedPlan = 25000;
  const netSavings = Math.max(0, commissionLost - fixedPlan);
  const money = (val) => `$ ${val.toLocaleString('es-AR')}`;

  return (
    <section id="calculadora-ahorro" className="savings-section">
      <div className="ps-shell">
        <div className="savings-heading" data-reveal>
          <span className="eyebrow dark">Ahorrá en cada pedido</span>
          <h2>Dejá de regalar hasta un 30% de tus ventas en comisiones.</h2>
          <p>Las aplicaciones tradicionales te cobran entre 25% y 35% de comisión por cada plato que vendés. Con PedidoSimple pagás un abono mensual fijo y el 100% de la ganancia queda en tu negocio.</p>
        </div>
        <div className="savings-card" data-reveal>
          <div className="savings-slider-block">
            <div className="savings-slider-header">
              <label htmlFor="sales-range">¿Cuánto facturás por mes en pedidos / delivery?</label>
              <strong>{money(sales)}</strong>
            </div>
            <input
              id="sales-range"
              type="range"
              min="500000"
              max="6000000"
              step="100000"
              value={sales}
              onChange={(e) => setSales(Number(e.target.value))}
              aria-label="Ventas mensuales estimadas"
            />
            <div className="savings-slider-ticks">
              <span>$ 500k</span>
              <span>$ 3M</span>
              <span>$ 6M+</span>
            </div>
          </div>
          <div className="savings-comparison-grid">
            <div className="savings-comp-box savings-comp-traditional">
              <span className="savings-comp-tag">En apps tradicionales</span>
              <div className="savings-comp-amount">{money(commissionLost)}</div>
              <p>Se van todos los meses en comisiones del 27%.</p>
            </div>
            <div className="savings-comp-divider">vs</div>
            <div className="savings-comp-box savings-comp-simple">
              <span className="savings-comp-tag positive">Con PedidoSimple</span>
              <div className="savings-comp-amount">{money(fixedPlan)}</div>
              <p>Abono mensual fijo sin importar cuántos pedidos vendas.</p>
            </div>
          </div>
          <div className="savings-result-banner">
            <div className="savings-result-text">
              <span>Ahorro estimado en tu bolsillo:</span>
              <strong>{money(netSavings)} / mes</strong>
            </div>
            <a className="button-primary" href="/crear-comercio">
              Empezar a ahorrar hoy mismo <Arrow />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function ComparisonTable() {
  const comparisons = [
    {
      pain: "Audios interminables de WhatsApp para tomar un pedido",
      solution: "Menú interactivo donde el cliente arma su pedido en 3 toques con variantes exactas",
    },
    {
      pain: "Clientes pidiendo platos o sabores que ya se quedaron sin stock",
      solution: "Pausá o activá cualquier producto al instante desde tu celular en 5 segundos",
    },
    {
      pain: "Comisiones abusivas del 25% al 35% que se comen tu rentabilidad",
      solution: "0% de comisión. Cobrás directo por tu cuenta bancaria o en efectivo",
    },
    {
      pain: "Cartas de papel rotas, manchadas o con precios tachados a mano",
      solution: "Código QR elegante siempre actualizado y listo para imprimir",
    },
    {
      pain: "Mozo corriendo a la cocina con papelitos ilegibles",
      solution: "Comandas claras directo al panel de cocina o gestión rápida de mesas",
    },
  ];

  return (
    <section id="comparativa" className="comparison-section">
      <div className="ps-shell">
        <div className="comparison-heading" data-reveal>
          <span className="eyebrow dark">La diferencia es total</span>
          <h2>El caos de todos los días vs. la tranquilidad con PedidoSimple.</h2>
          <p>Un local gastronómico funciona al ritmo de los despachos. Mirá cómo cambia la rutina de tu negocio:</p>
        </div>
        <div className="comparison-grid" data-reveal>
          <div className="comparison-column comparison-column-bad">
            <div className="comparison-col-header">
              <span className="comparison-badge bad">✕ El método tradicional</span>
              <h3>Complicado y con fugas de dinero</h3>
            </div>
            <ul>
              {comparisons.map((c, i) => (
                <li key={i}>
                  <span className="comparison-icon bad">✕</span>
                  <p>{c.pain}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="comparison-column comparison-column-good">
            <div className="comparison-col-header">
              <div className="comparison-badges-wrap">
                <span className="comparison-badge good">✓ Con PedidoSimple</span>
                <span className="comparison-star-badge">⭐ Recomendado</span>
              </div>
              <h3>Simple, ordenado y 100% rentable</h3>
            </div>
            <ul>
              {comparisons.map((c, i) => (
                <li key={i}>
                  <span className="comparison-icon good">✓</span>
                  <p>{c.solution}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function SocialProofSection() {
  const testimonials = [
    {
      name: "Martín V.",
      role: "Dueño de Pizzería Napolitana",
      city: "Buenos Aires",
      text: "Los viernes y sábados a la noche era imposible atender los audios de WhatsApp. Con PedidoSimple el cliente manda el pedido ordenado con tamaño, agregados y dirección. Se acabaron los errores.",
      tag: "Pizzería",
    },
    {
      name: "Esteban R.",
      role: "Fundador de Fuego Burgers",
      city: "Rosario",
      text: "Nos cansamos de regalar el 28% de cada ticket a las apps de delivery. Pusimos el QR en el packaging y ahora el 80% de nuestros clientes recurrentes nos pide directo sin pagar comisiones.",
      tag: "Hamburguesería",
    },
    {
      name: "Sofía M.",
      role: "Gerente en Café & Bistró",
      city: "Córdoba",
      text: "El plano visual de mesas nos cambió la dinámica del salón. Los mozos toman los pedidos desde su teléfono y cocina los ve al instante. El sistema se amortiza solo en una semana.",
      tag: "Café & Restó",
    },
  ];

  return (
    <section id="testimonios" className="social-proof-section">
      <div className="ps-shell">
        <div className="social-proof-heading" data-reveal>
          <span className="eyebrow dark">Locales reales</span>
          <h2>Gastronómicos que ya recuperaron el control de su negocio.</h2>
          <p>Unite a cientos de dueños de restaurantes, hamburgueserías y pizzerías que atienden más rápido todos los días.</p>
        </div>
        <div className="social-proof-stats" data-reveal>
          <div className="stat-card">
            <strong>+200</strong>
            <span>Locales gastronómicos</span>
          </div>
          <div className="stat-card">
            <strong>0%</strong>
            <span>Comisiones por pedido</span>
          </div>
          <div className="stat-card">
            <strong>10 min</strong>
            <span>Puesta en marcha</span>
          </div>
          <div className="stat-card">
            <strong>100%</strong>
            <span>Tu marca y clientes</span>
          </div>
        </div>
        <div className="social-proof-grid" data-reveal>
          {testimonials.map((t, idx) => (
            <article className="testimonial-card" key={idx}>
              <div className="testimonial-header">
                <span className="testimonial-tag">{t.tag}</span>
                <span className="testimonial-stars">★★★★★</span>
              </div>
              <p className="testimonial-quote">“{t.text}”</p>
              <div className="testimonial-author">
                <div className="testimonial-avatar">{t.name.slice(0, 2)}</div>
                <div>
                  <strong>{t.name}</strong>
                  <small>{t.role} · {t.city}</small>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function StickyMobileCta() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      setVisible(scrollY > 250);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <aside className={`sticky-mobile-cta${visible ? " is-visible" : ""}`} aria-label="Acceso rápido para probar gratis">
      <div className="sticky-mobile-inner">
        <a className="sticky-mobile-button" href="/crear-comercio">
          Probar 1 mes gratis <Arrow />
        </a>
        <a className="sticky-mobile-wa" href={SUPPORT_URL} target="_blank" rel="noreferrer" aria-label="Consultar por WhatsApp">
          💬
        </a>
      </div>
    </aside>
  );
}

function Intro() {
  return <section id="como-funciona" className="intro-section"><div className="ps-shell">
    <div className="intro-heading" data-reveal><span className="eyebrow dark">Simple para tu cliente. Potente para tu equipo.</span><h2>Todo lo que pasa después de abrir el menú.</h2></div>
    <div className="benefit-grid">{BENEFITS.map((benefit) => <article key={benefit.number} data-reveal><span>{benefit.number}</span><h3>{benefit.title}</h3><p>{benefit.text}</p></article>)}</div>
  </div></section>;
}

function HowItWorks() {
  return <section id="como-funciona" className="process-section"><div className="ps-shell">
    <div className="process-heading" data-reveal><span className="eyebrow dark">Cómo funciona PedidoSimple</span><h2>Del menú online al pedido preparado, sin mensajes cruzados.</h2><p>Configurás el comercio una vez y tu equipo trabaja todos los días desde un flujo simple.</p></div>
    <ol className="process-grid">
      <li data-reveal><span>1</span><div><h3>Creá y personalizá tu menú</h3><p>La guía inicial te acompaña para cargar tu primer producto, elegir cómo recibir pedidos y preparar tu comercio.</p></div></li>
      <li data-reveal><span>2</span><div><h3>Descargá y colocá tu QR</h3><p>PedidoSimple te da un código QR listo para imprimir y usar en mesas, mostrador, vidriera o packaging. También podés compartir el enlace por WhatsApp, Instagram o Google.</p></div></li>
      <li data-reveal><span>3</span><div><h3>Gestioná cada pedido</h3><p>Elegí recibir el resumen por WhatsApp o usar el panel para preparar, despachar y seguir cada pedido.</p></div></li>
    </ol>
  </div></section>;
}

function VisualJourney() {
  return <section className="visual-journey" aria-label="Del menú al pedido"><div className="ps-shell journey-grid">{[['menu', '01', 'Compartí tu menú', 'Un link y un QR para tu local.'], ['orders', '02', 'Recibí cada pedido', 'Por WhatsApp o en la aplicación.'], ['delivery', '03', 'Prepará y entregá', 'Retiro, delivery o atención en mesas.']].map(([icon, step, title, description]) => <article key={step} data-reveal><FeatureIcon name={icon} /><div><span className="journey-step">{step}</span><h2>{title}</h2><p>{description}</p></div></article>)}</div></section>;
}

function MenuDigital() {
  return <section id="menu-digital" className="menu-section"><div className="ps-shell menu-grid">
    <div className="menu-image" data-reveal><img src="/landing-kitchen-premium.jpg" alt="Cocina recibiendo pedidos de un menú online" loading="lazy" /><div className="menu-image-label"><span>Pedidos claros</span><strong>Sin mensajes cruzados</strong></div></div>
    <div className="menu-copy" data-reveal><span className="eyebrow">Menú digital, online o virtual</span><h2>Creá tu menú digital y recibí pedidos desde un solo lugar.</h2><p>Compartí tu carta por QR, WhatsApp o redes. Tus clientes ven los productos, eligen y envían el pedido; tu equipo lo recibe ordenado en el panel.</p><ul><li><b>Compartí</b> tu menú por QR, redes o WhatsApp.</li><li><b>Actualizá</b> productos, precios, horarios y promociones.</li><li><b>Asigná</b> cada pedido de delivery a un repartidor y seguí su entrega.</li></ul><p className="seo-guides">Conocé las guías: <a href="/menu-digital/">menú digital</a>, <a href="/menu-online/">menú online</a> y <a href="/menu-virtual/">menú virtual</a>.</p></div>
  </div></section>;
}

function FeatureCatalog() {
  return <section id="funciones" className="features-section"><div className="ps-shell">
    <div className="features-heading" data-reveal><div><span className="eyebrow dark">Todo en PedidoSimple</span><h2>Un sistema para atender, vender y organizar tu comercio.</h2></div><p>Empezá con el menú online y sumá la operación que necesites. Todo queda conectado en el mismo panel y funciona también desde el celular.</p></div>
    <div className="features-grid">{FEATURE_GROUPS.map((feature) => <article key={feature.title} data-reveal><FeatureIcon name={feature.icon} /><div><h3>{feature.title}</h3><p>{feature.text}</p><ul>{feature.items.map((item) => <li key={item}>{item}</li>)}</ul></div></article>)}</div>
  </div></section>;
}

function OrderChannels() {
  return <section id="formas-de-recibir-pedidos" className="channels-section"><div className="ps-shell channels-layout">
    <div className="channels-heading" data-reveal>
      <img src="/pedidosimple-logo-oficial.svg" alt="PedidoSimple.online, gestioná tu restaurante" className="official-brand-logo" loading="lazy" />
      <div><span className="eyebrow dark">Vos elegís cómo trabajar</span><h2>Recibí los pedidos por la aplicación o directamente en WhatsApp.</h2><p>El cliente siempre arma el pedido desde tu menú online. Después decidís dónde querés recibirlo y podés cambiar la modalidad cuando lo necesites.</p></div>
    </div>
    <div className="channels-grid">
      <article className="channel-card channel-card-app" data-reveal>
        <div className="channel-card-top"><span className="channel-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg></span><span className="channel-badge">Más control</span></div>
        <h3>Gestionar desde PedidoSimple</h3><p>El pedido entra al panel y tu equipo lo acompaña desde que llega hasta que se entrega.</p>
        <ul><li>Estados de preparación en tiempo real</li><li>Historial, reportes y datos de ventas</li><li>Asignación de delivery y seguimiento para el cliente</li><li>Trabajo coordinado entre cocina, mostrador y repartidores</li></ul>
      </article>
      <article className="channel-card channel-card-whatsapp" data-reveal>
        <div className="channel-card-top"><span className="channel-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.4-4A8 8 0 1 1 20 11.5Z"/><path d="M9 8.5c.6 2.8 2.2 4.4 5 5"/></svg></span><span className="channel-badge">Más directo</span></div>
        <h3>Recibir por WhatsApp</h3><p>Al finalizar, el cliente abre un mensaje claro y listo para enviar al número de tu comercio.</p>
        <ul><li>Productos separados, cantidades y variantes</li><li>Datos del cliente, entrega, pago y total</li><li>Sin copiar el pedido ni escribirlo de nuevo</li><li>Ideal si tu equipo ya trabaja principalmente por WhatsApp</li></ul>
      </article>
    </div>
    <p className="channels-note" data-reveal><b>No quedás atado a una modalidad.</b> Podés cambiar entre aplicación y WhatsApp desde la configuración del comercio.</p>
  </div></section>;
}

function TablesShowcase() {
  const screens = [
    { src: "/landing-mesas-plano.png", title: "Plano visual del salón", text: "Ubicá mesas, barras, entradas y sectores como están realmente en tu comercio.", alt: "Plano visual del salón con mesas, barra, escenario y sectores en PedidoSimple" },
    { src: "/landing-mesas-compacta.png", title: "Operación rápida", text: "Encontrá mesas libres, ocupadas o reservadas y actuá sin recorrer todo el plano.", alt: "Vista compacta de mesas libres y ocupadas en PedidoSimple" },
    { src: "/landing-mesas-reservas.png", title: "Reservas ordenadas", text: "Guardá quién reserva, cuándo llega, cuántas personas son y cualquier indicación especial.", alt: "Formulario para registrar una reserva de mesa en PedidoSimple" },
  ];
  return <section className="tables-showcase"><div className="ps-shell">
    <div className="showcase-heading" data-reveal><div><span className="eyebrow dark">Tu salón, en una sola pantalla</span><h2>Mesas claras para que el equipo trabaje más rápido.</h2></div><p>Pasá del plano general a una vista compacta, tomá reservas y abrí cuentas desde la computadora, tablet o celular.</p></div>
    <div className="showcase-grid">{screens.map((screen, index) => <article className={index === 0 ? "showcase-card showcase-card-main" : "showcase-card"} key={screen.src} data-reveal>
      <div className="showcase-image"><img src={screen.src} alt={screen.alt} loading="lazy" decoding="async" /></div>
      <div className="showcase-copy"><span>0{index + 1}</span><div><h3>{screen.title}</h3><p>{screen.text}</p></div></div>
    </article>)}</div>
  </div></section>;
}

function UseCases() {
  return <section className="use-cases-section"><div className="ps-shell use-cases-layout">
    <div className="use-cases-copy" data-reveal><span className="eyebrow">Para comercios gastronómicos</span><h2>Un sistema flexible para la forma en que trabaja tu local.</h2><p>No necesitás adaptar tu negocio a una plantilla rígida. Elegí las funciones que usás y configurá el menú, los envíos y el salón según tu operación.</p><a className="button-primary" href="/crear-comercio">Probar PedidoSimple gratis <Arrow /></a></div>
    <div className="use-cases-grid">{USE_CASES.map(([title, text]) => <article key={title} data-reveal><h3>{title}</h3><p>{text}</p></article>)}</div>
  </div></section>;
}

const DEFAULT_PLAN_PRICES = { pedidos: 25000, pedidos_mesas: 50000 };

function formatPlanPrice(value) {
  if (value == null) return 'Consultar';
  const amount = Number(value);
  return `$${(Number.isFinite(amount) ? amount : 0).toLocaleString("es-AR")}`;
}

function Plan({ subscriptionPlans }) {
  const pedidosPrice = subscriptionPlans?.pedidos?.amount ?? null;
  const mesasPrice = subscriptionPlans?.pedidos_mesas?.amount ?? null;
  return <section id="plan" className="plan-section"><div className="ps-shell plan-layout">
    <div className="plan-copy" data-reveal><span className="eyebrow">Planes simples</span><h2>Elegí cómo trabaja tu local.</h2><p>Ambos planes incluyen 1 mes gratis, sin contratos largos y sin comisión por pedido. El abono mensual se paga por transferencia.</p></div>
    <div className="plan-cards">
      <article className="plan-card" data-reveal><div className="plan-card-top"><span>Menú online</span><i>1 mes gratis</i></div><div className="plan-price"><strong>{formatPlanPrice(pedidosPrice)}</strong><span>por mes</span></div><ul><li>Menú digital con tu marca</li><li>Panel de pedidos y cocina</li><li>Seguimiento para clientes</li><li>Delivery y retiro incluidos</li></ul><a className="plan-main-action" href="/crear-comercio?plan=pedidos">Elegir Menú online <Arrow /></a><div className="plan-payment-links"><a href="/crear-comercio?plan=pedidos">Crear comercio</a><a href={TRANSFER_URL} target="_blank" rel="noreferrer">Pagar por transferencia</a></div></article>
      <article className="plan-card plan-card-featured" data-reveal><div className="plan-card-top"><span>Menú online + mesas</span><i>Salón completo</i></div><div className="plan-price"><strong>{formatPlanPrice(mesasPrice)}</strong><span>por mes</span></div><ul><li>Todo lo incluido en Menú online</li><li>Plano y gestión de mesas</li><li>Cuentas, comandas y tickets</li><li>Acceso independiente para mozos</li></ul><a className="plan-main-action" href="/crear-comercio?plan=pedidos_mesas">Elegir Menú + mesas <Arrow /></a><div className="plan-payment-links"><a href="/crear-comercio?plan=pedidos_mesas">Crear comercio con Mesas</a><a href={TRANSFER_URL} target="_blank" rel="noreferrer">Pagar por transferencia</a></div></article>
    </div>
  </div></section>;
}

function Faq() {
  return <section className="faq-section"><div className="ps-shell faq-grid"><div data-reveal><span className="eyebrow dark">Preguntas frecuentes</span><h2>Sin vueltas.</h2></div><div className="faq-list" data-reveal>{FAQS.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></div></section>;
}

function Closing() {
  return <section className="closing-section"><div className="ps-shell closing-card" data-reveal><div><span className="eyebrow">PedidoSimple</span><h2>Hacé que pedir sea tan fácil como elegir.</h2></div><a className="button-light" href="/crear-comercio">Crear mi comercio <Arrow /></a></div></section>;
}

function Footer() {
  return <footer className="ps-footer"><div className="ps-shell footer-inner"><Logo /><div className="footer-links"><a href="/menu-digital/">Menú digital</a><a href="/menu-online/">Menú online</a><a href="/menu-virtual/">Menú virtual</a><a href="/recursos/">Recursos</a><a href="/login">Ingresar</a><a href={SUPPORT_URL} target="_blank" rel="noreferrer">Soporte</a></div><small>© {new Date().getFullYear()} PedidoSimple</small></div></footer>;
}

export default function Landing({ subscriptionPlans, catalog = false }) {
  useReveal();
  useEffect(() => {
    document.title = catalog ? "Funciones para tu comercio | PedidoSimple" : "Menú digital con QR y pedidos por WhatsApp | PedidoSimple";
    document.body.classList.add("landing-route-active");
    return () => document.body.classList.remove("landing-route-active");
  }, [catalog]);
  useEffect(() => {
    const script = document.getElementById("pedidosimple-structured-data");
    if (!script || !subscriptionPlans || catalog) return;
    try {
      const structuredData = JSON.parse(script.textContent || "{}");
      const application = structuredData?.["@graph"]?.find((entry) => ["WebApplication", "SoftwareApplication"].includes(entry?.["@type"]));
      if (!application) return;
      application.offers = Object.entries(subscriptionPlans || {}).map(([planId, plan]) => ({
        "@type": "Offer",
        name: plan.name,
        price: String(Number(plan.amount || 0)),
        priceCurrency: plan.currency || "ARS",
        url: `https://pedidosimple.online/crear-comercio?plan=${encodeURIComponent(planId)}`,
      }));
      script.textContent = JSON.stringify(structuredData);
    } catch {
      // El contenido visible de la landing sigue funcionando aunque el JSON-LD no pueda actualizarse.
    }
  }, [subscriptionPlans]);
  return <div className="landing">
    <style>{`
      :root{--ps-navy:#10274a;--ps-blue:#2459d7;--ps-ink:#152033;--ps-muted:#647187;--ps-line:#dce3ec;--ps-cream:#f7f6f1;--ps-orange:#e85c37;--ps-mint:#dff5eb;--ps-display:"Nunito","Segoe UI",sans-serif}html{scroll-behavior:smooth}body{margin:0;background:var(--ps-cream)}body.landing-route-active{padding:0}.landing-route-active #root{padding:0}.landing{overflow:hidden;color:var(--ps-ink);background:var(--ps-cream);font-family:var(--ps-display)}.landing *,.landing *::before,.landing *::after{box-sizing:border-box}.ps-shell{width:min(1160px,calc(100% - 40px));margin:0 auto}[data-reveal]{opacity:1;transform:none}
      .ps-header{position:relative;z-index:20;background:rgba(255,255,255,.92);border-bottom:1px solid rgba(16,39,74,.08)}.header-inner{min-height:78px;display:flex;align-items:center;justify-content:space-between;gap:24px}.ps-logo{display:inline-flex;align-items:center;gap:8px}.ps-logo img:first-child{width:34px;height:34px;object-fit:contain}.ps-logo img:last-child{width:133px;height:auto;object-fit:contain}.desktop-nav{display:flex;align-items:center;gap:26px;margin-left:auto}.desktop-nav a,.login-link,.footer-links a{color:#4e5a6d;text-decoration:none;font-size:.93rem;font-weight:800}.desktop-nav a:hover,.login-link:hover,.footer-links a:hover{color:var(--ps-blue)}.header-actions{display:flex;align-items:center;gap:18px}.header-cta,.button-primary,.plan-main-action,.button-light{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:0 17px;border-radius:12px;background:var(--ps-blue);color:#fff;text-decoration:none;font-size:.92rem;font-weight:900;box-shadow:0 10px 22px rgba(36,89,215,.18);transition:transform .18s ease,box-shadow .18s ease}.header-cta:hover,.button-primary:hover,.plan-main-action:hover,.button-light:hover{transform:translateY(-2px);box-shadow:0 14px 28px rgba(36,89,215,.28)}.menu-toggle,.mobile-nav{display:none}
      .hero-section{position:relative;padding:96px 0 84px;background:#fff;isolation:isolate}.hero-orb{position:absolute;z-index:-1;border-radius:50%;filter:blur(2px);pointer-events:none}.hero-orb-one{width:560px;height:560px;right:-140px;top:-280px;background:radial-gradient(circle,rgba(115,165,255,.28),transparent 68%)}.hero-orb-two{width:420px;height:420px;left:-190px;bottom:-280px;background:radial-gradient(circle,rgba(255,185,114,.24),transparent 68%)}.hero-grid{display:grid;grid-template-columns:minmax(0,.98fr) minmax(410px,.82fr);align-items:center;gap:70px}.eyebrow{display:inline-flex;padding:8px 11px;border-radius:999px;color:#244f9d;background:#e9efff;font-size:.72rem;font-weight:900;letter-spacing:.07em;text-transform:uppercase}.eyebrow.dark{color:#5a624e;background:#ecece3}.hero-copy h1,.intro-heading h2,.menu-copy h2,.plan-copy h2,.faq-grid h2,.closing-card h2{margin:18px 0 0;color:var(--ps-navy);font-size:clamp(3rem,5.5vw,5.35rem);line-height:.98;letter-spacing:-.065em;font-weight:900}.hero-copy h1{max-width:680px}.hero-copy h1 em{color:var(--ps-orange);font-style:normal}.hero-copy p{max-width:600px;margin:24px 0 0;color:var(--ps-muted);font-size:1.13rem;line-height:1.62}.hero-buttons{display:flex;align-items:center;gap:22px;margin-top:30px}.button-primary{min-height:53px;padding:0 21px;font-size:1rem}.button-text{color:var(--ps-blue);font-size:.96rem;font-weight:900;text-decoration:none}.button-text span{margin-left:4px}.hero-proof{display:flex;flex-wrap:wrap;gap:18px;margin-top:30px;color:#647187;font-size:.88rem}.hero-proof span+span{padding-left:18px;border-left:1px solid var(--ps-line)}.hero-proof b{color:var(--ps-navy)}
      .hero-preview{position:relative;max-width:440px;justify-self:end;width:100%}.preview-window{padding:10px;border:1px solid #d9e1ec;border-radius:27px;background:#f4f7fb;box-shadow:0 30px 70px rgba(26,53,99,.18);transform:rotate(2deg)}.preview-bar{display:flex;align-items:center;gap:5px;height:28px;padding:0 6px;color:#5f6d82;font-size:.65rem}.preview-bar span{width:7px;height:7px;border-radius:50%;background:#8794a9}.preview-bar i{margin-left:7px;font-style:normal}.preview-content{overflow:hidden;border-radius:18px;background:#fff}.preview-store{display:flex;align-items:center;gap:10px;padding:16px}.preview-logo{width:38px;height:38px;display:grid;place-items:center;border-radius:12px;color:#fff;background:#c94f2f;font-size:.78rem;font-weight:900}.preview-store strong,.preview-store small{display:block}.preview-store strong{color:var(--ps-navy);font-size:.9rem}.preview-store small{margin-top:3px;color:#137455;font-size:.72rem;font-weight:800}.preview-content>img{width:calc(100% - 28px);height:188px;margin:0 14px;display:block;border-radius:15px;object-fit:cover}.preview-title{padding:16px 16px 10px}.preview-title span{color:#b9472b;font-size:.67rem;font-weight:900;letter-spacing:.07em;text-transform:uppercase}.preview-title strong{display:block;margin-top:6px;color:var(--ps-navy);font-size:1.15rem}.preview-title p{margin:5px 0 0;color:#59677b;font-size:.78rem}.preview-bottom{display:flex;align-items:center;justify-content:space-between;padding:6px 16px 17px;color:var(--ps-navy)}.preview-bottom button{width:36px;height:36px;border:0;border-radius:12px;color:#fff;background:var(--ps-blue);font-size:1.35rem;font-weight:800}.order-toast{position:absolute;left:-52px;bottom:35px;display:flex;align-items:center;gap:10px;padding:13px 17px;border:1px solid #d4e4de;border-radius:14px;background:#fff;box-shadow:0 18px 36px rgba(29,63,53,.14);transform:rotate(-3deg)}.order-toast>span{width:28px;height:28px;display:grid;place-items:center;border-radius:50%;color:#117455;background:var(--ps-mint);font-weight:900}.order-toast small,.order-toast strong{display:block}.order-toast small{color:#59677b;font-size:.7rem}.order-toast strong{margin-top:3px;color:var(--ps-navy);font-size:.78rem}
      .intro-section,.menu-section,.plan-section,.faq-section{padding:104px 0}.intro-section{background:var(--ps-cream)}.intro-heading{max-width:760px}.intro-heading h2,.menu-copy h2,.plan-copy h2,.faq-grid h2{font-size:clamp(2.3rem,4.2vw,4.2rem)}.benefit-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:48px}.benefit-grid article{min-height:230px;padding:25px;border:1px solid #e2e3dc;border-radius:18px;background:#fff}.benefit-grid article>span{display:block;color:#5d697b;font-size:.78rem;font-weight:900;letter-spacing:.08em}.benefit-grid h3{margin:34px 0 0;color:var(--ps-navy);font-size:1.35rem;letter-spacing:-.03em}.benefit-grid p{margin:10px 0 0;color:var(--ps-muted);line-height:1.55}
      .menu-section{color:#fff;background:var(--ps-navy)}.menu-grid{display:grid;grid-template-columns:minmax(320px,.9fr) minmax(0,1fr);align-items:center;gap:72px}.menu-image{position:relative;min-height:475px;overflow:hidden;border-radius:24px}.menu-image img{width:100%;height:100%;position:absolute;inset:0;object-fit:cover}.menu-image::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 30%,rgba(9,23,44,.78))}.menu-image-label{position:absolute;z-index:1;inset:auto 24px 24px}.menu-image-label span,.menu-image-label strong{display:block}.menu-image-label span{color:#cfd9e8;font-size:.78rem;font-weight:800}.menu-image-label strong{margin-top:5px;font-size:1.25rem}.menu-copy h2{color:#fff}.menu-copy p{max-width:570px;margin:20px 0 0;color:#c7d2e2;line-height:1.7;font-size:1.05rem}.menu-copy ul{display:grid;gap:0;padding:0;margin:28px 0 0;list-style:none;border-top:1px solid rgba(255,255,255,.17)}.menu-copy li{padding:15px 0;border-bottom:1px solid rgba(255,255,255,.17);color:#c7d2e2}.menu-copy b{color:#fff}.seo-guides{font-size:.92rem}.seo-guides a{color:#fff;font-weight:900}
      .channels-section{padding:104px 0;background:#fff}.channels-layout{display:grid;gap:38px}.channels-heading{display:grid;grid-template-columns:180px minmax(0,760px);align-items:center;gap:38px}.official-brand-logo{width:180px;height:180px;display:block;object-fit:contain}.channels-heading h2{margin:18px 0 0;color:var(--ps-navy);font-size:clamp(2.3rem,4.2vw,4.2rem);line-height:1.02;letter-spacing:-.055em}.channels-heading p{max-width:720px;margin:20px 0 0;color:var(--ps-muted);font-size:1.02rem;line-height:1.65}.channels-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.channel-card{position:relative;overflow:hidden;padding:28px;border:1px solid #dbe4ef;border-radius:22px;background:#f7f9fc}.channel-card-app{border-color:#bfd0f3;background:linear-gradient(145deg,#f2f6ff,#fff)}.channel-card-whatsapp{border-color:#bfe4d1;background:linear-gradient(145deg,#f0fbf5,#fff)}.channel-card-top{display:flex;align-items:center;justify-content:space-between;gap:16px}.channel-icon{width:48px;height:48px;display:grid;place-items:center;border-radius:14px;color:var(--ps-blue);background:#e3ecff}.channel-card-whatsapp .channel-icon{color:#117c52;background:#dcf5e8}.channel-icon svg{width:25px;height:25px;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.channel-badge{padding:6px 9px;border-radius:999px;color:#315799;background:#e6eeff;font-size:.7rem;font-weight:900}.channel-card-whatsapp .channel-badge{color:#176543;background:#dff4e8}.channel-card h3{margin:24px 0 0;color:var(--ps-navy);font-size:1.45rem;letter-spacing:-.03em}.channel-card p{margin:10px 0 0;color:var(--ps-muted);line-height:1.6}.channel-card ul{display:grid;gap:11px;padding:20px 0 0;margin:20px 0 0;border-top:1px solid #dce4ef;list-style:none}.channel-card li{position:relative;padding-left:25px;color:#41526b;font-size:.91rem;line-height:1.45}.channel-card li::before{content:"✓";position:absolute;left:0;top:0;color:#168256;font-weight:900}.channel-card-app li::before{color:var(--ps-blue)}.channels-note{margin:0;padding:16px 20px;border-radius:14px;color:#4f5f74;background:var(--ps-cream);text-align:center}.channels-note b{color:var(--ps-navy)}
      .plan-section{background:#fff}.plan-layout{display:grid;grid-template-columns:minmax(260px,.62fr) minmax(0,1.38fr);align-items:center;gap:54px}.plan-copy p{max-width:430px;margin:20px 0 0;color:var(--ps-muted);font-size:1.05rem;line-height:1.65}.plan-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.plan-card{padding:25px;border:1px solid #1d447f;border-radius:22px;color:#fff;background:var(--ps-navy);box-shadow:0 22px 48px rgba(16,39,74,.17)}.plan-card-featured{border-color:#346ee5;background:linear-gradient(155deg,#173c75,#10274a)}.plan-card-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.plan-card-top>span{font-size:1rem;font-weight:900}.plan-card-top i{padding:6px 9px;border-radius:999px;color:#163a30;background:#9fe1bf;font-size:.68rem;font-style:normal;font-weight:900;white-space:nowrap}.plan-price{display:flex;align-items:flex-end;gap:8px;margin-top:25px}.plan-price strong{font-size:clamp(2.65rem,4vw,3.45rem);line-height:.9;letter-spacing:-.07em}.plan-price span{padding-bottom:4px;color:#b9c9df;font-size:.82rem;font-weight:800}.plan-card ul{display:grid;gap:0;padding:0;margin:26px 0 0;list-style:none;border-top:1px solid rgba(255,255,255,.18)}.plan-card li{padding:12px 0;border-bottom:1px solid rgba(255,255,255,.18);color:#d9e3f0;font-size:.88rem}.plan-card li::before{content:"✓";margin-right:9px;color:#9fe1bf;font-weight:900}.plan-main-action{width:100%;min-height:50px;margin-top:22px;color:var(--ps-navy);background:#fff;box-shadow:none}.plan-main-action:hover{box-shadow:0 10px 24px rgba(0,0,0,.17)}.plan-payment-links{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:16px}.plan-payment-links a{color:#c6d5ea;font-size:.75rem;font-weight:800;text-decoration:none}.plan-payment-links a:hover{color:#fff;text-decoration:underline}
      .faq-section{background:var(--ps-cream);border-top:1px solid #e7e7e1}.faq-grid{display:grid;grid-template-columns:.78fr 1.22fr;gap:70px;align-items:start}.faq-list{border-top:1px solid #d9dedf}.faq-list details{border-bottom:1px solid #d9dedf;padding:18px 0}.faq-list summary{display:flex;align-items:center;justify-content:space-between;gap:20px;cursor:pointer;color:var(--ps-navy);font-weight:900;list-style:none}.faq-list summary::-webkit-details-marker{display:none}.faq-list summary::after{content:"+";color:var(--ps-blue);font-size:1.4rem;font-weight:500}.faq-list details[open] summary::after{content:"–"}.faq-list p{max-width:640px;margin:11px 32px 0 0;color:var(--ps-muted);line-height:1.6}
      .closing-section{padding:76px 0;background:#fff}.closing-card{display:flex;align-items:center;justify-content:space-between;gap:36px;padding:48px 52px;border-radius:26px;color:#fff;background:linear-gradient(115deg,#2459d7,#153b94)}.closing-card h2{max-width:720px;color:#fff;font-size:clamp(2.3rem,4.2vw,4.35rem)}.button-light{min-width:210px;min-height:52px;color:var(--ps-navy);background:#fff;box-shadow:none}.ps-footer{padding:35px 0;background:#fff;border-top:1px solid #e5e8ed}.footer-inner{display:flex;align-items:center;justify-content:space-between;gap:24px}.footer-links{display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:18px}.footer-inner small{color:#5d697b;font-size:.78rem}
      @media(max-width:900px){.desktop-nav,.header-actions{display:none}.ps-header{position:relative}.menu-toggle{display:flex;flex-direction:column;align-items:center;justify-content:center;width:44px;height:44px;padding:0;border:1px solid var(--ps-line);border-radius:10px;color:var(--ps-navy);background:#fff;gap:5px}.menu-toggle span{width:18px;height:2px;flex:0 0 2px;border-radius:4px;background:currentColor;transition:transform .18s ease}.menu-toggle.is-open{gap:0}.menu-toggle.is-open span:first-child{transform:translateY(1px) rotate(45deg)}.menu-toggle.is-open span:last-child{transform:translateY(-1px) rotate(-45deg)}.mobile-nav{position:absolute;top:calc(100% + 8px);left:50%;display:grid;gap:4px;padding:12px 14px 14px;border:1px solid var(--ps-line);border-radius:16px;background:#fff;box-shadow:0 20px 45px rgba(16,39,74,.18);transform:translateX(-50%)}.mobile-nav a{display:flex;align-items:center;min-height:44px;padding:10px 4px;color:var(--ps-navy);text-decoration:none;font-weight:800}.mobile-nav .mobile-cta{justify-content:center;margin-top:6px;padding:12px;border-radius:10px;color:#fff;background:var(--ps-blue);text-align:center}.hero-grid,.menu-grid,.plan-layout,.faq-grid{grid-template-columns:1fr}.hero-grid{gap:38px}.hero-preview{justify-self:start;max-width:500px;margin-top:0}.menu-image{min-height:390px;max-width:620px}.plan-cards{max-width:760px}.faq-grid{gap:34px}}
      @media(max-width:640px){.ps-shell{width:min(100% - 28px,1160px)}.header-inner{min-height:66px}.ps-logo img:first-child{width:29px;height:29px}.ps-logo img:last-child{width:115px}.hero-section{padding:48px 0 58px}.intro-section,.menu-section,.plan-section,.faq-section{padding:58px 0}.hero-grid{gap:32px}.hero-copy h1{font-size:clamp(2.65rem,13vw,4rem)}.hero-copy p{margin-top:20px;font-size:1rem}.hero-buttons{align-items:stretch;flex-direction:column;gap:13px;margin-top:25px}.button-primary{width:100%}.button-text{display:flex;align-items:center;justify-content:center;min-height:44px;text-align:center}.hero-proof{display:grid;gap:8px;margin-top:22px}.hero-proof span+span{padding-left:0;border-left:0}.preview-window{transform:none}.order-toast{left:10px;bottom:-18px;transform:none}.benefit-grid{grid-template-columns:1fr;margin-top:28px}.benefit-grid article{min-height:0;padding:22px}.benefit-grid h3{margin-top:23px}.menu-image{min-height:300px}.menu-grid,.plan-layout{gap:36px}.plan-cards{grid-template-columns:1fr}.plan-card{padding:22px}.plan-price strong{font-size:3.15rem}.closing-section{padding:50px 0}.closing-card{align-items:flex-start;flex-direction:column;padding:30px 25px}.button-light{width:100%}.footer-inner{align-items:flex-start;flex-direction:column}.footer-links{justify-content:flex-start}}
      .features-section{padding:104px 0;background:#f3f6fb}.features-heading{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(280px,.55fr);align-items:end;gap:56px}.features-heading h2{max-width:780px;margin:18px 0 0;color:var(--ps-navy);font-size:clamp(2.3rem,4.2vw,4.2rem);line-height:1.02;letter-spacing:-.055em}.features-heading>p{margin:0;color:var(--ps-muted);font-size:1.02rem;line-height:1.65}.features-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:46px}.features-grid article{display:grid;grid-template-columns:auto 1fr;gap:18px;padding:23px;border:1px solid #dce4ef;border-radius:18px;background:rgba(255,255,255,.86);box-shadow:0 8px 24px rgba(16,39,74,.045)}.feature-icon{width:48px;height:48px;display:grid;place-items:center;border-radius:14px;color:var(--ps-blue);background:#e7efff}.feature-icon svg{width:24px;height:24px}.features-grid h3{margin:1px 0 0;color:var(--ps-navy);font-size:1.08rem}.features-grid p{margin:8px 0 0;color:var(--ps-muted);font-size:.91rem;line-height:1.55}.features-grid ul{display:flex;flex-wrap:wrap;gap:6px;padding:0;margin:14px 0 0;list-style:none}.features-grid li{padding:5px 8px;border-radius:999px;color:#41526b;background:#eef2f7;font-size:.7rem;font-weight:800}
      .tables-showcase{padding:104px 0;background:#fff}.showcase-heading{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(280px,.55fr);align-items:end;gap:56px}.showcase-heading h2{max-width:780px;margin:18px 0 0;color:var(--ps-navy);font-size:clamp(2.3rem,4.2vw,4.2rem);line-height:1.02;letter-spacing:-.055em}.showcase-heading>p{margin:0;color:var(--ps-muted);font-size:1.02rem;line-height:1.65}.showcase-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:44px}.showcase-card{overflow:hidden;border:1px solid #dce4ef;border-radius:20px;background:#f7f9fc;box-shadow:0 14px 34px rgba(16,39,74,.07)}.showcase-card-main{grid-column:1/-1}.showcase-image{overflow:hidden;background:#eaf0f7;aspect-ratio:1.43/1}.showcase-card-main .showcase-image{aspect-ratio:2.2/1}.showcase-image img{width:100%;height:100%;display:block;object-fit:cover;object-position:top center;transition:transform .35s ease}.showcase-card:hover .showcase-image img{transform:scale(1.012)}.showcase-copy{display:grid;grid-template-columns:auto 1fr;gap:14px;padding:20px 22px}.showcase-copy>span{width:34px;height:34px;display:grid;place-items:center;border-radius:10px;color:var(--ps-blue);background:#e7efff;font-size:.72rem;font-weight:900}.showcase-copy h3{margin:0;color:var(--ps-navy);font-size:1.08rem}.showcase-copy p{margin:6px 0 0;color:var(--ps-muted);font-size:.9rem;line-height:1.5}
      .process-section{padding:104px 0;background:#fff}.process-heading{max-width:800px}.process-heading h2,.use-cases-copy h2{margin:18px 0 0;color:var(--ps-navy);font-size:clamp(2.3rem,4.2vw,4.2rem);line-height:1.02;letter-spacing:-.055em}.process-heading>p,.use-cases-copy>p{max-width:650px;margin:20px 0 0;color:var(--ps-muted);font-size:1.02rem;line-height:1.65}.process-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;padding:0;margin:44px 0 0;list-style:none}.process-grid li{display:grid;grid-template-columns:auto 1fr;gap:15px;padding:23px;border-top:3px solid var(--ps-blue);border-radius:5px 5px 17px 17px;background:#f4f7fb}.process-grid li>span{width:34px;height:34px;display:grid;place-items:center;border-radius:50%;color:#fff;background:var(--ps-blue);font-size:.78rem;font-weight:900}.process-grid h3,.use-cases-grid h3{margin:3px 0 0;color:var(--ps-navy);font-size:1.05rem}.process-grid p,.use-cases-grid p{margin:8px 0 0;color:var(--ps-muted);font-size:.9rem;line-height:1.55}.use-cases-section{padding:104px 0;color:#fff;background:var(--ps-navy)}.use-cases-layout{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:70px;align-items:center}.use-cases-copy h2{color:#fff}.use-cases-copy>p{color:#c7d2e2}.use-cases-copy .button-primary{margin-top:27px;background:#fff;color:var(--ps-navy);box-shadow:none}.use-cases-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.use-cases-grid article{min-height:155px;padding:22px;border:1px solid rgba(255,255,255,.16);border-radius:17px;background:rgba(255,255,255,.07)}.use-cases-grid h3{color:#fff}.use-cases-grid p{color:#c7d2e2}
      @media(max-width:900px){.features-heading,.showcase-heading{grid-template-columns:1fr;gap:22px}.use-cases-layout{grid-template-columns:1fr;gap:36px}.channels-heading{grid-template-columns:130px 1fr;gap:26px}.official-brand-logo{width:130px;height:130px}}
      @media(max-width:640px){.features-section,.tables-showcase,.process-section,.use-cases-section,.channels-section{padding:58px 0}.features-grid,.process-grid,.use-cases-grid,.channels-grid{grid-template-columns:1fr;margin-top:28px}.features-grid article{padding:18px;gap:14px}.feature-icon{width:42px;height:42px}.process-grid li{padding:19px}.use-cases-grid{margin-top:0}.use-cases-grid article{min-height:0}.channels-layout{gap:0}.channels-heading{grid-template-columns:1fr;gap:14px}.official-brand-logo{width:112px;height:112px;margin:-12px auto 0}.channels-heading>div{text-align:center}.channels-heading p{font-size:.96rem}.channel-card{padding:22px}.channels-note{margin-top:16px;text-align:left}.showcase-grid{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;margin:28px -14px 0;padding:0 14px 10px;scrollbar-width:none}.showcase-grid::-webkit-scrollbar{display:none}.showcase-card,.showcase-card-main{flex:0 0:min(88vw,440px);scroll-snap-align:center}.showcase-image,.showcase-card-main .showcase-image{aspect-ratio:1.43/1}.showcase-copy{padding:17px}.faq-list summary{min-height:48px}.plan-payment-links a,.footer-links a{display:flex;align-items:center;min-height:44px}.footer-links{gap:4px 18px}}
    `}</style>
    <Header />
    <main onClick={(event) => {
      const link = event.target.closest('a');
      if (link?.getAttribute('href')?.startsWith('/crear-comercio')) trackAcquisition('registration_cta', { placement: link.closest('section')?.id || 'landing' });
    }}>
      {catalog ? <><div className="ps-shell catalog-title"><a href="/">← Volver al inicio</a><h1>Herramientas para cada parte de tu comercio</h1></div><FeatureCatalog /><TablesShowcase /><UseCases /><Closing /></> : <><Hero /><VisualJourney /><ComparisonTable /><SavingsCalculator /><OrderChannels /><DemoMenu /><FeatureCatalog /><TablesShowcase /><HowItWorks /><SocialProofSection /><section className="ps-shell feature-link"><h2>Del primer menú a un salón completo.</h2><p>Fotos y variantes, cupones, pedidos manuales, delivery, reportes y tickets. Sumá mesas y reservas con el plan de salón.</p><a className="button-text" href="/funciones/">Explorar todas las funciones →</a></section><Plan subscriptionPlans={subscriptionPlans} /><Faq /><Closing /></>}
    </main>
    <StickyMobileCta />
    <Footer />
  </div>;
}
