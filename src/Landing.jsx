import { useEffect, useState } from "react";
import { trackAcquisition } from './lib/acquisition';
import ColorfulIcon from './components/ColorfulIcon';
import './landing-conversion.css';

const SUPPORT_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20conocer%20PedidoSimple.";
const TRANSFER_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20pagar%20mi%20plan%20de%20PedidoSimple%20por%20transferencia.";

export const FAQS = [
  ["¿Qué es un menú online o menú virtual interactivo?", "Un menú online o menú virtual es una carta digital interactiva que tus clientes abren al escanear un código QR con la cámara de su celular o ingresando a un enlace web desde Instagram o Google Maps. En PedidoSimple, tus comensales pueden explorar fotos en alta definición, elegir variantes o aderezos, y enviar su pedido en segundos sin tener que descargar ninguna app."],
  ["¿Por qué un menú virtual interactivo es mejor que un menú en archivo PDF?", "Un menú en PDF es lento, difícil de leer en pantallas de celular y te obliga a volver a diseñarlo, exportarlo y reimprimir nuevos códigos QR cada vez que cambias un precio. El menú online de PedidoSimple se actualiza en 5 segundos desde tu celular, carga al instante y permite que el cliente arme su pedido directamente con opciones, notas para cocina y cálculo de total."],
  ["¿Los pedidos del menú online llegan directamente por WhatsApp?", "Sí. Tenés total libertad: podés configurar PedidoSimple para recibir un mensaje de WhatsApp 100% estructurado con productos, cantidades, variantes, dirección en Google Maps, método de pago y total, o gestionarlo todo desde la pantalla de cocina y comanderas en tiempo real."],
  ["¿El menú online cobra comisiones por las ventas o pedidos?", "No. Cobramos 0% de comisión por pedido. Tu local abona un plan mensual fijo muy accesible y el 100% de la ganancia de cada plato, trago o delivery queda en tu negocio."],
  ["¿Puedo administrar mesas, salón y mozos móviles con el menú virtual?", "Sí. Con el plan 'Menú online + mesas' podés dibujar el plano del salón, crear sectores (interior, terraza, barra), abrir cuentas por mesa, enviar comandas instantáneas a la cocina y permitir que cada mozo cargue pedidos desde su propio celular."],
  ["¿Cómo funciona el mes de prueba gratis del menú online?", "Tenés 30 días corridos de prueba totalmente gratis para usar todas las funciones. No te pedimos tarjeta de crédito ni datos bancarios para comenzar. Creás tu menú en 5 minutos y si decidís continuar, pagás cómodamente por transferencia bancaria."],
  ["¿Sirve para restaurantes, pizzerías, hamburgueserías y cafeterías?", "Sí. Se adapta a restaurantes, pizzerías, hamburgueserías, cervecerías, cafeterías, rotiserías, casas de empanadas, bares, heladerías, food trucks y dark kitchens."],
  ["¿Se necesita equipamiento o impresoras especiales para usarlo?", "No. Funciona desde cualquier celular, tablet, notebook o PC conectada a internet. Si tenés impresora térmica (de 58mm u 80mm), podés imprimir comandas y tickets fiscales con 1 solo clic."],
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

function Logo({ variant = "default" }) {
  const isWhite = variant === "white";
  return (
    <span className={`ps-logo ${isWhite ? "ps-logo--white" : ""}`} aria-label="PedidoSimple">
      <img
        src={isWhite ? "/pedidosimple-logo-white.svg" : "/pedidosimple-logo.svg"}
        alt="PedidoSimple.online"
        width="192"
        height="56"
        style={{ height: isWhite ? 44 : 42, width: "auto", display: "block" }}
      />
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
          <a href="#demo-interactiva" className="nav-demo-pill">
            <span className="demo-pill-fire" aria-hidden="true">🔥</span>
            <span>Demo en vivo</span>
          </a>
          <a href="#funciones">Funciones</a>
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
          <a href="#demo-interactiva" onClick={close} className="nav-demo-pill mobile">
            <span className="demo-pill-fire" aria-hidden="true">🔥</span>
            <span>Demo en vivo</span>
          </a>
          <a href="#funciones" onClick={close}>Funciones</a>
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
  const [heroPreviewMode, setHeroPreviewMode] = useState('menu');

  return (
    <section className="hero-section">
      <div className="hero-bg-glow glow-1" aria-hidden="true" />
      <div className="hero-bg-glow glow-2" aria-hidden="true" />

      <div className="ps-shell hero-grid">
        <div className="hero-copy">
          <div className="eyebrow-pill">
            <span className="eyebrow-badge-pulse" />
            <span>0% COMISIONES · EL MENÚ ONLINE #1 PARA GASTRONOMÍA</span>
          </div>

          <h1>
            El <em>Menú Online</em> y <em>Menú Virtual QR</em> que multiplica tus pedidos.
          </h1>

          <p className="hero-subheading">
            Tus clientes exploran tu carta digital interactiva y piden desde su celular en 3 toques.
            Recibí los pedidos ordenados directo en tu WhatsApp o en pantalla de cocina, con delivery,
            mozos y mesas sincronizados en tiempo real.
          </p>

          <div className="hero-buttons">
            <a className="button-primary-hero" href="/crear-comercio">
              <span>Crear mi menú online gratis</span>
              <Arrow />
            </a>
            <a className="button-secondary-hero demo-hero-btn" href="/menu/fuego-hamburguesas" target="_blank" rel="noreferrer">
              <span>Ver menú demo en vivo 🔥</span>
              <Arrow />
            </a>
          </div>

          <div className="hero-perks-row">
            <span className="hero-perk-item">✓ 1 mes de prueba gratis</span>
            <span className="hero-perk-item">✓ 0% comisión por venta</span>
            <span className="hero-perk-item">✓ Sin descargar apps</span>
            <span className="hero-perk-item">✓ Listo en 5 minutos</span>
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
            {/* Real Device Mockup */}
            <div className="phone-device-realistic">
              <div className="phone-realistic-notch">
                <span className="notch-camera" />
                <span className="notch-speaker" />
              </div>

              <div className="phone-screen-screenshot-wrap">
                <img
                  src={heroPreviewMode === 'platos' ? "/screenshots/01b_platos_mobile.png" : "/screenshots/01_menu_digital_mobile.png"}
                  alt="Menú online y carta virtual con QR en celular"
                  className="hero-phone-img"
                  width="375"
                  height="750"
                  fetchpriority="high"
                />

                {/* Interactive Mode Switcher at bottom of phone */}
                <div className="phone-mode-switcher" aria-label="Cambiar vista en teléfono">
                  <button
                    type="button"
                    className={`switcher-pill ${heroPreviewMode === 'menu' ? 'is-active' : ''}`}
                    onClick={() => setHeroPreviewMode('menu')}
                  >
                    Vista Menú QR
                  </button>
                  <button
                    type="button"
                    className={`switcher-pill ${heroPreviewMode === 'platos' ? 'is-active' : ''}`}
                    onClick={() => setHeroPreviewMode('platos')}
                  >
                    Platos y Promos (15% OFF)
                  </button>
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
                <strong>#148 · Doble Cheese Bacon + Papas ($ 18.500)</strong>
                <span>Av. Rivadavia 1240 · Pago transferencia</span>
              </div>
            </div>

            <div className="floating-bubble kitchen-bubble">
              <div className="floating-bubble-icon">
                <ColorfulIcon name="chef" size={28} />
              </div>
              <div className="floating-bubble-body">
                <small>Comanda a Cocina (KDS)</small>
                <strong>Mesa 3 · 2 burgers en marcha (⏱️ 4 min)</strong>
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

function HowItWorks() {
  const steps = [
    {
      step: "01",
      icon: "qr",
      title: "Creá tu menú online y QR en 5 minutos",
      desc: "Cargá tus platos, fotos, categorías y precios desde cualquier celular o PC. Obtenés tu enlace web propio y un código QR listo para imprimir en las mesas o pegar en la vidriera.",
    },
    {
      step: "02",
      icon: "whatsapp",
      title: "Tu comensal abre el menú virtual y pide en 3 toques",
      desc: "Escanea desde la mesa o abre tu enlace en Instagram. Elige productos, personaliza variantes y selecciona delivery a domicilio, retiro en el local o número de mesa.",
    },
    {
      step: "03",
      icon: "chef",
      title: "Recibí el pedido ordenado y despachá sin errores",
      desc: "El pedido entra ordenado por WhatsApp con dirección y pago, o en la pantalla de cocina KDS con comandas en tiempo real. Cero audios confusos y cero papelitos perdidos.",
    },
  ];

  return (
    <section id="como-funciona" className="how-it-works-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="rocket" size={18} />
            <span>FLUJO SIMPLE Y SIN VUELTAS · 100% DIGITAL</span>
          </div>
          <h2>Cómo funciona tu Menú Online en 3 simples pasos</h2>
          <p>Olvidate de los sistemas antiguos, manuales y complicados. PedidoSimple se implementa en el día sin necesidad de capacitaciones eternas.</p>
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

function MenuInteractiveShowcase() {
  const [activeTab, setActiveTab] = useState(0);
  const [activeSubView, setActiveSubView] = useState(0);

  const handleTabChange = (index) => {
    setActiveTab(index);
    setActiveSubView(0);
  };

  const tabs = [
    {
      id: "menu-online",
      label: "Menú Online & QR",
      icon: "qr",
      badge: "Carta Virtual Interactiva",
      title: "Tu Menú Online moderno, ultra rápido y con código QR",
      desc: "Reemplazá las cartas de papel y los PDFs pesados por una carta digital interactiva que cautiva a tus clientes. Diseñada para celulares y computadoras, permite navegar categorías, ver fotos HD, buscar por texto y pedir sin descargar ninguna app.",
      bullets: [
        "Carga instantánea en menos de 1 segundo en cualquier celular o PC",
        "Fotos gastronómicas en alta definición y badges de ofertas (ej. 15% OFF)",
        "Buscador en tiempo real por nombre de plato o ingredientes",
        "Apertura / cierre de cocina y horarios por turno en tiempo real",
        "Cambios de precio y productos pausados reflejados al instante"
      ],
      ctaText: "Ver Menú Demo en Vivo 🔥",
      ctaLink: "/menu/fuego-hamburguesas",
      isDemo: true,
      views: [
        {
          label: "Vista Móvil (Celular)",
          type: "mobile",
          src: "/screenshots/01_menu_digital_mobile.png",
          alt: "Menú online para celular con categorías y buscador",
          caption: "Experiencia 100% fluida: el cliente navega categorías, fotos y promociones sin salir de la página."
        },
        {
          label: "Vista Panorámica (Escritorio)",
          type: "desktop",
          src: "/screenshots/04_menu_digital_desktop.png",
          alt: "Menú online versión escritorio con catálogo completo",
          caption: "Diseño adaptable: ideal para pedidos desde la oficina, notebook o pedidos corporativos."
        }
      ]
    },
    {
      id: "personalizador",
      label: "Personalizador de Platos",
      icon: "star",
      badge: "Más Rentabilidad",
      title: "Personalizador de ingredientes, toppings y punto de cocción",
      desc: "Aumentá tu ticket promedio hasta un 35% dejando que tus comensales agreguen extras con costo adicional (doble cheddar, huevo frito, bacon crocante) o indiquen el punto de cocción exacto de la carne.",
      bullets: [
        "Grupos de opciones obligatorias (Punto de carne: Jugoso, A punto, Cocido)",
        "Toppings y adicionales con precio que suma automáticamente al total",
        "Selección de aderezos y salsas artesanales",
        "Notas especiales para la cocina ('Sin cebolla', 'Aderezo aparte')",
        "Cero errores de preparación: cada comanda especifica los extras exactos"
      ],
      ctaText: "Probar Personalizador en la Demo 🍔",
      ctaLink: "/menu/fuego-hamburguesas",
      isDemo: true,
      views: [
        {
          label: "Modal de Personalización",
          type: "mobile",
          src: "/screenshots/02_modal_personalizador.png",
          alt: "Modal de personalización de hamburguesa con extras y toppings",
          caption: "El cliente elige punto de cocción, extras pagos y notas especiales con interfaz táctil intuitiva."
        },
        {
          label: "Desglose en el Carrito",
          type: "mobile",
          src: "/screenshots/03a_checkout_resumen.png",
          alt: "Resumen de pedido con extras desglosados",
          caption: "Transparencia total: cada plato muestra sus agregados seleccionados y el cálculo del total."
        }
      ]
    },
    {
      id: "checkout",
      label: "Checkout & WhatsApp",
      icon: "whatsapp",
      badge: "0% Fricción",
      title: "Checkout inteligente con pedidos directos por WhatsApp",
      desc: "Tus clientes confirman su pedido sin fricción. Eligen entre Delivery a domicilio o Retiro en el local (Takeaway), aplican cupones de descuento y envían un mensaje estructurado que entra directo a tu WhatsApp listo para despachar.",
      bullets: [
        "Selección ágil entre Delivery a domicilio o Retiro en mostrador (Takeaway)",
        "Cálculo inteligente de costos de envío por zonas o distancia",
        "Integración con cupones de descuento y promociones de pago",
        "Envío con 1 toque de mensaje estructurado a WhatsApp con dirección y pago",
        "Medios de pago configurables: Efectivo, Transferencia / Alias bancario y Mercado Pago"
      ],
      ctaText: "Simular Pedido en la Demo 🛒",
      ctaLink: "/menu/fuego-hamburguesas",
      isDemo: true,
      views: [
        {
          label: "Checkout y Selección de Envío",
          type: "mobile",
          src: "/screenshots/03_checkout_pedido.png",
          alt: "Pantalla de checkout con delivery, retiro y cupones de descuento",
          caption: "El comensal completa sus datos de entrega en 20 segundos y despacha el pedido formateado."
        }
      ]
    },
    {
      id: "mesas",
      label: "Salón, Mesas & Mozos",
      icon: "tables",
      badge: "Control de Salón",
      title: "Plano visual interactivo de mesas y comandera móvil para mozos",
      desc: "Llevá el control total de tu salón como en la vida real. Diseñá el plano con mesas, barras y sectores. Los mozos toman comandas desde su propio smartphone junto a la mesa y dividen las cuentas con un clic.",
      bullets: [
        "Diseñador de plano visual: Salón principal, Terraza, Patio, Barra y Vereda",
        "Tarjetas operativas de mesas con tiempos transcurridos, mozo asignado y total",
        "Comandera táctil móvil para mozos con buscador rápido de platos",
        "Detalle de ticket con notas de preparación y adición de platos en vivo",
        "División de cuenta por comensal, propina y cobro en efectivo / transferencia"
      ],
      ctaText: "Probar 1 mes gratis con Mesas 🗺️",
      ctaLink: "/crear-comercio?plan=pedidos_mesas",
      isDemo: false,
      views: [
        {
          label: "Plano Visual del Salón (Desktop)",
          type: "desktop",
          src: "/screenshots/05_mapa_mesas_desktop.png",
          alt: "Plano visual interactivo del salón con mesas y sectores",
          caption: "Vista de salón interactiva: identificá de inmediato mesas libres, ocupadas y en espera."
        },
        {
          label: "Comandera Móvil para Mozos (Celular)",
          type: "mobile",
          src: "/screenshots/08_comandera_mozo_mobile.png",
          alt: "Comandera móvil para mozos en smartphone",
          caption: "Los mozos cargan comandas al lado del cliente: el pedido viaja directo a cocina en 1 segundo."
        },
        {
          label: "Tarjetas de Estado Operativo",
          type: "desktop",
          src: "/screenshots/06_mesas_tarjetas_y_estados.png",
          alt: "Tarjetas operativas de mesas con mozos y tiempos",
          caption: "Control ágil en horas pico: visualizá totales acumulados, tiempo de espera y cobros pendientes."
        }
      ]
    },
    {
      id: "cocina",
      label: "Cocina KDS & Kanban",
      icon: "chef",
      badge: "Cero Papelitos",
      title: "Pantalla de Cocina KDS y Tablero Kanban en tiempo real",
      desc: "Terminá con los gritos y los tickets de papel perdidos. Tu equipo de cocina y despacho visualizan los pedidos por orden de llegada con cronómetros de tiempo y alertas sonoras.",
      bullets: [
        "Tablero Kanban por columnas: Pendientes, En preparación, Listos y Despachados",
        "Alerta sonora y visual inmediata con cada nuevo pedido entrante",
        "Cronómetro con minutos transcurridos para controlar la demora de entrega",
        "Impresión de tickets para comanderas térmicas de 58mm y 80mm",
        "Métricas del día en vivo: facturación acumulada, ticket promedio y despachos"
      ],
      ctaText: "Crear mi cocina digital gratis 🍳",
      ctaLink: "/crear-comercio",
      isDemo: false,
      views: [
        {
          label: "Tablero Kanban de Cocina KDS",
          type: "desktop",
          src: "/screenshots/07b_kanban_pedidos_kds.png",
          alt: "Tablero Kanban de cocina KDS en vivo",
          caption: "Gestión visual por columnas con estados y cronómetro de cocción para cada pedido."
        },
        {
          label: "Panel General de Pedidos y Métricas",
          type: "desktop",
          src: "/screenshots/07_panel_pedidos_kds.png",
          alt: "Panel de gestión de pedidos y métricas del día",
          caption: "Monitoreo integral: facturación diaria, filtros de pedidos y acciones de WhatsApp en un clic."
        }
      ]
    }
  ];

  const currentTab = tabs[activeTab] || tabs[0];
  const currentView = currentTab.views[activeSubView] || currentTab.views[0];

  return (
    <section id="demo-interactiva" className="interactive-showcase-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <span className="eyebrow-badge-pulse" />
            <span>DEMOSTRACIÓN INTERACTIVA EN VIVO</span>
          </div>
          <h2>Conocé el Menú Online y la plataforma por dentro</h2>
          <p>
            Explorá cada pantalla del sistema: desde cómo tus comensales arman su pedido en el menú virtual, 
            hasta el control de cocina, mesas y WhatsApp.
          </p>
        </div>

        {/* Tab Navigation Bar */}
        <div className="showcase-tabs-nav" role="tablist" aria-label="Pantallas del sistema">
          {tabs.map((tab, idx) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === idx}
              className={`showcase-tab-btn ${activeTab === idx ? 'is-active' : ''}`}
              onClick={() => handleTabChange(idx)}
            >
              <ColorfulIcon name={tab.icon} size={22} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content Body */}
        <div className="showcase-tab-content">
          <div className="showcase-info-col">
            <div className="showcase-badge-row">
              <span className="showcase-feature-badge">{currentTab.badge}</span>
              {currentTab.isDemo && (
                <span className="showcase-demo-badge">🔥 Menú Demo Activo</span>
              )}
            </div>

            <h3>{currentTab.title}</h3>
            <p className="showcase-lead-desc">{currentTab.desc}</p>

            <ul className="showcase-bullets-list">
              {currentTab.bullets.map((b, i) => (
                <li key={i}>
                  <div className="bullet-check-icon">
                    <ColorfulIcon name="check" size={16} />
                  </div>
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            <div className="showcase-actions-row">
              {currentTab.isDemo ? (
                <a
                  href={currentTab.ctaLink}
                  target="_blank"
                  rel="noreferrer"
                  className="showcase-cta-btn demo-btn"
                >
                  <span>{currentTab.ctaText}</span>
                  <Arrow />
                </a>
              ) : (
                <a
                  href={currentTab.ctaLink}
                  className="showcase-cta-btn"
                >
                  <span>{currentTab.ctaText}</span>
                  <Arrow />
                </a>
              )}
              <span className="showcase-hint-text">
                {currentTab.isDemo ? "Se abre en una pestaña nueva · Sin registro" : "30 días gratis · Sin tarjeta"}
              </span>
            </div>
          </div>

          <div className="showcase-preview-col">
            {/* Sub-view switcher pills if multiple views exist */}
            {currentTab.views.length > 1 && (
              <div className="showcase-subview-switcher">
                {currentTab.views.map((v, vIdx) => (
                  <button
                    key={vIdx}
                    type="button"
                    className={`subview-pill ${activeSubView === vIdx ? 'is-active' : ''}`}
                    onClick={() => setActiveSubView(vIdx)}
                  >
                    <span>{v.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Frame based on desktop or mobile view */}
            {currentView.type === "desktop" ? (
              <div className="desktop-browser-frame">
                <div className="desktop-browser-header">
                  <div className="browser-dots">
                    <span className="dot dot-red" />
                    <span className="dot dot-yellow" />
                    <span className="dot dot-green" />
                  </div>
                  <div className="browser-address-bar">
                    <span className="browser-lock-icon">🔒</span>
                    <span className="browser-url">pedidosimple.online/{currentTab.id === 'mesas' ? 'panel/mesas' : currentTab.id === 'cocina' ? 'panel/pedidos' : 'fuego-hamburguesas'}</span>
                  </div>
                </div>
                <div className="desktop-browser-body">
                  <img
                    src={currentView.src}
                    alt={currentView.alt}
                    className="browser-screenshot-img"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </div>
            ) : (
              <div className="mobile-phone-showcase-frame">
                <div className="phone-realistic-notch">
                  <span className="notch-camera" />
                  <span className="notch-speaker" />
                </div>
                <div className="phone-showcase-screen">
                  <img
                    src={currentView.src}
                    alt={currentView.alt}
                    className="phone-showcase-screenshot-img"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </div>
            )}

            <p className="showcase-img-caption">
              <span>💡</span> {currentView.caption}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function FeatureGrid() {
  const features = [
    {
      icon: "qr",
      title: "Menú Online y QR Siempre al Día",
      text: "Modificá precios o pausá productos agotados en 5 segundos desde tu celular. Categorías, fotos HD y variantes personalizadas.",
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
      title: "Pantalla de Cocina KDS & Comandas",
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
            <span>TODO EN UNA SOLA PLATAFORMA GASTRONÓMICA</span>
          </div>
          <h2>Todo lo que incluye tu Menú Online y Sistema Gastronómico</h2>
          <p>Desde una carta virtual para delivery por WhatsApp hasta el control de un restaurante con salón lleno y 20 mesas: todo funciona conectado en tiempo real.</p>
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
      pain: "Cartas de papel manchadas o PDFs pesados imposibles de leer en el celular",
      solution: "Menú online ultra rápido, interactivo con fotos HD y siempre actualizado",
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
          <h2>Menú Online vs. Cartas de papel, PDFs y apps con 35% de comisión</h2>
          <p>Mirá cómo se transforma la operación de tu negocio cuando dejás atrás los métodos manuales y las comisiones abusivas:</p>
        </div>

        <div className="comparison-grid">
          <div className="comparison-col comparison-col-bad">
            <div className="comparison-col-header">
              <span className="comparison-header-badge bad">✕ El método tradicional</span>
              <h3>Lento, caótico y con comisiones abusivas</h3>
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
      src: "/screenshots/05_mapa_mesas_desktop.png",
      title: "Plano visual interactivo del salón",
      text: "Diseñá y ubicá mesas, barras, entradas y sectores (Salón principal, Terraza, Patio) con visualización instantánea.",
      alt: "Plano interactivo del salón en PedidoSimple",
    },
    {
      src: "/screenshots/06_mesas_tarjetas_y_estados.png",
      title: "Operación ágil con tarjetas y tiempos",
      text: "Detectá de un vistazo mesas libres, ocupadas, cuenta pedida o reservadas, con mozo asignado y total acumulado.",
      alt: "Tarjetas operativas de mesas con tiempos y mozos en PedidoSimple",
    },
    {
      src: "/screenshots/06a_mesa_detalle_comanda.png",
      title: "Detalle de comanda, notas y cobro rápido",
      text: "Controlá platos en preparación, notas especiales para cocina y dividí cuentas por comensal en 1 toque.",
      alt: "Detalle de ticket y comanda de mesa en PedidoSimple",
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
          <Logo variant="white" />
          <p>El sistema de pedidos, menú digital QR y gestión gastronómica para locales independientes en Argentina y Sudamérica.</p>
        </div>
        <div className="footer-links-col">
          <h4>Producto</h4>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#funciones">Funciones</a>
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
      ? "Menú Online y Funciones para Restaurantes | PedidoSimple"
      : "Menú Online y Carta Virtual QR para Restaurantes | PedidoSimple";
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
            <MenuInteractiveShowcase />
            <FeatureGrid />
            <TablesShowcase />
            <FinalCtaSection />
          </>
        ) : (
          <>
            <Hero />
            <HowItWorks />
            <MenuInteractiveShowcase />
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
