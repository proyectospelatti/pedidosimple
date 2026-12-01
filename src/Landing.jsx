import { useCallback, useEffect, useRef, useState } from "react";
import { trackAcquisition } from './lib/acquisition';
import ColorfulIcon from './components/ColorfulIcon';
import './landing-conversion.css';

const SUPPORT_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20conocer%20PedidoSimple.";
const TRANSFER_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20pagar%20mi%20plan%20de%20PedidoSimple%20por%20transferencia.";

export const FAQS = [
  ["¿Qué es un menú online o menú virtual interactivo?", "Un menú online o menú virtual es una carta digital interactiva que tus clientes abren al escanear un código QR con la cámara de su celular o ingresando a un enlace web desde Instagram o Google Maps. En PedidoSimple, tus comensales pueden explorar fotos, elegir variantes o aderezos y armar su pedido sin descargar ninguna app."],
  ["¿Por qué un menú virtual interactivo es mejor que un menú en archivo PDF?", "Un menú online se consulta desde el celular y podés actualizarlo desde el panel sin volver a imprimir el QR cuando cambia un precio. El cliente arma su pedido con productos, opciones y notas; el sistema calcula el total."],
  ["¿Los pedidos del menú online llegan directamente por WhatsApp?", "Podés elegir WhatsApp o gestionar los pedidos desde PedidoSimple. En el modo WhatsApp, el pedido también queda registrado en el panel y se abre un mensaje con el detalle; el cliente tiene que tocar “Enviar” para que te llegue por WhatsApp."],
  ["¿El menú online cobra comisiones por las ventas o pedidos?", "PedidoSimple no cobra comisión por pedido: pagás un plan mensual. Los proveedores de pago externos pueden aplicar sus propios cargos si los usás."],
  ["¿Puedo administrar mesas, salón y mozos móviles con el menú virtual?", "Sí. Con el plan 'Menú online + mesas' podés dibujar el plano del salón, crear sectores (interior, terraza, barra), abrir cuentas por mesa, enviar comandas instantáneas a la cocina y permitir que cada mozo cargue pedidos desde su propio celular."],
  ["¿Cómo funciona el mes de prueba gratis del menú online?", "Tenés un mes de prueba gratis y no necesitás cargar una tarjeta para comenzar. Si decidís continuar, podés consultar las opciones de pago disponibles."],
  ["¿Tengo que cargar el menú por mi cuenta?", "No. Nosotros nos encargamos de cargar tu menú y te damos soporte por WhatsApp para ayudarte a empezar. Después también podés actualizar productos, fotos y precios desde tu panel."],
  ["¿Puedo cancelar cuando quiera?", "Sí, podés cancelar cuando quieras. Si necesitás ayuda para gestionar la cancelación, contactanos por WhatsApp."],
  ["¿Sirve para restaurantes, pizzerías, hamburgueserías y cafeterías?", "Sí. Se adapta a restaurantes, pizzerías, hamburgueserías, cervecerías, cafeterías, rotiserías, casas de empanadas, bares, heladerías, food trucks y dark kitchens."],
  ["¿Se necesita equipamiento o impresoras especiales para usarlo?", "No. El panel funciona desde celular, tablet o computadora con internet. También podés imprimir comandas en una impresora compatible y configurar el ancho de papel de 58 u 80 mm desde el navegador."],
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
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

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
          aria-controls="mobile-navigation"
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

function Hero({ subscriptionPlans }) {
  const [heroPreviewMode, setHeroPreviewMode] = useState('menu');

  return (
    <section id="inicio" className="hero-section">
      <div className="hero-bg-glow glow-1" aria-hidden="true" />
      <div className="hero-bg-glow glow-2" aria-hidden="true" />

      <div className="ps-shell hero-grid">
        <div className="hero-copy">
          <div className="eyebrow-pill">
            <span className="eyebrow-badge-pulse" />
            <span>MENÚ ONLINE · QR · PEDIDOS PARA GASTRONOMÍA</span>
          </div>

          <h1>
            Tu <em>Menú Online con QR.</em> Pedidos claros, menos ida y vuelta.
          </h1>

          <p className="hero-subheading">
            Tus clientes eligen los productos, arman su pedido y vos lo recibís ordenado por WhatsApp o en la aplicación.
            Con tu logo, tus precios y sin comisión de PedidoSimple por venta.
          </p>

          <div className="hero-buttons">
            <a className="button-primary-hero" href="/crear-comercio">
              <span>Crear mi menú online gratis</span>
              <Arrow />
            </a>
            <a className="button-secondary-hero demo-hero-btn" href="/menu/demo-pedidosimple" target="_blank" rel="noreferrer">
              <span>Ver menú de demostración</span>
              <Arrow />
            </a>
          </div>

          <p className="conversion-price-note">Probalo un mes sin tarjeta. Después, Menú Online desde <strong>{formatPlanPrice(subscriptionPlans?.pedidos?.amount ?? DEFAULT_PLAN_PRICES.pedidos)} ARS/mes</strong>. <a href="#plan">Ver qué incluye</a></p>
          <div className="conversion-service-note"><strong>Nosotros cargamos tu menú.</strong><span> Te damos soporte por WhatsApp y podés cancelar cuando quieras.</span></div>
          <div className="hero-perks-row">
            <span className="hero-perk-item">✓ 1 mes de prueba gratis</span>
            <span className="hero-perk-item">✓ 0% comisión por venta</span>
            <span className="hero-perk-item">✓ Sin descargar apps</span>
            <span className="hero-perk-item">✓ Configuración guiada</span>
          </div>

          <div className="hero-trust-bar">
            <div className="trust-item">
              <ColorfulIcon name="star" size={26} />
              <div>
                <strong>Tu marca</strong>
                <small>Tu logo, tu link y tu QR</small>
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
                <strong>Productos ilimitados</strong>
                <small>Actualizá tu carta cuando quieras</small>
              </div>
            </div>
            <div className="trust-item">
              <ColorfulIcon name="rocket" size={26} />
              <div>
                <strong>Te acompañamos</strong>
                <small>Carga de menú y soporte</small>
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
                <small>Ejemplo de pedido por WhatsApp</small>
                <strong>#148 · Doble Cheese Bacon + Papas ($ 18.500)</strong>
                <span>Av. Rivadavia 1240 · Pago transferencia</span>
              </div>
            </div>

            <div className="floating-bubble kitchen-bubble">
              <div className="floating-bubble-icon">
                <ColorfulIcon name="chef" size={28} />
              </div>
              <div className="floating-bubble-body">
                <small>Pedido en preparación</small>
                <strong>Mesa 3 · 2 burgers en marcha (⏱️ 4 min)</strong>
              </div>
            </div>

            <div className="floating-metric-badge">
              <ColorfulIcon name="qr" size={22} />
              <div>
                <strong>QR</strong>
                <small>Listo para compartir</small>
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
      title: "Creá tu menú online y obtené tu QR",
      desc: "Cargá tus platos, fotos, categorías y precios desde celular o PC. Obtenés tu enlace web propio y un código QR para compartir o imprimir en tu local.",
    },
    {
      step: "02",
      icon: "whatsapp",
      title: "Tu cliente abre el menú y arma su pedido",
      desc: "Escanea el QR o abre tu enlace, elige productos y variantes, y selecciona delivery, retiro o mesa según las opciones de tu comercio.",
    },
    {
      step: "03",
      icon: "chef",
      title: "Recibí el pedido ordenado y despachá sin errores",
      desc: "El pedido queda registrado en PedidoSimple. Si elegís WhatsApp, también se abre el mensaje completo para que el cliente lo envíe; desde el panel podés organizar los estados y el despacho.",
    },
  ];

  return (
    <section id="como-funciona" className="how-it-works-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="rocket" size={18} />
            <span>MENÚ DIGITAL Y GESTIÓN EN UN SOLO LUGAR</span>
          </div>
          <h2>Cómo funciona tu Menú Online en 3 simples pasos</h2>
          <p>Configurá el menú desde el panel y acompañá cada pedido desde el mismo lugar. La guía inicial te ayuda a dejar listo lo esencial.</p>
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
      title: "Tu menú online adaptable y con código QR",
      desc: "Reemplazá las cartas de papel y los PDFs por una carta digital interactiva para celulares y computadoras. Tus clientes pueden navegar categorías, ver fotos, buscar productos y armar su pedido sin descargar ninguna app.",
      bullets: [
        "Diseño adaptable a celular, tablet y computadora",
        "Fotos, promociones y precios visibles en el menú",
        "Buscador en tiempo real por nombre de plato o ingredientes",
        "Horarios del comercio y disponibilidad por producto",
        "Cambios del menú publicados desde el panel"
      ],
      ctaText: "Ver menú de demostración",
      ctaLink: "/menu/demo-pedidosimple",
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
      badge: "Opciones claras para cada plato",
      title: "Personalizá ingredientes, variantes y extras",
      desc: "Dejá que tus clientes elijan opciones, saquen ingredientes o agreguen extras con costo antes de confirmar su pedido.",
      bullets: [
        "Grupos de opciones obligatorias u opcionales",
        "Adicionales con precio que se suma al total",
        "Ingredientes incluidos y opciones para quitar",
        "Notas especiales para la cocina ('Sin cebolla', 'Aderezo aparte')",
        "El pedido muestra las opciones seleccionadas"
      ],
      ctaText: "Probar personalizador",
      ctaLink: "/menu/demo-pedidosimple",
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
      badge: "Pedido con detalle claro",
      title: "Checkout inteligente con pedidos directos por WhatsApp",
      desc: "Tus clientes eligen delivery o retiro, aplican cupones disponibles y preparan un mensaje estructurado. El pedido se registra en tu panel; para recibir también el mensaje, el cliente debe tocar “Enviar” en WhatsApp.",
      bullets: [
        "Selección ágil entre Delivery a domicilio o Retiro en mostrador (Takeaway)",
        "Costos de envío configurables por modalidad y zona",
        "Integración con cupones de descuento y promociones de pago",
        "Mensaje estructurado a WhatsApp con productos, dirección y pago",
        "Medios de pago configurables según las opciones del comercio"
      ],
      ctaText: "Probar el pedido de demostración",
      ctaLink: "/menu/demo-pedidosimple",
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
          caption: "Los mozos cargan comandas desde el celular y las consultan en el plano del salón."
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
      label: "Pedidos y despacho",
      icon: "chef",
      badge: "Cero Papelitos",
      title: "Organizá los pedidos y el despacho desde el panel",
      desc: "Consultá los pedidos en lista o Kanban, seguí sus estados y tiempos, imprimí tickets y mantené coordinadas las tareas de preparación y entrega.",
      bullets: [
        "Vistas de pedidos en lista o Kanban con estados operativos",
        "Aviso sonoro cuando ingresa un nuevo pedido",
        "Tiempo transcurrido visible para cada pedido",
        "Impresión de tickets con ancho configurable de 58 u 80 mm",
        "Informe diario y filtros de pedidos"
      ],
      ctaText: "Crear mi comercio",
      ctaLink: "/crear-comercio",
      isDemo: false,
      views: [
        {
          label: "Pedidos en vista Kanban",
          type: "desktop",
          src: "/screenshots/07b_kanban_pedidos_kds.png",
          alt: "Pedidos de un comercio organizados en vista Kanban",
          caption: "Mové cada pedido por sus estados operativos y consultá su tiempo transcurrido."
        },
        {
          label: "Panel General de Pedidos y Métricas",
          type: "desktop",
          src: "/screenshots/07_panel_pedidos_kds.png",
          alt: "Panel de pedidos y filtros del comercio",
          caption: "Buscá pedidos, revisá sus detalles y accedé a los informes desde el panel."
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
                    <span className="browser-url">pedidosimple.online/{currentTab.id === 'mesas' ? 'panel/mesas' : currentTab.id === 'cocina' ? 'panel/pedidos' : 'menu/demo-pedidosimple'}</span>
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
      title: "Menú digital con tu QR",
      text: "Publicá categorías, fotos, precios, variantes y extras. Compartí el enlace propio o descargá el QR para tu local.",
      chips: ["Link propio", "QR descargable", "Productos y variantes"],
    },
    {
      icon: "whatsapp",
      title: "Pedidos por WhatsApp o en la aplicación",
      text: "En modo WhatsApp, el pedido también se registra en tu panel y se prepara el mensaje con sus datos. El cliente debe tocar “Enviar” para que recibas el mensaje.",
      chips: ["Registro en el panel", "Mensaje con el detalle", "Envío confirmado por el cliente"],
    },
    {
      icon: "chef",
      title: "Panel de pedidos y pedido manual",
      text: "Buscá y editá pedidos, avanzá sus estados, cargá pedidos manuales y consultá el historial desde una vista de lista o Kanban.",
      chips: ["Lista o Kanban", "Edición de pedidos", "Historial"],
    },
    {
      icon: "tables",
      title: "Salón, mesas y mozos",
      text: "En el plan con mesas, armá sectores y planos, gestioná reservas, comandas, cobros y accesos individuales para el equipo. El plano puede seguir usándose sin conexión y sincroniza los cambios al reconectar.",
      chips: ["Planos y sectores", "Reservas", "Modo offline"],
    },
    {
      icon: "delivery",
      title: "Delivery y retiro en el local",
      text: "Configurá modalidades, costos y zonas; asigná repartidores y ofrecé seguimiento por estados en los pedidos gestionados en PedidoSimple.",
      chips: ["Costos y zonas", "Acceso delivery", "Seguimiento para el cliente"],
    },
    {
      icon: "growth",
      title: "Reportes para entender tus ventas",
      text: "Filtrá pedidos por período, entrega, pago y estado. Revisá ventas, ticket promedio, unidades y productos con más o menos movimiento.",
      chips: ["Filtros", "Más vendidos", "Sin movimiento"],
    },
    {
      icon: "money",
      title: "Cupones, promociones y pagos",
      text: "Creá cupones de monto o porcentaje, aplicá promociones y configurá los medios de pago que acepta tu comercio.",
      chips: ["Códigos de descuento", "Efectivo y transferencia", "Pagos configurables"],
    },
    {
      icon: "orders",
      title: "Tickets con la identidad de tu local",
      text: "Personalizá el encabezado, agregá tu logo y un mensaje final, y elegí el ancho de impresión para tus comandas.",
      chips: ["Logo y mensajes", "58 u 80 mm", "Impresión desde el panel"],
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
          <p>Menú, pedidos, delivery y reportes en una sola aplicación; el plan con mesas suma planos, reservas y accesos para mozos. Las funciones pueden variar según el plan.</p>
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
      pain: "Comisiones por pedido que reducen el margen de cada venta",
      solution: "El cliente te paga por los medios que habilites; PedidoSimple no cobra comisión por el pedido",
    },
    {
      pain: "Clientes enojados pidiendo platos o sabores que ya se quedaron sin stock",
      solution: "Pausás o activás productos desde el panel cuando cambia su disponibilidad",
    },
    {
      pain: "Cartas de papel manchadas o PDFs pesados imposibles de leer en el celular",
      solution: "Menú online adaptable al celular, con fotos y actualizado desde el panel",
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
          <h2>Menú online frente a cartas de papel, PDFs y comisiones por pedido</h2>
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
              <h3>Más orden y sin comisión por pedido de PedidoSimple</h3>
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
  const [activeScreen, setActiveScreen] = useState(null);
  const lastFocusRef = useRef(null);
  const dialogRef = useRef(null);

  const screens = [
    {
      src: "/landing-mesas-plano.png",
      title: "Plano visual del salón",
      text: "Ubicá mesas, barras y sectores para que el equipo vea el salón de un vistazo.",
      alt: "Plano interactivo del salón en PedidoSimple",
    },
    {
      src: "/landing-mesas-compacta.png",
      title: "Vista compacta para el servicio",
      text: "Encontrá rápido mesas libres, ocupadas o reservadas y abrí su cuenta.",
      alt: "Vista compacta de mesas y estados de ocupación en PedidoSimple",
    },
    {
      src: "/landing-mesas-reservas.png",
      title: "Reservas organizadas",
      text: "Registrá quién reservó, para cuándo y para cuántas personas.",
      alt: "Formulario de reserva de mesa con datos de cliente y horario",
    },
    {
      src: "/screenshots/08b_comanda_mozo_mobile_detalle.png",
      title: "Comandas desde el celular del mozo",
      text: "El equipo puede consultar la cuenta y cargar pedidos desde el salón.",
      alt: "Vista móvil de una mesa y su comanda desde el usuario mozo",
      device: "phone",
    },
    {
      src: "/screenshots/06b_cobro_mesa_checkout.png",
      title: "Cobro y cierre de cuenta",
      text: "Registrá pagos, descuentos o propina antes de cerrar la mesa.",
      alt: "Panel de cobro y cierre de una mesa",
    },
    {
      src: "/screenshots/12_carteleria_qr_mesa.png",
      title: "Un QR para cada mesa",
      text: "Dejá que tus clientes abran el menú desde su mesa con un código QR.",
      alt: "Cartel de mesa con un código QR para consultar el menú digital",
    },
  ];

  const openScreen = (screen) => {
    lastFocusRef.current = document.activeElement;
    setActiveScreen(screen);
  };

  const closeScreen = useCallback(() => {
    setActiveScreen(null);
    requestAnimationFrame(() => lastFocusRef.current?.focus?.());
  }, []);

  useEffect(() => {
    if (!activeScreen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeScreen();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelector("button:not([disabled])");
      if (!focusable) return;
      event.preventDefault();
      focusable.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeScreen, closeScreen]);

  return (
    <section id="salon-mesas" className="tables-showcase-section">
      <div className="ps-shell">
        <div className="section-title-wrap">
          <div className="eyebrow-pill center">
            <ColorfulIcon name="tables" size={18} />
            <span>MÓDULO DE SALÓN & MESAS</span>
          </div>
          <h2>Control absoluto de tus mesas, mozos y comandas</h2>
          <p>Organizá el salón, tomá comandas y seguí las cuentas desde un solo lugar. Tocá una captura para verla en detalle.</p>
        </div>

        <div className="tables-showcase-grid">
          {screens.map((screen, index) => (
            <article key={screen.src} className={`showcase-card${screen.device === "phone" ? " showcase-card-phone" : ""}`}>
              <div className="showcase-img-wrap">
                <button
                  className={`showcase-image-trigger${screen.device === "phone" ? " showcase-image-trigger-phone" : ""}`}
                  type="button"
                  onClick={() => openScreen(screen)}
                  aria-label={`Ampliar captura: ${screen.title}`}
                >
                  <img src={screen.src} alt={screen.alt} loading="lazy" decoding="async" />
                  <span className="showcase-image-hint" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none"><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M9 9l-5 5m11-5 5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Ver más grande
                  </span>
                </button>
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

        {activeScreen && (
          <div className="showcase-lightbox" onClick={(event) => event.target === event.currentTarget && closeScreen()}>
            <div
              className="showcase-lightbox-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="showcase-lightbox-title"
              ref={dialogRef}
              tabIndex={-1}
            >
              <div className="showcase-lightbox-header">
                <div>
                  <span className="showcase-lightbox-eyebrow">Vista ampliada</span>
                  <h3 id="showcase-lightbox-title">{activeScreen.title}</h3>
                </div>
                <button className="showcase-lightbox-close" type="button" onClick={closeScreen} autoFocus aria-label="Cerrar imagen ampliada">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </button>
              </div>
              <div className={`showcase-lightbox-image${activeScreen.device === "phone" ? " showcase-lightbox-image-phone" : ""}`}>
                <img src={activeScreen.src} alt={activeScreen.alt} decoding="async" />
              </div>
              <p className="showcase-lightbox-caption">{activeScreen.text}</p>
            </div>
          </div>
        )}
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
          <p>Ambos planes incluyen <strong>1 mes de prueba gratis</strong> sin cargar una tarjeta. Los importes se muestran en pesos argentinos (ARS), por mes después de la prueba.</p>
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
              <li><span>✓</span> Productos ilimitados</li>
              <li><span>✓</span> Un QR para acceder a tu menú personalizado con tu logo</li>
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
                    <span className="pricing-popular-badge">PARA SALÓN</span>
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

            <p className="pricing-summary">Para atender el salón, tomar reservas y compartir las cuentas entre el comercio y sus mozos.</p>

            <ul className="pricing-perks">
              <li><span>✓</span> <strong>Todo lo incluido en Menú Online</strong></li>
              <li><span>✓</span> Plano interactivo de mesas, sectores y barra</li>
              <li><span>✓</span> Acceso independiente para mozos desde su celular</li>
              <li><span>✓</span> Cuentas por mesa, comandas y división de pagos</li>
              <li><span>✓</span> Sistema de reservas y control de comensales</li>
              <li><span>✓</span> Soporte directo por WhatsApp</li>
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
            <span>Nosotros cargamos tu menú</span>
          </div>
          <div className="guarantee-item">
            <ColorfulIcon name="whatsapp" size={20} />
            <span>Soporte humano directo por WhatsApp</span>
          </div>
        </div>
        <p className="conversion-plan-help">¿No sabés qué plan elegir? <a href={SUPPORT_URL} target="_blank" rel="noreferrer">Consultanos por WhatsApp</a>. PedidoSimple no cobra comisión por pedido; los medios de pago externos pueden tener cargos propios.</p>
      </div>
    </section>
  );
}

function UseCaseChooser({ subscriptionPlans }) {
  const [selected, setSelected] = useState('whatsapp');
  const options = [
    { id: 'whatsapp', icon: 'whatsapp', label: 'Quiero pedidos por WhatsApp', detail: 'Seguí atendiendo donde ya hablás con tus clientes.', title: 'Tu WhatsApp, con pedidos mejor armados.', text: 'El cliente elige productos y opciones en tu menú. Se abre el mensaje con el detalle y el total para que lo envíe a tu número.', note: 'El pedido también queda registrado en la aplicación. El cliente debe tocar «Enviar» en WhatsApp.', points: ['Menú con fotos, precios y opciones', 'Tu enlace para Instagram y tu QR para el local', 'Productos ilimitados y sin comisión por pedido'], plan: 'pedidos' },
    { id: 'panel', icon: 'orders', label: 'Quiero organizar los pedidos', detail: 'Controlá lo que entra, se prepara y se despacha.', title: 'De recibir el pedido a tenerlo bajo control.', text: 'Recibí los pedidos en el panel, seguí sus estados y organizá el retiro o el delivery desde tu celular o computadora.', note: 'También podés cargar pedidos manuales. La guía inicial te permite elegir cómo querés recibirlos.', points: ['Estados y seguimiento del pedido', 'Asignación a tus repartidores', 'Tickets, promociones y reportes'], plan: 'pedidos' },
    { id: 'salon', icon: 'tables', label: 'Tengo mesas y mozos', detail: 'Conectá la atención del salón con tu menú online.', title: 'El salón y los pedidos, en el mismo lugar.', text: 'Organizá tus sectores, abrí cuentas por mesa y dejá que cada mozo cargue productos desde su celular.', note: 'Incluido en Menú Online + Mesas, junto con todas las funciones del menú y los pedidos.', points: ['Plano del salón y vista compacta', 'Reservas y accesos para mozos', 'Comandas, cuentas y división de pagos'], plan: 'pedidos_mesas' },
  ];
  const current = options.find(option => option.id === selected);
  const amount = subscriptionPlans?.[current.plan]?.amount ?? DEFAULT_PLAN_PRICES[current.plan];
  return <section id="para-tu-local" className="conversion-fit-section" aria-labelledby="conversion-fit-title">
    <div className="ps-shell">
      <div className="section-title-wrap">
        <div className="eyebrow-pill center"><ColorfulIcon name="store" size={18} /><span>EMPEZÁ POR LO QUE NECESITA TU LOCAL</span></div>
        <h2 id="conversion-fit-title">¿Cómo querés trabajar?</h2>
        <p>No necesitás aprender todo de golpe. Elegí tu forma de atender y mirá por dónde empezar.</p>
      </div>
      <div className="conversion-fit-layout">
        <div className="conversion-fit-options" role="group" aria-label="Cómo trabaja tu local">
          {options.map(option => <button key={option.id} type="button" aria-pressed={selected === option.id} aria-controls="conversion-fit-result" onClick={() => { setSelected(option.id); trackAcquisition('landing_use_case', { mode: option.id }); }}>
            <span className="conversion-fit-icon"><ColorfulIcon name={option.icon} size={28} /></span>
            <span><strong>{option.label}</strong><small>{option.detail}</small></span>
            <span className="conversion-fit-check" aria-hidden="true">{selected === option.id ? '✓' : '→'}</span>
          </button>)}
        </div>
        <article id="conversion-fit-result" className="conversion-fit-result" aria-live="polite" aria-atomic="true">
          <span className="conversion-fit-label">{current.plan === 'pedidos' ? 'MENÚ ONLINE' : 'MENÚ ONLINE + MESAS'}</span>
          <h3>{current.title}</h3><p>{current.text}</p>
          <ul>{current.points.map(point => <li key={point}><span aria-hidden="true">✓</span>{point}</li>)}</ul>
          <div className="conversion-fit-next"><a className="button-primary-hero" href={`/crear-comercio?plan=${current.plan}`} data-cta-placement={`selector-${current.id}`}>Probar esta opción gratis <Arrow /></a><span>1 mes sin tarjeta<br />Después {formatPlanPrice(amount)} ARS/mes</span></div>
          <small className="conversion-fit-note">{current.note}</small>
        </article>
      </div>
    </div>
  </section>;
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
            <p>Creá tu cuenta y nosotros cargamos tu menú. Te acompañamos con soporte por WhatsApp para que puedas compartir tu enlace y tu QR. Probalo un mes sin tarjeta y cancelá cuando quieras.</p>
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
    <div className="landing-root" onClick={(event) => {
      const link = event.target.closest("a");
      if (!link) return;
      const href = link.getAttribute("href") || "";
      const placement = link.dataset.ctaPlacement || link.closest("section")?.id || (link.closest("header") ? "header" : link.closest("footer") ? "footer" : "sticky-mobile");
      if (href.startsWith("/crear-comercio")) {
        const plan = new URL(href, window.location.origin).searchParams.get("plan");
        trackAcquisition("registration_cta", { placement, ...(plan ? { plan } : {}) });
      } else if (href.startsWith("/menu/demo-pedidosimple")) trackAcquisition("demo_open", { placement });
      else if (href.startsWith("https://wa.me/")) trackAcquisition("support_cta", { placement });
    }}>
      <Header />
      <main>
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
            <Hero subscriptionPlans={subscriptionPlans} />
            <HowItWorks />
            <UseCaseChooser subscriptionPlans={subscriptionPlans} />
            <MenuInteractiveShowcase />
            <PlansSection subscriptionPlans={subscriptionPlans} />
            <FeatureGrid />
            <ComparisonTable />
            <TablesShowcase />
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
