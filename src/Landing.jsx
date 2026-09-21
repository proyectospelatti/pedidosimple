import { useEffect, useState, useId } from "react";
import { trackAcquisition } from './lib/acquisition';
import ColorfulIcon from './components/ColorfulIcon';
import './landing-conversion.css';

const SUPPORT_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20conocer%20PedidoSimple.";
const TRANSFER_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20pagar%20mi%20plan%20de%20PedidoSimple%20por%20transferencia.";

export const FAQS = [
  ["¿Qué es un menú digital con QR?", "Es una carta interactiva que tus clientes abren al escanear un código QR desde su celular o mediante un enlace web. En PedidoSimple, además de ver fotos y precios actualizados, el cliente arma su pedido con variantes, agregados y notas sin tener que llamar al mozo ni esperar."],
  ["¿Los pedidos pueden llegar directamente por WhatsApp?", "Sí. Tenés total libertad: podés configurar PedidoSimple para recibir un mensaje de WhatsApp 100% armado con productos, cantidades, variantes, dirección, medio de pago y total, o gestionarlo todo desde el panel de pedidos en tiempo real."],
  ["¿Cobran comisiones por las ventas?", "No. Cobramos 0% de comisión por pedido. Tu local abona un plan fijo mensual muy accesible y el 100% de la ganancia de cada plato o delivery queda en tu negocio."],
  ["¿Puedo administrar mesas, salón y mozos?", "Sí. Con el plan 'Menú online + mesas' podés dibujar el plano del salón, crear sectores (interior, terraza, barra), abrir cuentas por mesa, enviar comandas a la cocina y permitir que cada mozo cargue pedidos desde su propio celular."],
  ["¿Cómo funciona el mes de prueba gratis?", "Tenés 30 días corridos de prueba totalmente gratis para usar todas las funciones. No te pedimos tarjeta de crédito ni datos bancarios para comenzar. Si decidís continuar, pagás cómodamente por transferencia bancaria."],
  ["¿Sirve para cualquier tipo de comercio gastronómico?", "Sí. Se adapta a restaurantes, pizzerías, hamburgueserías, cervecerías, cafeterías, rotiserías, casas de empanadas, food trucks y dark kitchens."],
  ["¿Funciona en cualquier país de Latinoamérica?", "Sí. Podés configurar la moneda local ($ ARS, CLP, UYU, COP, USD, etc.), zona horaria, impuestos y número de WhatsApp de tu país."],
  ["¿Se necesita equipamiento o impresoras especiales?", "No. Funciona desde cualquier celular, tablet, notebook o PC conectada a internet. Si tenés impresora térmica, podés imprimir comandas en 1 clic."],
];

const DEFAULT_PLAN_PRICES = { pedidos: 25000, pedidos_mesas: 50000 };

function formatPlanPrice(value) {
  if (value == null) return 'Consultar';
  const amount = Number(value);
  return `$${(Number.isFinite(amount) ? amount : 0).toLocaleString("es-AR")}`;
}

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Logo() {
  return (
    <span className="ps-logo" aria-label="PedidoSimple">
      <img src="/pedidosimple-icon.png" alt="PedidoSimple Logo" width="36" height="36" />
      <img src="/pedidosimple-wordmark.png" alt="PedidoSimple" width="130" height="28" />
    </span>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="ps-header">
      <div className="ps-shell header-inner">
        <a href="/" onClick={close} className="header-brand-link">
          <Logo />
        </a>
        <nav className="desktop-nav" aria-label="Principal">
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#funciones">Funciones</a>
          <a href="#calculadora">Calculadora de ahorro</a>
          <a href="#comparativa">Comparativa</a>
          <a href="#plan">Planes</a>
          <a href="#faq">Preguntas</a>
        </nav>
        <div className="header-actions">
          <a className="login-link" href="/login">Ingresar</a>
          <a className="header-cta" href="/crear-comercio">
            <span>Probar 1 mes gratis</span>
            <Arrow />
          </a>
        </div>
        <button
          type="button"
          className={`menu-toggle${open ? " is-open" : ""}`}
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
        </button>
      </div>
      {open && (
        <nav id="mobile-navigation" className="mobile-nav ps-shell" aria-label="Navegación móvil">
          <a href="#como-funciona" onClick={close}>Cómo funciona</a>
          <a href="#funciones" onClick={close}>Funciones</a>
          <a href="#calculadora" onClick={close}>Calculadora de ahorro</a>
          <a href="#comparativa" onClick={close}>Comparativa</a>
          <a href="#plan" onClick={close}>Planes</a>
          <a href="#faq" onClick={close}>Preguntas</a>
          <a href="/login" onClick={close} className="mobile-login-link">Iniciar sesión</a>
          <a className="mobile-cta" href="/crear-comercio" onClick={close}>
            <span>Empezar 1 mes gratis</span>
            <Arrow />
          </a>
        </nav>
      )}
    </header>
  );
}

