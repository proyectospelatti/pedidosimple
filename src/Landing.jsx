import { useEffect, useRef, useState } from "react";

const ACCESS_OPTIONS = [
  { label: "Comercio", href: "/login", desc: "Panel principal para pedidos, menu, cobros y equipo." },
  { label: "Delivery", href: "/delivery", desc: "Vista dedicada para repartidores y estado de entregas." },
  { label: "Mozo", href: "/mozo", desc: "Acceso rapido para salon, mesas y comandas." },
];

const FEATURE_BLOCKS = [
  { title: "Pedidos sin intermediarios", desc: "Recibi cada orden en tu panel, cambia estados al instante y manten al cliente informado." },
  { title: "Operacion para salon y delivery", desc: "Mesas, mozos, cocina y repartidores conviven en el mismo flujo, sin saltar entre sistemas." },
  { title: "Listo para trabajar desde el celular", desc: "La experiencia esta pensada para pantallas chicas: botones grandes, lectura clara y accesos directos." },
];

const WORKFLOW_STEPS = [
  { step: "01", title: "Publica tu menu", desc: "Tu comercio comparte una URL simple y tus clientes piden desde cualquier telefono." },
  { step: "02", title: "Coordina el equipo", desc: "Comercio, mozos y delivery entran con accesos distintos y ven solo lo que necesitan." },
  { step: "03", title: "Despacha con claridad", desc: "Cada pedido avanza con estados claros, asignacion y seguimiento." },
];

const ROLE_PANELS = [
  { title: "Comercio", kicker: "Control central", text: "Administra pedidos, cobros, catalogo y usuarios desde un solo panel.", accent: "terracotta" },
  { title: "Delivery", kicker: "Salida ordenada", text: "Ve solo los pedidos asignados, la direccion y el siguiente paso para entregar.", accent: "teal" },
  { title: "Mozo", kicker: "Salon en movimiento", text: "Carga mesas, comandas y cuentas abiertas sin depender del panel administrativo.", accent: "sand" },
];

const PLANS = [
  {
    name: "Plan Pedidos",
    price: "$20.000",
    detail: "por mes",
    description: "Pensado para comercios que quieren vender online y ordenar la operacion de pedidos.",
    items: ["Menu digital", "Panel de pedidos", "Estados y seguimiento", "Accesos de comercio y delivery"],
    accent: "terracotta",
  },
  {
    name: "Plan Pedidos + Mesas",
    price: "$40.000",
    detail: "por mes",
    description: "Para locales con salon que necesitan manejar comandas, mesas abiertas y pedidos en el mismo sistema.",
    items: ["Todo lo del plan Pedidos", "Gestion de mesas", "Acceso para mozos", "Operacion unificada de salon y delivery"],
    accent: "teal",
  },
];

function useRevealOnScroll() {
  useEffect(() => {
    const elements = Array.from(document.querySelectorAll("[data-reveal]"));
    if (!elements.length) return undefined;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
}

function AccessMenu({ className = "", primary = false, onNavigate }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handlePointer(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    }
    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <div ref={wrapperRef} className={`access-menu ${className}`.trim()}>
      <button
        type="button"
        className={`access-trigger${primary ? " access-trigger-primary" : ""}${open ? " is-open" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>Iniciar sesion</span>
        <ChevronDown />
      </button>
      <div className={`access-popover${open ? " is-open" : ""}`} role="menu">
        {ACCESS_OPTIONS.map((option) => (
          <a
            key={option.href}
            href={option.href}
            role="menuitem"
            className="access-option"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
          >
            <span className="access-option-title">{option.label}</span>
            <span className="access-option-desc">{option.desc}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

function Nav() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 18);
    }
    function handleResize() {
      if (window.innerWidth > 920) setMobileOpen(false);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <header className={`topbar${scrolled ? " is-scrolled" : ""}`}>
      <div className="shell topbar-inner">
        <a href="/" className="brand-mark" aria-label="PedidoSimple">
          <LogoMark />
          <span>PedidoSimple</span>
        </a>
        <nav className="desktop-nav" aria-label="Principal">
          <a href="#funciones">Funciones</a>
          <a href="#roles">Accesos</a>
          <a href="#flujo">Flujo</a>
        </nav>
        <div className="desktop-actions">
          <a href="/menu/pizzeria-test-qa" className="ghost-link">Ver demo</a>
          <AccessMenu />
        </div>
        <button
          type="button"
          className={`mobile-toggle${mobileOpen ? " is-open" : ""}`}
          aria-label="Abrir navegacion"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          <span />
          <span />
        </button>
      </div>
      <div className={`mobile-drawer${mobileOpen ? " is-open" : ""}`}>
        <div className="mobile-drawer-inner">
          <a href="#funciones" onClick={() => setMobileOpen(false)}>Funciones</a>
          <a href="#roles" onClick={() => setMobileOpen(false)}>Accesos</a>
          <a href="#flujo" onClick={() => setMobileOpen(false)}>Flujo</a>
          <a href="/menu/pizzeria-test-qa" onClick={() => setMobileOpen(false)}>Ver demo</a>
          <AccessMenu className="mobile-access-menu" primary onNavigate={() => setMobileOpen(false)} />
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero-section">
      <div className="hero-orb hero-orb-left" />
      <div className="hero-orb hero-orb-right" />
      <div className="hero-grid shell">
        <div className="hero-copy" data-reveal>
          <div className="eyebrow">Operacion digital para gastronomia</div>
          <h1>
            Vende, coordina y entrega
            <span>desde una sola pantalla.</span>
          </h1>
          <p className="hero-text">
            PedidoSimple concentra pedidos, salon, delivery y seguimiento en una experiencia clara para
            tu equipo y comoda para tus clientes.
          </p>
          <p className="hero-offer">Pedi una prueba gratis de 1 semana y probalo en tu comercio.</p>
          <a href="https://wa.me/542352487435" target="_blank" rel="noreferrer" className="hero-whatsapp">
            Hablar por WhatsApp ahora
            <small>2352 487435</small>
          </a>
          <div className="hero-actions">
            <AccessMenu primary />
            <a href="/menu/pizzeria-test-qa" className="secondary-button">Recorrer demo</a>
          </div>
          <div className="hero-meta">
            <span>Sin comisiones por pedido</span>
            <span>Roles separados para cada equipo</span>
            <span>Disenado para desktop y mobile</span>
          </div>
        </div>

        <div className="hero-stage" data-reveal>
          <div className="hero-board">
            <div className="board-topline">
              <span className="board-label">Tablero en vivo</span>
              <span className="board-status">Operando ahora</span>
            </div>
            <div className="board-metrics">
              <div><strong>18</strong><span>pedidos activos</span></div>
              <div><strong>06</strong><span>entregas en ruta</span></div>
              <div><strong>04</strong><span>mesas abiertas</span></div>
            </div>
            <div className="order-ribbon">
              <span className="dot terracotta" />
              <div>
                <strong>#2384 Pizza barbacoa</strong>
                <span>Pago aprobado - Preparacion iniciada</span>
              </div>
              <b>14 min</b>
            </div>
            <div className="lane-list">
              <article>
                <header>Comercio</header>
                <p>Toma el pedido, revisa pago y mueve el estado.</p>
              </article>
              <article>
                <header>Mozo</header>
                <p>Gestiona salon, comandas y cuentas abiertas.</p>
              </article>
              <article>
                <header>Delivery</header>
                <p>Recibe solo la entrega asignada y confirma al llegar.</p>
              </article>
            </div>
          </div>
          <div className="hero-ticket">
            <span className="ticket-kicker">Seguimiento cliente</span>
            <strong>Tu pedido ya esta saliendo</strong>
            <p>Estado visible en tiempo real, sin mensajes cruzados ni llamadas.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function SupportStrip() {
  return (
    <section className="support-strip shell" id="funciones">
      <div className="section-heading narrow" data-reveal>
        <span className="section-kicker">Funciones clave</span>
        <h2>Una base operativa simple para el dia a dia del local.</h2>
      </div>
      <div className="feature-lines">
        {FEATURE_BLOCKS.map((feature) => (
          <article key={feature.title} className="feature-line" data-reveal>
            <h3>{feature.title}</h3>
            <p>{feature.desc}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function RolesSection() {
  return (
    <section className="roles-section" id="roles">
      <div className="shell">
        <div className="section-heading" data-reveal>
          <span className="section-kicker">Accesos separados</span>
          <h2>Un inicio de sesion, tres recorridos pensados para cada rol.</h2>
        </div>
        <div className="roles-grid">
          {ROLE_PANELS.map((role) => (
            <article key={role.title} className={`role-panel accent-${role.accent}`} data-reveal>
              <span className="role-kicker">{role.kicker}</span>
              <h3>{role.title}</h3>
              <p>{role.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function WorkflowSection() {
  return (
    <section className="workflow-section" id="flujo">
      <div className="shell workflow-grid">
        <div className="workflow-copy" data-reveal>
          <span className="section-kicker">Flujo de trabajo</span>
          <h2>Del pedido al despacho, con menos ruido y mas claridad.</h2>
          <p>
            Cada paso tiene un responsable visible. Eso reduce errores, acelera la cocina y ordena la
            experiencia del cliente en horarios de mucho movimiento.
          </p>
        </div>
        <div className="workflow-steps">
          {WORKFLOW_STEPS.map((item) => (
            <article key={item.step} className="workflow-step" data-reveal>
              <span className="workflow-index">{item.step}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function PricingSection() {
  return (
    <section className="pricing-section shell">
      <div className="section-heading" data-reveal>
        <span className="section-kicker">Planes</span>
        <h2>Dos opciones simples, segun como trabaja tu local.</h2>
        <p className="pricing-contact">
          Para pedir una prueba gratis de 1 semana o contratar, escribime por WhatsApp al{" "}
          <a href="https://wa.me/542352487435" target="_blank" rel="noreferrer">
            2352 487435
          </a>.
        </p>
      </div>
      <div className="pricing-grid">
        {PLANS.map((plan) => (
          <article key={plan.name} className={`pricing-card accent-${plan.accent}`} data-reveal>
            <span className="pricing-name">{plan.name}</span>
            <div className="pricing-value">
              <strong>{plan.price}</strong>
              <span>{plan.detail}</span>
            </div>
            <p>{plan.description}</p>
            <div className="pricing-items">
              {plan.items.map((item) => (
                <div key={item} className="pricing-item">{item}</div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="final-cta shell">
      <div className="cta-band" data-reveal>
        <div>
          <span className="section-kicker">Listo para probar</span>
          <h2>Activa el acceso que necesitas y empeza a operar mas ordenado.</h2>
          <p className="cta-contact">
            Pedi una prueba gratis de 1 semana o escribime para contratar por WhatsApp al{" "}
            <a href="https://wa.me/542352487435" target="_blank" rel="noreferrer">
              2352 487435
            </a>.
          </p>
        </div>
        <div className="cta-actions">
          <AccessMenu primary />
          <a href="/menu/pizzeria-test-qa" className="ghost-link strong-link">Ver ejemplo real</a>
        </div>
      </div>
    </section>
  );
}

function FloatingWhatsApp() {
  return (
    <a
      href="https://wa.me/542352487435"
      target="_blank"
      rel="noreferrer"
      className="floating-whatsapp"
      aria-label="Contactar por WhatsApp"
    >
      <span className="floating-whatsapp-badge">WhatsApp</span>
      <span className="floating-whatsapp-copy">
        <strong>Contrata o pedi tu prueba</strong>
        <small>2352 487435</small>
      </span>
      <WhatsAppIcon />
    </a>
  );
}

function Footer() {
  return (
    <footer className="landing-footer">
      <div className="shell footer-inner">
        <div className="footer-brand">
          <LogoMark small />
          <div>
            <strong>PedidoSimple</strong>
            <span>Pedidos, mesas y delivery en un mismo sistema.</span>
          </div>
        </div>
        <div className="footer-links">
          <a href="/login">Comercio</a>
          <a href="/delivery">Delivery</a>
          <a href="/mozo">Mozo</a>
        </div>
      </div>
    </footer>
  );
}

export default function Landing() {
  useRevealOnScroll();

  return (
    <div className="landing-shell">
      <style>{`
        :root {
          --landing-bg: #f6efe6;
          --landing-surface: rgba(255, 250, 244, 0.72);
          --landing-ink: #1f1813;
          --landing-muted: #6e6258;
          --landing-border: rgba(70, 52, 37, 0.12);
          --landing-terracotta: #cf6337;
          --landing-terracotta-deep: #a34928;
          --landing-teal: #1d7c72;
          --landing-shadow: 0 24px 80px rgba(75, 47, 30, 0.12);
          --landing-font-display: "Sora", "Trebuchet MS", sans-serif;
          --landing-font-body: "IBM Plex Sans", "Segoe UI", sans-serif;
        }

        html { scroll-behavior: smooth; }
        body { background: var(--landing-bg); }

        .landing-shell {
          color: var(--landing-ink);
          background:
            radial-gradient(circle at top left, rgba(207, 99, 55, 0.14), transparent 30%),
            radial-gradient(circle at right 18%, rgba(29, 124, 114, 0.12), transparent 24%),
            linear-gradient(180deg, #fbf5ee 0%, #f6efe6 42%, #f3eadf 100%);
          font-family: var(--landing-font-body);
          overflow-x: clip;
        }

        .shell {
          width: min(1180px, calc(100% - 32px));
          margin: 0 auto;
        }

        [data-reveal] {
          opacity: 0;
          transform: translateY(26px);
          transition: opacity 0.7s cubic-bezier(.2, .8, .2, 1), transform 0.7s cubic-bezier(.2, .8, .2, 1);
        }

        [data-reveal].is-visible {
          opacity: 1;
          transform: translateY(0);
        }

        .topbar {
          position: sticky;
          top: 0;
          z-index: 50;
          padding: 18px 0;
          transition: padding 0.25s ease;
        }

        .topbar.is-scrolled { padding: 10px 0; }

        .topbar-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 14px 18px;
          background: rgba(255, 248, 242, 0.76);
          border: 1px solid var(--landing-border);
          border-radius: 999px;
          backdrop-filter: blur(18px);
          box-shadow: 0 10px 30px rgba(92, 63, 41, 0.08);
        }

        .brand-mark {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          color: var(--landing-ink);
          text-decoration: none;
          font-family: var(--landing-font-display);
          font-weight: 700;
          letter-spacing: -0.04em;
        }

        .desktop-nav,
        .desktop-actions,
        .footer-links,
        .hero-actions,
        .hero-meta,
        .cta-actions,
        .board-topline,
        .board-metrics,
        .order-ribbon,
        .footer-inner,
        .feature-line,
        .workflow-step,
        .mobile-drawer-inner {
          display: flex;
          align-items: center;
        }

        .desktop-nav { gap: 26px; }

        .desktop-nav a,
        .ghost-link,
        .footer-links a,
        .mobile-drawer-inner a {
          color: var(--landing-muted);
          text-decoration: none;
          font-weight: 600;
          transition: color 0.2s ease;
        }

        .desktop-nav a:hover,
        .ghost-link:hover,
        .footer-links a:hover,
        .mobile-drawer-inner a:hover {
          color: var(--landing-ink);
        }

        .desktop-actions { gap: 14px; }
        .strong-link { font-weight: 700; }

        .mobile-toggle {
          display: none;
          width: 48px;
          height: 48px;
          border: 1px solid var(--landing-border);
          background: rgba(255, 255, 255, 0.64);
          border-radius: 50%;
          align-items: center;
          justify-content: center;
          gap: 5px;
          flex-direction: column;
          cursor: pointer;
        }

        .mobile-toggle span {
          width: 18px;
          height: 2px;
          border-radius: 999px;
          background: var(--landing-ink);
          transition: transform 0.2s ease;
        }

        .mobile-toggle.is-open span:first-child { transform: translateY(3.5px) rotate(45deg); }
        .mobile-toggle.is-open span:last-child { transform: translateY(-3.5px) rotate(-45deg); }

        .mobile-drawer {
          display: none;
          width: min(1180px, calc(100% - 32px));
          margin: 10px auto 0;
          overflow: hidden;
          max-height: 0;
          transition: max-height 0.28s ease;
        }

        .mobile-drawer.is-open {
          max-height: 920px;
          overflow: visible;
        }

        .mobile-drawer-inner {
          flex-direction: column;
          align-items: stretch;
          gap: 12px;
          padding: 20px;
          background: rgba(255, 248, 242, 0.96);
          border: 1px solid var(--landing-border);
          border-radius: 28px;
          box-shadow: var(--landing-shadow);
        }

        .mobile-access-menu,
        .mobile-access-menu .access-trigger,
        .mobile-access-menu .access-popover {
          width: 100%;
        }

        .mobile-access-menu .access-popover {
          position: static;
          margin-top: 10px;
          min-width: 0;
          max-height: 0;
          padding: 0;
          border-width: 0;
          overflow: hidden;
          opacity: 1;
          pointer-events: none;
          transform: none;
          box-shadow: none;
          background: transparent;
          transition: max-height 0.22s ease, padding 0.22s ease, border-width 0.22s ease;
        }

        .mobile-access-menu .access-popover.is-open {
          max-height: 320px;
          padding: 10px;
          border-width: 1px;
          pointer-events: auto;
          background: rgba(255, 251, 247, 0.98);
          box-shadow: var(--landing-shadow);
        }

        .access-menu { position: relative; }

        .access-trigger,
        .secondary-button {
          border: 0;
          border-radius: 999px;
          min-height: 52px;
          padding: 0 22px;
          font: inherit;
          font-weight: 700;
          cursor: pointer;
          text-decoration: none;
          transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, color 0.18s ease;
        }

        .access-trigger {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          background: rgba(255, 255, 255, 0.78);
          color: var(--landing-ink);
          border: 1px solid rgba(90, 64, 47, 0.11);
          box-shadow: 0 10px 24px rgba(91, 61, 38, 0.08);
        }

        .access-trigger:hover,
        .secondary-button:hover {
          transform: translateY(-1px);
        }

        .access-trigger-primary {
          background: linear-gradient(135deg, var(--landing-terracotta) 0%, #da7f49 100%);
          color: #fff8f1;
          box-shadow: 0 18px 34px rgba(207, 99, 55, 0.28);
        }

        .access-trigger svg { transition: transform 0.2s ease; }
        .access-trigger.is-open svg { transform: rotate(180deg); }

        .access-popover {
          position: absolute;
          top: calc(100% + 12px);
          right: 0;
          min-width: 290px;
          padding: 10px;
          background: rgba(255, 251, 247, 0.98);
          border: 1px solid rgba(89, 64, 46, 0.14);
          border-radius: 22px;
          box-shadow: var(--landing-shadow);
          opacity: 0;
          pointer-events: none;
          transform: translateY(8px) scale(0.98);
          transition: opacity 0.18s ease, transform 0.18s ease;
        }

        .access-popover.is-open {
          opacity: 1;
          pointer-events: auto;
          transform: translateY(0) scale(1);
        }

        .access-option {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 14px 14px 14px 16px;
          border-radius: 16px;
          color: var(--landing-ink);
          text-decoration: none;
          transition: background 0.18s ease;
        }

        .access-option:hover { background: rgba(207, 99, 55, 0.08); }
        .access-option-title { font-weight: 700; }
        .access-option-desc { font-size: 0.93rem; line-height: 1.45; color: var(--landing-muted); }

        .hero-section {
          position: relative;
          padding: calc(5.6rem + 4vw) 0 5.4rem;
          min-height: calc(100svh - 72px);
        }

        .hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
          gap: clamp(28px, 5vw, 72px);
          align-items: center;
        }

        .hero-copy {
          position: relative;
          z-index: 1;
        }

        .eyebrow,
        .section-kicker,
        .ticket-kicker,
        .role-kicker {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 0.76rem;
          font-weight: 800;
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }

        .eyebrow,
        .section-kicker {
          color: var(--landing-terracotta-deep);
        }

        .hero-copy h1,
        .section-heading h2,
        .workflow-copy h2,
        .cta-band h2 {
          margin: 18px 0 0;
          font-family: var(--landing-font-display);
          font-size: clamp(2.75rem, 5.8vw, 5.4rem);
          line-height: 0.98;
          letter-spacing: -0.06em;
        }

        .hero-copy h1 span {
          display: block;
          margin-top: 12px;
          color: var(--landing-terracotta);
        }

        .hero-text,
        .hero-offer,
        .workflow-copy p,
        .feature-line p,
        .workflow-step p,
        .role-panel p,
        .hero-ticket p {
          color: var(--landing-muted);
          line-height: 1.7;
        }

        .hero-text {
          max-width: 560px;
          font-size: 1.08rem;
          margin: 24px 0 0;
        }

        .hero-offer {
          margin: 14px 0 0;
          font-weight: 700;
          color: var(--landing-terracotta-deep);
        }

        .hero-whatsapp {
          display: inline-flex;
          flex-direction: column;
          gap: 2px;
          margin-top: 18px;
          padding: 14px 18px;
          border-radius: 20px;
          text-decoration: none;
          background: rgba(29, 124, 114, 0.1);
          border: 1px solid rgba(29, 124, 114, 0.18);
          color: var(--landing-teal);
          box-shadow: 0 14px 28px rgba(29, 124, 114, 0.12);
        }

        .hero-whatsapp:hover {
          transform: translateY(-1px);
        }

        .hero-whatsapp small {
          color: var(--landing-muted);
          font-size: 0.9rem;
          font-weight: 700;
        }

        .hero-actions {
          gap: 14px;
          flex-wrap: wrap;
          margin-top: 32px;
        }

        .secondary-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.46);
          color: var(--landing-ink);
          border: 1px solid rgba(90, 64, 47, 0.11);
          box-shadow: 0 10px 24px rgba(91, 61, 38, 0.05);
        }

        .hero-meta {
          gap: 12px;
          flex-wrap: wrap;
          margin-top: 24px;
        }

        .hero-meta span {
          padding: 8px 14px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.52);
          border: 1px solid rgba(90, 64, 47, 0.1);
          color: var(--landing-muted);
          font-size: 0.93rem;
        }

        .hero-stage {
          position: relative;
          min-height: 520px;
        }

        .hero-board,
        .hero-ticket,
        .feature-line,
        .role-panel,
        .workflow-step,
        .cta-band {
          background: var(--landing-surface);
          border: 1px solid var(--landing-border);
          backdrop-filter: blur(18px);
          box-shadow: var(--landing-shadow);
        }

        .hero-board {
          position: relative;
          border-radius: 32px;
          padding: 26px;
          min-height: 420px;
        }

        .hero-ticket {
          position: absolute;
          left: -18px;
          bottom: 12px;
          width: min(280px, 72%);
          border-radius: 26px;
          padding: 20px 20px 22px;
        }

        .ticket-kicker { color: var(--landing-teal); }

        .hero-ticket strong {
          display: block;
          margin-top: 12px;
          font-size: 1.2rem;
          font-family: var(--landing-font-display);
        }

        .board-topline,
        .board-metrics,
        .order-ribbon,
        .footer-inner {
          justify-content: space-between;
        }

        .board-label,
        .board-status,
        .board-metrics span,
        .order-ribbon span {
          color: var(--landing-muted);
        }

        .board-label,
        .board-status {
          font-size: 0.95rem;
          font-weight: 700;
        }

        .board-status { color: var(--landing-teal); }

        .board-metrics {
          gap: 12px;
          margin-top: 22px;
        }

        .board-metrics > div {
          flex: 1;
          padding: 18px;
          border-radius: 24px;
          background: rgba(255, 255, 255, 0.58);
          border: 1px solid rgba(90, 64, 47, 0.09);
        }

        .board-metrics strong {
          display: block;
          font-family: var(--landing-font-display);
          font-size: 2rem;
          line-height: 1;
        }

        .board-metrics span {
          display: block;
          margin-top: 8px;
          font-size: 0.9rem;
        }

        .order-ribbon {
          gap: 14px;
          margin-top: 18px;
          padding: 16px 18px;
          border-radius: 24px;
          background: linear-gradient(135deg, rgba(207, 99, 55, 0.12), rgba(255, 255, 255, 0.4));
          border: 1px solid rgba(207, 99, 55, 0.14);
        }

        .dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          flex: 0 0 12px;
        }

        .dot.terracotta {
          background: var(--landing-terracotta);
          box-shadow: 0 0 0 6px rgba(207, 99, 55, 0.12);
        }

        .order-ribbon div { flex: 1; }

        .order-ribbon strong,
        .workflow-step h3,
        .feature-line h3,
        .role-panel h3 {
          display: block;
          font-size: 1.08rem;
          line-height: 1.3;
        }

        .order-ribbon span {
          display: block;
          margin-top: 4px;
          font-size: 0.92rem;
        }

        .order-ribbon b {
          font-size: 1rem;
          font-weight: 800;
        }

        .lane-list {
          display: grid;
          gap: 12px;
          margin-top: 18px;
        }

        .lane-list article {
          padding: 16px 18px;
          border-radius: 22px;
          background: rgba(255, 255, 255, 0.48);
          border: 1px solid rgba(90, 64, 47, 0.08);
        }

        .lane-list header {
          font-weight: 800;
          margin-bottom: 6px;
        }

        .lane-list p {
          margin: 0;
          color: var(--landing-muted);
          line-height: 1.6;
        }

        .hero-orb {
          position: absolute;
          border-radius: 999px;
          pointer-events: none;
          filter: blur(30px);
          animation: floatOrb 7s ease-in-out infinite alternate;
        }

        .hero-orb-left {
          top: 8%;
          left: -120px;
          width: 320px;
          height: 320px;
          background: rgba(207, 99, 55, 0.16);
        }

        .hero-orb-right {
          right: -100px;
          bottom: 8%;
          width: 280px;
          height: 280px;
          background: rgba(29, 124, 114, 0.16);
          animation-delay: 1.2s;
        }

        .support-strip,
        .final-cta {
          padding: 36px 0 90px;
        }

        .section-heading {
          max-width: 740px;
          margin-bottom: 34px;
        }

        .section-heading.narrow { max-width: 620px; }

        .section-heading h2,
        .workflow-copy h2,
        .cta-band h2 {
          font-size: clamp(2rem, 3.6vw, 3.4rem);
        }

        .pricing-contact,
        .cta-contact {
          margin: 18px 0 0;
          color: var(--landing-muted);
          line-height: 1.7;
        }

        .pricing-contact a,
        .cta-contact a {
          color: var(--landing-terracotta-deep);
          font-weight: 700;
          text-decoration: none;
        }

        .pricing-contact a:hover,
        .cta-contact a:hover {
          text-decoration: underline;
        }

        .feature-lines,
        .workflow-steps {
          display: grid;
          gap: 14px;
        }

        .feature-line {
          justify-content: space-between;
          gap: 24px;
          padding: 24px 26px;
          border-radius: 26px;
        }

        .feature-line h3,
        .role-panel h3,
        .workflow-step h3 {
          margin: 0;
          font-family: var(--landing-font-display);
          letter-spacing: -0.03em;
        }

        .feature-line p {
          max-width: 520px;
          margin: 0;
        }

        .roles-section,
        .workflow-section,
        .pricing-section {
          padding: 90px 0;
        }

        .roles-section {
          background: linear-gradient(180deg, rgba(255, 248, 242, 0.35) 0%, rgba(246, 238, 229, 0.82) 100%);
          border-top: 1px solid rgba(70, 52, 37, 0.08);
          border-bottom: 1px solid rgba(70, 52, 37, 0.08);
        }

        .roles-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
        }

        .role-panel {
          padding: 28px;
          border-radius: 28px;
          min-height: 240px;
        }

        .role-kicker { margin-bottom: 16px; }
        .accent-terracotta .role-kicker { color: var(--landing-terracotta); }
        .accent-teal .role-kicker { color: var(--landing-teal); }
        .accent-sand .role-kicker { color: #9a6f1d; }
        .role-panel p { margin: 18px 0 0; }

        .workflow-grid {
          display: grid;
          grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
          gap: 30px;
          align-items: start;
        }

        .workflow-copy p {
          margin: 22px 0 0;
          max-width: 520px;
        }

        .workflow-step {
          gap: 20px;
          align-items: flex-start;
          padding: 22px 24px;
          border-radius: 26px;
        }

        .workflow-index {
          flex: 0 0 auto;
          width: 56px;
          height: 56px;
          border-radius: 18px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-family: var(--landing-font-display);
          font-size: 1.15rem;
          font-weight: 800;
          color: var(--landing-terracotta-deep);
          background: rgba(207, 99, 55, 0.12);
        }

        .workflow-step p { margin: 10px 0 0; }

        .pricing-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .pricing-card {
          padding: 30px;
          border-radius: 30px;
          background: var(--landing-surface);
          border: 1px solid var(--landing-border);
          box-shadow: var(--landing-shadow);
        }

        .pricing-name {
          display: inline-flex;
          align-items: center;
          font-size: 0.82rem;
          font-weight: 800;
          letter-spacing: 0.14em;
          text-transform: uppercase;
        }

        .pricing-card.accent-terracotta .pricing-name {
          color: var(--landing-terracotta-deep);
        }

        .pricing-card.accent-teal .pricing-name {
          color: var(--landing-teal);
        }

        .pricing-value {
          display: flex;
          align-items: flex-end;
          gap: 10px;
          margin-top: 20px;
        }

        .pricing-value strong {
          font-family: var(--landing-font-display);
          font-size: clamp(2.5rem, 4vw, 3.5rem);
          line-height: 0.95;
          letter-spacing: -0.06em;
        }

        .pricing-value span {
          padding-bottom: 8px;
          color: var(--landing-muted);
          font-weight: 600;
        }

        .pricing-card p {
          margin: 18px 0 0;
          color: var(--landing-muted);
          line-height: 1.7;
        }

        .pricing-items {
          display: grid;
          gap: 10px;
          margin-top: 22px;
        }

        .pricing-item {
          padding: 12px 14px;
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.46);
          border: 1px solid rgba(90, 64, 47, 0.09);
          font-weight: 600;
          color: var(--landing-ink);
        }

        .cta-band {
          display: flex;
          justify-content: space-between;
          gap: 28px;
          padding: 30px 34px;
          border-radius: 34px;
        }

        .cta-actions {
          gap: 14px;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        .landing-footer { padding: 0 0 42px; }

        .floating-whatsapp {
          position: fixed;
          right: 18px;
          bottom: 18px;
          z-index: 70;
          display: inline-flex;
          align-items: center;
          gap: 12px;
          padding: 14px 16px 14px 14px;
          border-radius: 22px;
          background: linear-gradient(135deg, #1faa79 0%, #128c7e 100%);
          color: #f6fffb;
          text-decoration: none;
          box-shadow: 0 24px 40px rgba(18, 140, 126, 0.28);
          max-width: min(320px, calc(100vw - 28px));
        }

        .floating-whatsapp:hover {
          transform: translateY(-1px);
        }

        .floating-whatsapp-badge {
          position: absolute;
          top: -10px;
          left: 16px;
          padding: 4px 10px;
          border-radius: 999px;
          background: #f4fff9;
          color: #128c7e;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .floating-whatsapp-copy {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding-top: 6px;
        }

        .floating-whatsapp-copy strong {
          font-size: 0.96rem;
          line-height: 1.2;
        }

        .floating-whatsapp-copy small {
          font-size: 0.86rem;
          color: rgba(246, 255, 251, 0.88);
        }

        .footer-inner {
          gap: 18px;
          padding-top: 24px;
          border-top: 1px solid rgba(70, 52, 37, 0.1);
        }

        .footer-brand {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .footer-brand strong {
          display: block;
          font-family: var(--landing-font-display);
        }

        .footer-brand span {
          display: block;
          margin-top: 4px;
          color: var(--landing-muted);
        }

        .footer-links {
          gap: 20px;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        @keyframes floatOrb {
          from { transform: translate3d(0, 0, 0) scale(1); }
          to { transform: translate3d(18px, -22px, 0) scale(1.06); }
        }

        @media (max-width: 920px) {
          .desktop-nav,
          .desktop-actions {
            display: none;
          }

          .mobile-toggle,
          .mobile-drawer {
            display: flex;
          }

          .topbar-inner { border-radius: 26px; }

          .hero-grid,
          .workflow-grid,
          .roles-grid,
          .pricing-grid {
            grid-template-columns: 1fr;
          }

          .hero-stage {
            min-height: auto;
            padding-bottom: 148px;
          }

          .hero-ticket {
            left: 12px;
            bottom: 0;
          }

          .feature-line,
          .cta-band {
            flex-direction: column;
            align-items: flex-start;
          }

          .cta-actions { justify-content: flex-start; }
        }

        @media (max-width: 640px) {
          .shell { width: min(100% - 20px, 1180px); }
          .topbar { padding-top: 12px; }
          .topbar-inner { padding: 12px 14px; }
          .brand-mark span { font-size: 1rem; }

          .hero-section {
            padding-top: 5rem;
            padding-bottom: 4rem;
          }

          .hero-copy h1 { font-size: clamp(2.35rem, 12vw, 3.5rem); }

          .hero-actions,
          .cta-actions {
            width: 100%;
          }

          .hero-actions > *,
          .cta-actions > * {
            width: 100%;
          }

          .hero-whatsapp {
            display: flex;
            width: 100%;
            box-sizing: border-box;
          }

          .access-trigger,
          .secondary-button {
            width: 100%;
          }

          .access-popover {
            left: 0;
            right: 0;
            min-width: 0;
          }

          .hero-board {
            padding: 20px;
            border-radius: 26px;
          }

          .board-metrics { display: grid; grid-template-columns: 1fr; }
          .order-ribbon { align-items: flex-start; }

          .hero-ticket {
            position: static;
            width: 100%;
            margin-top: 14px;
          }

          .support-strip,
          .roles-section,
          .workflow-section,
          .final-cta {
            padding-top: 28px;
            padding-bottom: 72px;
          }

          .feature-line,
          .role-panel,
          .workflow-step,
          .cta-band {
            border-radius: 24px;
            padding: 22px;
          }

          .footer-inner {
            flex-direction: column;
            align-items: flex-start;
          }

          .footer-links { justify-content: flex-start; }

          .floating-whatsapp {
            right: 12px;
            left: 12px;
            bottom: 12px;
            max-width: none;
          }
        }
      `}</style>
      <Nav />
      <Hero />
      <SupportStrip />
      <RolesSection />
      <WorkflowSection />
      <PricingSection />
      <FinalCta />
      <FloatingWhatsApp />
      <Footer />
    </div>
  );
}

function ChevronDown() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LogoMark({ small = false }) {
  const size = small ? 28 : 34;
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none" aria-hidden="true">
      <rect width="34" height="34" rx="11" fill="url(#pedido-simple-gradient)" />
      <path d="M10 11.5h14M10 17h11M10 22.5h9" stroke="#FFF7F2" strokeWidth="2.4" strokeLinecap="round" />
      <defs>
        <linearGradient id="pedido-simple-gradient" x1="3" y1="4" x2="31" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D96A38" />
          <stop offset="1" stopColor="#1D7C72" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 11.7c0 4.6-3.7 8.3-8.3 8.3-1.5 0-2.9-.4-4.1-1.1L4 20l1.2-3.5A8.3 8.3 0 1 1 20 11.7Z"
        fill="currentColor"
        opacity="0.18"
      />
      <path
        d="M17.4 14.3c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1-.1.2-.6.8-.7 1-.1.1-.3.1-.5 0-.2-.1-.9-.3-1.7-1-.6-.5-1-1.1-1.2-1.3-.1-.2 0-.3.1-.5.1-.1.2-.3.4-.4.1-.1.1-.2.2-.4.1-.1 0-.3 0-.4 0-.1-.5-1.3-.7-1.7-.2-.4-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.3c.1.1 1.5 2.4 3.8 3.3 2.2.9 2.2.6 2.6.5.4-.1 1.4-.6 1.6-1.2.2-.6.2-1 .1-1.1-.1-.1-.2-.1-.5-.3Z"
        fill="currentColor"
      />
    </svg>
  );
}