function Hero() {
  return (
    <section className="hero-section">
      <div className="hero-bg-glow glow-1" aria-hidden="true" />
      <div className="hero-bg-glow glow-2" aria-hidden="true" />

      <div className="ps-shell hero-grid">
        <div className="hero-copy">
          <div className="eyebrow-pill">
            <span className="eyebrow-badge-pulse" />
            <span>0% COMISIONES · SOFTWARE PARA GASTRONOMÍA</span>
          </div>

          <h1>
            Tu <em>menú digital con QR.</em><br />
            Tus pedidos, sin comisiones.
          </h1>

          <p className="hero-subheading">
            Tus clientes piden desde el celular en 3 toques. Vos recibís los pedidos ordenados en 
            WhatsApp o en tu pantalla de cocina, con delivery, mozos, mesas y salón conectados.
          </p>

          <div className="hero-buttons">
            <a className="button-primary-hero" href="/crear-comercio">
              <span>Crear mi comercio gratis</span>
              <Arrow />
            </a>
            <a className="button-secondary-hero" href="#calculadora">
              <ColorfulIcon name="calculator" size={20} />
              <span>Calcular mi ahorro</span>
            </a>
          </div>

          <div className="hero-trust-bar">
            <div className="trust-item">
              <ColorfulIcon name="star" size={26} />
              <div>
                <strong>4.9 / 5</strong>
                <small>+250 gastronómicos</small>
              </div>
            </div>
            <div className="trust-item">
              <ColorfulIcon name="shield" size={26} />
              <div>
                <strong>1 mes gratis</strong>
                <small>Sin tarjeta requerida</small>
              </div>
            </div>
            <div className="trust-item">
              <ColorfulIcon name="money" size={26} />
              <div>
                <strong>0% comisión</strong>
                <small>Tu ganancia es 100% tuya</small>
              </div>
            </div>
            <div className="trust-item">
              <ColorfulIcon name="rocket" size={26} />
              <div>
                <strong>5 minutos</strong>
                <small>Puesta en marcha lista</small>
              </div>
            </div>
          </div>
        </div>

        <div className="hero-preview-col">
          <div className="preview-container">
            {/* Phone Frame */}
            <div className="phone-device">
              <div className="phone-notch">
                <span className="notch-camera" />
                <span className="notch-speaker" />
              </div>

              <div className="phone-screen">
                {/* Menu Header inside Phone */}
                <div className="phone-restaurant-header">
                  <div className="phone-restaurant-logo">
                    <span>🔥</span>
                  </div>
                  <div className="phone-restaurant-info">
                    <strong>Fuego & Brasa Restó</strong>
                    <div className="phone-restaurant-meta">
                      <span className="status-dot-open" />
                      <span>Abierto ahora · 15-30 min</span>
                    </div>
                  </div>
                </div>

                {/* Categories Bar */}
                <div className="phone-category-strip">
                  <span className="category-pill active">🔥 Populares</span>
                  <span className="category-pill">🍕 Pizzas</span>
                  <span className="category-pill">🍔 Burgers</span>
                  <span className="category-pill">🥗 Ensaladas</span>
                </div>

                {/* Featured Product Card */}
                <div className="phone-product-card">
                  <div className="phone-product-media">
                    <img
                      src="/landing-pizza.jpg"
                      alt="Pizza artesanal en menú digital con QR"
                      width="380"
                      height="170"
                      loading="eager"
                    />
                    <span className="phone-product-tag">Más vendido</span>
                  </div>
                  <div className="phone-product-body">
                    <div className="phone-product-title-row">
                      <h4>Pizza Napolitana Fior Di Latte</h4>
                      <span className="phone-product-price">$ 12.800</span>
                    </div>
                    <p>Salsa de tomate San Marzano, mozzarella fior di latte y albahaca fresca de huerta.</p>
                    <div className="phone-product-actions">
                      <span className="phone-product-badge-time">⏱️ 15 min</span>
                      <button type="button" className="phone-add-button" aria-label="Agregar plato">
                        + Agregar
                      </button>
                    </div>
                  </div>
                </div>

                {/* Second Compact Product Card */}
                <div className="phone-product-compact">
                  <div className="phone-product-compact-info">
                    <strong>Hamburguesa Doble Smash</strong>
                    <span>Doble medallón 120g, cheddar fundido y salsa casera.</span>
                    <b>$ 11.500</b>
                  </div>
                  <button type="button" className="phone-add-compact-btn">+</button>
                </div>

                {/* Floating Bottom Cart in Phone */}
                <div className="phone-cart-bar">
                  <div className="phone-cart-info">
                    <span>🛒 2 productos</span>
                    <strong>$ 24.300</strong>
                  </div>
                  <span className="phone-cart-action">Ver pedido →</span>
                </div>
              </div>
            </div>

            {/* Floating Live Floating Cards */}
            <div className="floating-bubble wa-bubble">
              <div className="floating-bubble-icon">
                <ColorfulIcon name="whatsapp" size={28} />
              </div>
              <div className="floating-bubble-body">
                <small>Nuevo pedido por WhatsApp</small>
                <strong>#148 · Pizza Napolitana + Burger ($ 24.300)</strong>
                <span>Entrega en Av. San Martín 420 · Pago transferencia</span>
              </div>
            </div>

            <div className="floating-bubble kitchen-bubble">
              <div className="floating-bubble-icon">
                <ColorfulIcon name="chef" size={28} />
              </div>
              <div className="floating-bubble-body">
                <small>Comanda a Cocina</small>
                <strong>Mesa 4 · 2 platos en preparación</strong>
              </div>
            </div>

            <div className="floating-metric-badge">
              <ColorfulIcon name="growth" size={22} />
              <div>
                <strong>+35%</strong>
                <small>Ticket promedio</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SavingsCalculator() {
  const [monthlySales, setMonthlySales] = useState(6000000);
  const [commissionRate, setCommissionRate] = useState(28);

  const traditionalCommission = Math.round(monthlySales * (commissionRate / 100));
  const pedidoSimpleCost = DEFAULT_PLAN_PRICES.pedidos;
  const monthlySavings = Math.max(0, traditionalCommission - pedidoSimpleCost);
  const annualSavings = monthlySavings * 12;

  const sliderId = useId();

  return (
    <section id="calculadora" className="savings-section">
      <div className="ps-shell">
        <div className="savings-header">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="calculator" size={18} />
            <span>CALCULADORA DE RENTABILIDAD GASTRONÓMICA</span>
          </div>
          <h2>¿Cuánto dinero estás perdiendo en comisiones?</h2>
          <p>
            Las aplicaciones tradicionales de delivery te cobran entre el 20% y el 35% de cada plato vendido. 
            Mirá cuánto dinero recuperás al mes al recibir pedidos directos con PedidoSimple:
          </p>
        </div>

        <div className="savings-card">
          <div className="savings-controls">
            <div className="savings-control-group">
              <div className="savings-label-row">
                <label htmlFor={sliderId}>Tu facturación mensual en delivery y retiro:</label>
                <strong className="savings-highlight-number">
                  ${monthlySales.toLocaleString("es-AR")}
                </strong>
              </div>
              <input
                id={sliderId}
                type="range"
                min="1000000"
                max="25000000"
                step="500000"
                value={monthlySales}
                onChange={(e) => setMonthlySales(Number(e.target.value))}
                className="savings-range-slider"
              />
              <div className="slider-ticks">
                <span>$1.000.000</span>
                <span>$10.000.000</span>
                <span>$25.000.000</span>
              </div>
            </div>

            <div className="savings-commission-selector">
              <span className="selector-label">Comisión estimada que te cobran otras apps:</span>
              <div className="commission-buttons" role="radiogroup" aria-label="Comisión estimada">
                {[20, 25, 28, 32, 35].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    role="radio"
                    aria-checked={commissionRate === rate}
                    className={`rate-button${commissionRate === rate ? " is-active" : ""}`}
                    onClick={() => setCommissionRate(rate)}
                  >
                    {rate}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="savings-results-grid">
            <div className="result-column bad">
              <span className="result-badge bad">✕ Con apps de delivery ({commissionRate}%)</span>
              <div className="result-amount">
                ${traditionalCommission.toLocaleString("es-AR")}
                <small>/ mes en comisiones</small>
              </div>
              <p>Dinero que sale directamente de tu margen de ganancia todos los meses.</p>
            </div>

            <div className="result-column good">
              <span className="result-badge good">✓ Con PedidoSimple (Abono fijo)</span>
              <div className="result-amount">
                ${pedidoSimpleCost.toLocaleString("es-AR")}
                <small>/ mes fijo (0% comisiones)</small>
              </div>
              <p>Tarifa plana predecible. Todo lo que vendés es 100% de tu local.</p>
            </div>

            <div className="result-column hero-saving">
              <span className="result-badge highlight">🔥 Tu ahorro neto</span>
              <div className="result-amount-highlight">
                +${monthlySavings.toLocaleString("es-AR")}
                <small>de ganancia extra por mes</small>
              </div>
              <div className="annual-pill">
                <strong>+${annualSavings.toLocaleString("es-AR")}</strong> al año en tu bolsillo
              </div>
              <a className="button-primary-savings" href="/crear-comercio">
                <span>Recuperar mi rentabilidad</span>
                <Arrow />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      step: "01",
      icon: "qr",
      title: "Creá tu carta digital en 5 minutos",
      desc: "Cargá tus platos, fotos, categorías y precios desde cualquier celular o PC. Obtenés un código QR listo para imprimir y tu enlace propio.",
    },
    {
      step: "02",
      icon: "whatsapp",
      title: "Tu cliente pide en 3 toques",
      desc: "Escanea desde la mesa o abre tu enlace en Instagram. Elige productos, personaliza variantes y selecciona retiro, delivery o número de mesa.",
    },
    {
      step: "03",
      icon: "chef",
      title: "Recibí el pedido ordenado y despachá",
      desc: "El pedido entra ordenado por WhatsApp o en la pantalla de cocina. Sin audios confusos, sin llamadas perdidas y sin errores de preparación.",
    },
  ];

  return (
    <section id="como-funciona" className="how-it-works-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="rocket" size={18} />
            <span>FLUJO SIMPLE Y SIN VUELTAS</span>
          </div>
          <h2>Tan fácil para vos como para tus clientes</h2>
          <p>Olvidate de los sistemas antiguos y complicados. PedidoSimple se implementa en el día sin necesidad de capacitaciones eternas.</p>
        </div>

        <div className="steps-grid">
          {steps.map((s) => (
            <article key={s.step} className="step-card">
              <div className="step-header">
                <span className="step-number">{s.step}</span>
                <div className="step-icon-wrap">
                  <ColorfulIcon name={s.icon} size={38} />
                </div>
              </div>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureGrid() {
  const features = [
    {
      icon: "qr",
      title: "Menú QR Inteligente & Siempre al Día",
      text: "Modificá precios o pausá productos agotados en 5 segundos desde tu celular. Categorías, horarios por producto y fotos irresistibles.",
      chips: ["Actualización en vivo", "Variantes y extras", "Horarios por plato"],
    },
    {
      icon: "whatsapp",
      title: "Pedidos Ordenados por WhatsApp",
      text: "El cliente envía un mensaje estructurado con platos, agregados, dirección en Google Maps y método de pago. Chau audios de 2 minutos.",
      chips: ["Mensajes estructurados", "Dirección exacta", "Confirmación automática"],
    },
    {
      icon: "chef",
      title: "Pantalla de Cocina & Comandas",
      text: "Visualizá los pedidos en preparación, organizá los despachos por orden de llegada e imprimí tickets claros para los cocineros.",
      chips: ["Tickets térmicos", "Tiempos de despacho", "Cero papelitos perdidos"],
    },
    {
      icon: "tables",
      title: "Salón, Mesas & Mozos Móviles",
      text: "Diseñá el plano de tu salón, abrí y cerrá mesas, dividí cuentas y dale a cada mozo acceso seguro desde su smartphone para cargar pedidos.",
      chips: ["Plano interactivo", "Acceso mozos", "Control de reservas"],
    },
    {
      icon: "delivery",
      title: "Delivery Propio & Repartidores",
      text: "Configurá costos de envío por radio o tarifa fija, asigná pedidos a tus cadetes y mantené al cliente informado con seguimiento en tiempo real.",
      chips: ["Zonas de envío", "App repartidor", "Seguimiento en vivo"],
    },
    {
      icon: "growth",
      title: "Métricas & Reportes para Crecer",
      text: "Analizá cuáles son tus platos más rentables, los horarios de mayor venta y la facturación diaria para tomar decisiones inteligentes.",
      chips: ["Platos estrella", "Ventas por día", "Medios de pago"],
    },
  ];

  return (
    <section id="funciones" className="features-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="store" size={18} />
            <span>TODO EN UNA SOLA PLATAFORMA</span>
          </div>
          <h2>Las herramientas que tu local necesita para escalar</h2>
          <p>Desde una pequeña rotisería hasta un restaurante con salón lleno y 20 mesas: todo funciona conectado en tiempo real.</p>
        </div>

        <div className="features-cards-grid">
          {features.map((f) => (
            <article key={f.title} className="feature-item-card">
              <div className="feature-item-top">
                <div className="feature-icon-wrapper">
                  <ColorfulIcon name={f.icon} size={36} />
                </div>
                <h3>{f.title}</h3>
              </div>
              <p>{f.text}</p>
              <div className="feature-chips">
                {f.chips.map((c) => (
                  <span key={c} className="feature-chip">{c}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ComparisonTable() {
  const comparisons = [
    {
      pain: "Audios interminables de WhatsApp y llamadas durante las horas pico",
      solution: "El cliente arma el pedido en el menú digital con variantes exactas y te llega listo para despachar",
    },
    {
      pain: "Comisiones abusivas del 25% al 35% que se llevan toda tu rentabilidad",
      solution: "0% comisiones. Abono mensual fijo y el dinero entra directo a tu cuenta bancaria o en efectivo",
    },
    {
      pain: "Clientes enojados pidiendo platos o sabores que ya se quedaron sin stock",
      solution: "Pausás o activás cualquier producto al instante desde tu celular en 5 segundos",
    },
    {
      pain: "Cartas de papel manchadas, rotas o con precios tachados a mano con birome",
      solution: "Código QR elegante, moderno y siempre actualizado con fotos de alta calidad",
    },
    {
      pain: "Mozos corriendo a los gritos a la cocina con comandas ilegibles en papel",
      solution: "Los mozos cargan comandas desde su teléfono y la cocina las ve de inmediato en pantalla",
    },
  ];

  return (
    <section id="comparativa" className="comparison-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="shield" size={18} />
            <span>LA DIFERENCIA ES TOTAL</span>
          </div>
          <h2>El caos de todos los días vs. la tranquilidad con PedidoSimple</h2>
          <p>Mirá cómo se transforma la operación de tu negocio cuando dejás atrás los métodos manuales y las comisiones abusivas:</p>
        </div>

        <div className="comparison-grid">
          <div className="comparison-col comparison-col-bad">
            <div className="comparison-col-header">
              <span className="comparison-header-badge bad">✕ El método tradicional</span>
              <h3>Lento, caótico y con fugas constantes de dinero</h3>
            </div>
            <ul className="comparison-list">
              {comparisons.map((c, i) => (
                <li key={i} className="comparison-list-item bad">
                  <span className="comparison-cross" aria-hidden="true">✕</span>
                  <p>{c.pain}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="comparison-col comparison-col-good">
            <div className="comparison-col-header">
              <div className="comparison-header-badges">
                <span className="comparison-header-badge good">✓ Con PedidoSimple</span>
                <span className="comparison-star-badge">⭐ Solución integral</span>
              </div>
              <h3>Rápido, ordenado y con 100% de rentabilidad para vos</h3>
            </div>
            <ul className="comparison-list">
              {comparisons.map((c, i) => (
                <li key={i} className="comparison-list-item good">
                  <div className="comparison-check">
                    <ColorfulIcon name="check" size={20} />
                  </div>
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

function TablesShowcase() {
  const screens = [
    {
      src: "/landing-mesas-plano.png",
      title: "Plano visual del salón",
      text: "Diseñá y ubicá mesas, barras, entradas y sectores tal como están en tu local real.",
      alt: "Plano interactivo del salón en PedidoSimple",
    },
    {
      src: "/landing-mesas-compacta.png",
      title: "Operación ágil en horas pico",
      text: "Detectá de un vistazo mesas libres, ocupadas, con cuenta pedida o reservadas.",
      alt: "Vista compacta de mesas en PedidoSimple",
    },
    {
      src: "/landing-mesas-reservas.png",
      title: "Gestión de reservas sin cruces",
      text: "Anotá reservas con comensales, horario de llegada y notas especiales para el equipo.",
      alt: "Control de reservas gastronómicas en PedidoSimple",
    },
  ];

  return (
    <section className="tables-showcase-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="tables" size={18} />
            <span>MÓDULO DE SALÓN & MESAS</span>
          </div>
          <h2>Control absoluto de tus mesas, mozos y comandas</h2>
          <p>Pasá del plano visual a una vista compacta, tomá reservas y abrí cuentas desde cualquier computadora, tablet o smartphone.</p>
        </div>

        <div className="tables-showcase-grid">
          {screens.map((screen, index) => (
            <article key={screen.src} className={`showcase-card${index === 0 ? " showcase-card-featured" : ""}`}>
              <div className="showcase-img-wrap">
                <img src={screen.src} alt={screen.alt} loading="lazy" decoding="async" />
              </div>
              <div className="showcase-caption">
                <span className="showcase-index">0{index + 1}</span>
                <div>
                  <h3>{screen.title}</h3>
                  <p>{screen.text}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function PlansSection({ subscriptionPlans }) {
  const pedidosPrice = subscriptionPlans?.pedidos?.amount ?? DEFAULT_PLAN_PRICES.pedidos;
  const mesasPrice = subscriptionPlans?.pedidos_mesas?.amount ?? DEFAULT_PLAN_PRICES.pedidos_mesas;

  return (
    <section id="plan" className="pricing-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="money" size={18} />
            <span>PRECIOS TRANSPARENTES · SIN SORPRESAS</span>
          </div>
          <h2>Elegí el plan perfecto para tu local</h2>
          <p>Ambos planes incluyen <strong>1 mes de prueba gratis</strong> para que uses todo sin apuro, sin tarjeta de crédito y con 0% de comisión.</p>
        </div>

        <div className="pricing-cards-container">
          {/* Plan 1 */}
          <article className="pricing-card">
            <div className="pricing-card-header">
              <div className="pricing-title-row">
                <div className="pricing-icon-wrap">
                  <ColorfulIcon name="qr" size={28} />
                </div>
                <div>
                  <h3>Menú Online</h3>
                  <small>Para delivery, retiro y mostrador</small>
                </div>
              </div>
              <span className="pricing-trial-pill">1 mes gratis</span>
            </div>

            <div className="pricing-price-box">
              <span className="pricing-currency">$</span>
              <strong>{formatPlanPrice(pedidosPrice).replace('$', '')}</strong>
              <span className="pricing-period">/ mes</span>
            </div>

            <p className="pricing-summary">Ideal para rotiserías, pizzerías, hamburgueserías y locales con reparto propio.</p>

            <ul className="pricing-perks">
              <li><span>✓</span> Menú digital QR ilimitado con tu marca y logo</li>
              <li><span>✓</span> Recepción de pedidos por WhatsApp o en el panel</li>
              <li><span>✓</span> Delivery propio con zonas, costos y cadetes</li>
              <li><span>✓</span> Estados de pedido y seguimiento para el cliente</li>
              <li><span>✓</span> Horarios, promociones, fotos y variantes ilimitadas</li>
              <li><span>✓</span> 0% comisión por venta</li>
            </ul>

            <a className="pricing-cta-button" href="/crear-comercio?plan=pedidos">
              <span>Probar 1 mes gratis</span>
              <Arrow />
            </a>

            <div className="pricing-footer-links">
              <a href={TRANSFER_URL} target="_blank" rel="noreferrer">Consultar por transferencia bancaria</a>
            </div>
          </article>

          {/* Plan 2: Featured */}
          <article className="pricing-card featured">
            <div className="pricing-card-header">
              <div className="pricing-title-row">
                <div className="pricing-icon-wrap">
                  <ColorfulIcon name="tables" size={28} />
                </div>
                <div>
                  <div className="popular-badge-row">
                    <h3>Menú Online + Mesas</h3>
                    <span className="pricing-popular-badge">⭐ MÁS ELEGIDO</span>
                  </div>
                  <small>Para restaurantes, bares y cervecerías</small>
                </div>
              </div>
              <span className="pricing-trial-pill">1 mes gratis</span>
            </div>

            <div className="pricing-price-box">
              <span className="pricing-currency">$</span>
              <strong>{formatPlanPrice(mesasPrice).replace('$', '')}</strong>
              <span className="pricing-period">/ mes</span>
            </div>

            <p className="pricing-summary">La solución integral definitiva para locales con atención en salón y mozos.</p>

            <ul className="pricing-perks">
              <li><span>✓</span> <strong>Todo lo incluido en Menú Online</strong></li>
              <li><span>✓</span> Plano interactivo de mesas, sectores y barra</li>
              <li><span>✓</span> Acceso independiente para mozos desde su celular</li>
              <li><span>✓</span> Cuentas por mesa, comandas y división de pagos</li>
              <li><span>✓</span> Sistema de reservas y control de comensales</li>
              <li><span>✓</span> Soporte prioritario por WhatsApp</li>
            </ul>

            <a className="pricing-cta-button featured" href="/crear-comercio?plan=pedidos_mesas">
              <span>Probar 1 mes gratis con Mesas</span>
              <Arrow />
            </a>

            <div className="pricing-footer-links">
              <a href={TRANSFER_URL} target="_blank" rel="noreferrer">Consultar por transferencia bancaria</a>
            </div>
          </article>
        </div>

        <div className="pricing-guarantees">
          <div className="guarantee-item">
            <ColorfulIcon name="shield" size={20} />
            <span>Cancelás cuando quieras sin penalidades</span>
          </div>
          <div className="guarantee-item">
            <ColorfulIcon name="money" size={20} />
            <span>Sin costo de instalación ni letra chica</span>
          </div>
          <div className="guarantee-item">
            <ColorfulIcon name="whatsapp" size={20} />
            <span>Soporte humano directo por WhatsApp</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function TestimonialsSection() {
  const testimonials = [
    {
      name: "Martín Vaccaro",
      role: "Dueño de Pizzería Donatello",
      city: "Buenos Aires",
      icon: "pizza",
      text: "Los viernes y sábados a la noche era imposible atender los audios de WhatsApp. Nos confundíamos los sabores y las direcciones. Con PedidoSimple el cliente manda el pedido ordenado con tamaño y agregados exactos. Duplicamos la velocidad de despacho.",
      tag: "Pizzería",
    },
    {
      name: "Esteban Rossi",
      role: "Fundador de Fuego Burgers",
      city: "Rosario",
      icon: "burger",
      text: "Nos cansamos de regalar el 28% de cada ticket a las aplicaciones de delivery. Pusimos el QR en el packaging de cada envío y hoy el 80% de nuestros clientes recurrentes nos pide directo por nuestro menú. Ahorramos más de 1.5 millones por mes.",
      tag: "Hamburguesería",
    },
    {
      name: "Sofía Martínez",
      role: "Gerente en Café & Bistró Central",
      city: "Córdoba",
      icon: "coffee",
      text: "El plano visual de mesas nos cambió la dinámica del salón por completo. Los mozos toman los pedidos desde su teléfono y la cocina los ve al instante. El sistema se amortiza solo en los primeros tres días del mes.",
      tag: "Cafetería & Restó",
    },
  ];

  return (
    <section className="testimonials-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="star" size={18} />
            <span>TESTIMONIOS REALES</span>
          </div>
          <h2>Gastronómicos que ya recuperaron el control de su negocio</h2>
          <p>Unite a cientos de dueños de restaurantes y locales de comida que atienden más rápido todos los días.</p>
        </div>

        <div className="testimonials-grid">
          {testimonials.map((t, idx) => (
            <article key={idx} className="testimonial-card">
              <div className="testimonial-card-top">
                <div className="testimonial-tag-row">
                  <ColorfulIcon name={t.icon} size={22} />
                  <span className="testimonial-tag">{t.tag}</span>
                </div>
                <div className="testimonial-stars" aria-label="5 estrellas">
                  ★★★★★
                </div>
              </div>
              <p className="testimonial-quote">“{t.text}”</p>
              <div className="testimonial-author">
                <div className="testimonial-avatar">
                  {t.name.split(" ").map((n) => n[0]).join("")}
                </div>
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

function FaqSection() {
  return (
    <section id="faq" className="faq-section">
      <div className="ps-shell">
        <div className="faq-layout">
          <div className="faq-header">
            <div className="eyebrow-pill">
              <ColorfulIcon name="shield" size={18} />
              <span>PREGUNTAS FRECUENTES</span>
            </div>
            <h2>Todo lo que necesitás saber antes de empezar</h2>
            <p>
              ¿Tenés alguna duda puntual? Revisá las respuestas a las consultas más habituales o 
              escribinos por WhatsApp para hablar con nosotros.
            </p>
            <a className="faq-wa-link" href={SUPPORT_URL} target="_blank" rel="noreferrer">
              <ColorfulIcon name="whatsapp" size={20} />
              <span>Hablar con un asesor por WhatsApp</span>
            </a>
          </div>

          <div className="faq-accordion">
            {FAQS.map(([q, a]) => (
              <details key={q} className="faq-item">
                <summary className="faq-summary">
                  <span>{q}</span>
                  <span className="faq-icon-cross" aria-hidden="true">+</span>
                </summary>
                <div className="faq-content">
                  <p>{a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCtaSection() {
  return (
    <section className="final-cta-section">
      <div className="ps-shell">
        <div className="final-cta-card">
          <div className="final-cta-copy">
            <div className="eyebrow-pill light">
              <ColorfulIcon name="rocket" size={18} />
              <span>EMPEZÁ HOY MISMO</span>
            </div>
            <h2>Hacé que pedir sea tan fácil como elegir.</h2>
            <p>Activá tu comercio en 5 minutos. Tenés 1 mes gratis completo, sin tarjeta de crédito y con 0% de comisiones.</p>
          </div>
          <div className="final-cta-action">
            <a className="button-primary-final" href="/crear-comercio">
              <span>Crear mi comercio gratis</span>
              <Arrow />
            </a>
            <small>Sin tarjeta · 1 mes de prueba libre</small>
          </div>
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
      setVisible(scrollY > 280);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <aside className={`sticky-mobile-cta${visible ? " is-visible" : ""}`} aria-label="Acceso rápido para probar gratis">
      <div className="sticky-mobile-inner">
        <a className="sticky-mobile-button" href="/crear-comercio">
          <span>Probar 1 mes gratis</span>
          <Arrow />
        </a>
        <a className="sticky-mobile-wa" href={SUPPORT_URL} target="_blank" rel="noreferrer" aria-label="Consultar por WhatsApp">
          <ColorfulIcon name="whatsapp" size={24} />
        </a>
      </div>
    </aside>
  );
}

function Footer() {
  return (
    <footer className="ps-footer">
      <div className="ps-shell footer-inner">
        <div className="footer-brand-col">
          <Logo />
          <p>El sistema de pedidos, menú digital QR y gestión gastronómica para locales independientes en Argentina y Sudamérica.</p>
        </div>
        <div className="footer-links-col">
          <h4>Producto</h4>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#funciones">Funciones</a>
          <a href="#calculadora">Calculadora de ahorro</a>
          <a href="#plan">Planes y precios</a>
        </div>
        <div className="footer-links-col">
          <h4>Accesos</h4>
          <a href="/login">Ingresar al panel</a>
          <a href="/crear-comercio">Crear mi comercio</a>
          <a href="/recuperar-cuenta">Recuperar contraseña</a>
          <a href={SUPPORT_URL} target="_blank" rel="noreferrer">Soporte por WhatsApp</a>
        </div>
      </div>
      <div className="ps-shell footer-bottom">
        <small>© {new Date().getFullYear()} PedidoSimple · Todos los derechos reservados.</small>
        <span className="footer-badge-flag">🇦🇷 Para toda Sudamérica</span>
      </div>
    </footer>
  );
}

export default function Landing({ subscriptionPlans, catalog = false }) {
  useEffect(() => {
    document.title = catalog
      ? "Funciones para tu comercio gastronómico | PedidoSimple"
      : "Menú Digital con QR y Pedidos por WhatsApp | PedidoSimple";
    document.body.classList.add("landing-route-active");
    return () => document.body.classList.remove("landing-route-active");
  }, [catalog]);

  useEffect(() => {
    const script = document.getElementById("pedidosimple-structured-data");
    if (!script || !subscriptionPlans || catalog) return;
    try {
      const structuredData = JSON.parse(script.textContent || "{}");
      const application = structuredData?.["@graph"]?.find((entry) =>
        ["WebApplication", "SoftwareApplication"].includes(entry?.["@type"])
      );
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
      // Ignorar error silencioso para no romper la navegación
    }
  }, [subscriptionPlans, catalog]);

  return (
    <div className="landing-root">
      <Header />
      <main
        onClick={(event) => {
          const link = event.target.closest("a");
          if (link?.getAttribute("href")?.startsWith("/crear-comercio")) {
            trackAcquisition("registration_cta", {
              placement: link.closest("section")?.id || "landing",
            });
          }
        }}
      >
        {catalog ? (
          <>
            <div className="ps-shell catalog-header">
              <a href="/" className="back-link">← Volver al inicio</a>
              <h1>Funciones completas para tu comercio gastronómico</h1>
            </div>
            <FeatureGrid />
            <TablesShowcase />
            <FinalCtaSection />
          </>
        ) : (
          <>
            <Hero />
            <SavingsCalculator />
            <HowItWorks />
            <FeatureGrid />
            <ComparisonTable />
            <TablesShowcase />
            <PlansSection subscriptionPlans={subscriptionPlans} />
            <TestimonialsSection />
            <FaqSection />
            <FinalCtaSection />
          </>
        )}
      </main>
      <StickyMobileCta />
      <Footer />
    </div>
  );
}
