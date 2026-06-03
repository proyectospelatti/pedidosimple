import { useEffect, useRef, useState } from "react";

const ACCESS_OPTIONS = [
  { label: "Comercio", href: "/login", desc: "Panel principal para pedidos, menu, cobros y equipo." },
  { label: "Delivery", href: "/delivery", desc: "Vista dedicada para repartidores y estado de entregas." },
  { label: "Mozo", href: "/mozo", desc: "Acceso rapido para salon, mesas y comandas." },
];

const FEATURE_BLOCKS = [
  { title: "Pedidos sin intermediarios", desc: "Cada orden llega al panel del comercio, con estados claros y seguimiento para el cliente." },
  { title: "Salon y delivery en el mismo circuito", desc: "Mesas, mozos, cocina y repartidores trabajan con accesos separados sobre la misma operacion." },
  { title: "Hecho para horas pico", desc: "Botones grandes, lectura rapida, filtros utiles y acciones pensadas para operar desde celular o PC." },
];

const IMPACT_METRICS = [
  { value: "0%", label: "comision por pedido" },
  { value: "3", label: "accesos separados" },
  { value: "7 dias", label: "prueba gratis" },
];

const VISUAL_STORIES = [
  {
    image: "/landing-kitchen.jpg",
    label: "Cocina",
    title: "Pedidos claros cuando hay movimiento",
    desc: "El equipo ve que preparar, en que estado esta cada orden y que falta para despachar.",
  },
  {
    image: "/landing-delivery.jpg",
    label: "Delivery",
    title: "Repartidores con foco en entregar",
    desc: "Cada delivery entra a su vista, revisa direccion y confirma avances sin tocar el panel principal.",
  },
  {
    image: "/landing-pizza.jpg",
    label: "Menu digital",
    title: "Una experiencia simple para el cliente",
    desc: "Tus clientes piden desde el link, eligen productos y siguen el estado desde el celular.",
  },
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
    price: "$25.000",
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
        </a>
        <nav className="desktop-nav" aria-label="Principal">
          <a href="#funciones">Funciones</a>
          <a href="#roles">Accesos</a>
          <a href="#flujo">Flujo</a>
        </nav>
        <div className="desktop-actions">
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
          <AccessMenu className="mobile-access-menu" primary onNavigate={() => setMobileOpen(false)} />
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero-section">
      <div className="hero-grid shell">
        <div className="hero-copy" data-reveal>
          <div className="eyebrow">Sistema para gastronomia</div>
          <h1>
            PedidoSimple
            <span>Pedidos, mesas y delivery bajo control.</span>
          </h1>
          <p className="hero-text">
            Vende por menu digital, ordena el salon y coordina repartidores desde una pantalla clara,
            sin comisiones por pedido y sin depender de apps de terceros.
          </p>
          <p className="hero-offer">Pedi una prueba gratis de 1 semana y probalo en tu comercio.</p>
          <a href="https://wa.me/542352487435" target="_blank" rel="noreferrer" className="hero-whatsapp">
            Hablar por WhatsApp ahora
            <small>2352 487435</small>
          </a>
          <div className="hero-actions">
            <AccessMenu primary />
          </div>
          <div className="hero-meta">
            {IMPACT_METRICS.map((item) => (
              <span key={item.label}>
                <strong>{item.value}</strong>
                {item.label}
              </span>
            ))}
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
          <div className="hero-phone">
            <span>Vista cliente</span>
            <strong>#2384</strong>
            <p>Preparando</p>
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

function VisualProofSection() {
  return (
    <section className="visual-proof-section">
      <div className="shell">
        <div className="section-heading" data-reveal>
          <span className="section-kicker">Operacion real</span>
          <h2>PedidoSimple acompana lo que pasa en cocina, mostrador y reparto.</h2>
        </div>
        <div className="visual-proof-grid">
          {VISUAL_STORIES.map((item) => (
            <article key={item.title} className="visual-card" data-reveal>
              <img src={item.image} alt={item.title} loading="lazy" />
              <div className="visual-card-copy">
                <span>{item.label}</span>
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
          <span>Pedidos, mesas y delivery en un mismo sistema.</span>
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
          --landing-bg: #f7f9f6;
          --landing-surface: rgba(255, 255, 252, 0.86);
          --landing-ink: #161b1a;
          --landing-muted: #5f6a66;
          --landing-border: rgba(24, 32, 30, 0.12);
          --landing-terracotta: #c45b32;
          --landing-terracotta-deep: #934324;
          --landing-teal: #12766f;
          --landing-blue: #245b9d;
          --landing-shadow: 0 18px 54px rgba(30, 44, 41, 0.10);
          --landing-font-display: "Sora", "Trebuchet MS", sans-serif;
          --landing-font-body: "IBM Plex Sans", "Segoe UI", sans-serif;
        }

        html { scroll-behavior: smooth; }
        body { background: var(--landing-bg); }

        .landing-shell {
          color: var(--landing-ink);
          background:
            linear-gradient(135deg, rgba(36, 91, 157, 0.08) 0%, transparent 34%),
            linear-gradient(180deg, #fbfdf8 0%, #f7f9f6 46%, #eef5f1 100%);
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
          background: rgba(255, 255, 252, 0.84);
          border: 1px solid var(--landing-border);
          border-radius: 8px;
          backdrop-filter: blur(18px);
          box-shadow: 0 10px 30px rgba(92, 63, 41, 0.08);
        }

        .brand-mark {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          color: var(--landing-ink);
          text-decoration: none;
          font-family: var(--landing-font-display);
          font-weight: 700;
          letter-spacing: -0.04em;
        }

        .logo-lockup {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }

        .logo-icon {
          width: 38px;
          height: 38px;
          object-fit: contain;
          display: block;
        }

        .logo-wordmark {
          width: 142px;
          height: auto;
          object-fit: contain;
          display: block;
        }

        .logo-lockup.is-small .logo-icon {
          width: 30px;
          height: 30px;
        }

        .logo-lockup.is-small .logo-wordmark {
          width: 118px;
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
          background: rgba(255, 255, 252, 0.98);
          border: 1px solid var(--landing-border);
          border-radius: 8px;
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
          border-radius: 8px;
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
          background: rgba(255, 255, 252, 0.88);
          color: var(--landing-ink);
          border: 1px solid rgba(90, 64, 47, 0.11);
          box-shadow: 0 10px 24px rgba(91, 61, 38, 0.08);
        }

        .access-trigger:hover,
        .secondary-button:hover {
          transform: translateY(-1px);
        }

        .access-trigger-primary {
          background: linear-gradient(135deg, var(--landing-teal) 0%, #179b8e 100%);
          color: #fff8f1;
          box-shadow: 0 18px 34px rgba(18, 118, 111, 0.24);
        }

        .access-trigger svg { transition: transform 0.2s ease; }
        .access-trigger.is-open svg { transform: rotate(180deg); }

        .access-popover {
          position: absolute;
          top: calc(100% + 12px);
          right: 0;
          min-width: 290px;
          padding: 10px;
          background: rgba(255, 255, 252, 0.98);
          border: 1px solid rgba(89, 64, 46, 0.14);
          border-radius: 8px;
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
          border-radius: 8px;
          color: var(--landing-ink);
          text-decoration: none;
          transition: background 0.18s ease;
        }

        .access-option:hover { background: rgba(18, 118, 111, 0.08); }
        .access-option-title { font-weight: 700; }
        .access-option-desc { font-size: 0.93rem; line-height: 1.45; color: var(--landing-muted); }

        .hero-section {
          position: relative;
          padding: calc(5.2rem + 3vw) 0 5.4rem;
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
          color: var(--landing-blue);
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
          color: var(--landing-teal);
        }

        .hero-whatsapp {
          display: inline-flex;
          flex-direction: column;
          gap: 2px;
          margin-top: 18px;
          padding: 14px 18px;
          border-radius: 8px;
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
          background: rgba(255, 255, 252, 0.74);
          color: var(--landing-ink);
          border: 1px solid rgba(90, 64, 47, 0.11);
          box-shadow: 0 10px 24px rgba(91, 61, 38, 0.05);
        }

        .hero-meta {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
          margin-top: 28px;
        }

        .hero-meta span {
          display: grid;
          gap: 4px;
          min-height: 74px;
          align-content: center;
          padding: 12px 14px;
          border-radius: 8px;
          background: rgba(255, 255, 252, 0.82);
          border: 1px solid var(--landing-border);
          color: var(--landing-muted);
          font-size: 0.93rem;
        }

        .hero-meta strong {
          display: block;
          color: var(--landing-ink);
          font-family: var(--landing-font-display);
          font-size: 1.45rem;
          line-height: 1;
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
          border-radius: 8px;
          padding: 26px;
          min-height: 420px;
          overflow: hidden;
        }

        .hero-board::before {
          content: "";
          position: absolute;
          inset: 0;
          background:
            linear-gradient(120deg, rgba(255,255,252,0.92), rgba(255,255,252,0.78)),
            url("/landing-kitchen.jpg") center/cover;
          opacity: 0.42;
        }

        .hero-board > * {
          position: relative;
          z-index: 1;
        }

        .hero-ticket {
          position: absolute;
          left: -18px;
          bottom: 12px;
          width: min(280px, 72%);
          border-radius: 8px;
          padding: 20px 20px 22px;
        }

        .hero-phone {
          position: absolute;
          right: -8px;
          top: 60px;
          width: 132px;
          min-height: 176px;
          padding: 16px 14px;
          border-radius: 8px;
          background: #12211f;
          color: #effff9;
          box-shadow: 0 18px 48px rgba(18, 33, 31, 0.20);
          border: 1px solid rgba(255,255,255,0.08);
        }

        .hero-phone span {
          color: rgba(239,255,249,0.72);
          font-size: 0.76rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .hero-phone strong {
          display: block;
          margin-top: 18px;
          font-family: var(--landing-font-display);
          font-size: 1.5rem;
        }

        .hero-phone p {
          display: inline-flex;
          margin: 16px 0 0;
          padding: 7px 9px;
          border-radius: 8px;
          background: rgba(24, 178, 141, 0.18);
          color: #8ff2d7;
          font-weight: 800;
          font-size: 0.86rem;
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
          border-radius: 8px;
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
          border-radius: 8px;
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
          border-radius: 8px;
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

        .support-strip,
        .final-cta {
          padding: 36px 0 90px;
        }

        .visual-proof-section {
          padding: 90px 0;
          background:
            linear-gradient(180deg, rgba(255,255,252,0.28), rgba(232,242,239,0.72));
          border-top: 1px solid rgba(24, 32, 30, 0.08);
          border-bottom: 1px solid rgba(24, 32, 30, 0.08);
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

        .visual-proof-grid {
          display: grid;
          grid-template-columns: 1.1fr 0.9fr 0.9fr;
          gap: 16px;
          align-items: stretch;
        }

        .visual-card {
          position: relative;
          min-height: 360px;
          overflow: hidden;
          border-radius: 8px;
          border: 1px solid rgba(24, 32, 30, 0.12);
          box-shadow: var(--landing-shadow);
          background: #111;
        }

        .visual-card:first-child {
          min-height: 430px;
        }

        .visual-card img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transform: scale(1.01);
        }

        .visual-card::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(10, 16, 15, 0.10) 0%, rgba(10, 16, 15, 0.78) 100%);
        }

        .visual-card-copy {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 1;
          padding: 24px;
          color: #fff;
        }

        .visual-card-copy span {
          display: inline-flex;
          padding: 6px 9px;
          border-radius: 8px;
          background: rgba(255,255,255,0.16);
          border: 1px solid rgba(255,255,255,0.22);
          font-size: 0.75rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }

        .visual-card-copy h3 {
          margin: 14px 0 0;
          max-width: 360px;
          font-family: var(--landing-font-display);
          font-size: clamp(1.35rem, 2.3vw, 2rem);
          line-height: 1.08;
          letter-spacing: -0.03em;
        }

        .visual-card-copy p {
          max-width: 390px;
          margin: 12px 0 0;
          color: rgba(255,255,255,0.82);
          line-height: 1.55;
        }

        .feature-line {
          justify-content: space-between;
          gap: 24px;
          padding: 24px 26px;
          border-radius: 8px;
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
          background: linear-gradient(180deg, rgba(255, 255, 252, 0.42) 0%, rgba(238, 245, 241, 0.86) 100%);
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
          border-radius: 8px;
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
          border-radius: 8px;
        }

        .workflow-index {
          flex: 0 0 auto;
          width: 56px;
          height: 56px;
          border-radius: 8px;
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
          border-radius: 8px;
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
          border-radius: 8px;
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
          border-radius: 8px;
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
          border-radius: 8px;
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
          border-radius: 8px;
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

        .footer-brand span {
          display: block;
          color: var(--landing-muted);
        }

        .footer-links {
          gap: 20px;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        @media (max-width: 1100px) {
          .hero-phone {
            display: none;
          }

          .hero-ticket {
            position: static;
            width: 100%;
            margin-top: 14px;
          }

          .floating-whatsapp {
            width: 58px;
            height: 58px;
            justify-content: center;
            padding: 0;
          }

          .floating-whatsapp-copy,
          .floating-whatsapp-badge {
            display: none;
          }
        }

        @media (max-width: 760px) {
          .desktop-nav,
          .desktop-actions {
            display: none;
          }

          .mobile-toggle,
          .mobile-drawer {
            display: flex;
          }

          .topbar-inner { border-radius: 8px; }

          .hero-grid,
          .workflow-grid,
          .roles-grid,
          .pricing-grid,
          .visual-proof-grid {
            grid-template-columns: 1fr;
          }

          .visual-card,
          .visual-card:first-child {
            min-height: 320px;
          }

          .hero-stage {
            min-height: auto;
            padding-bottom: 154px;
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
          .logo-wordmark { width: 126px; }

          .hero-section {
            padding-top: 5rem;
            padding-bottom: 4rem;
          }

          .hero-copy h1 { font-size: clamp(2.35rem, 12vw, 3.5rem); }

          .hero-meta {
            grid-template-columns: 1fr;
          }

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
            border-radius: 8px;
          }

          .board-metrics { display: grid; grid-template-columns: 1fr; }
          .order-ribbon { align-items: flex-start; }

          .hero-ticket {
            position: static;
            width: 100%;
            margin-top: 14px;
          }

          .hero-phone {
            position: static;
            width: 100%;
            min-height: 0;
            margin-top: 14px;
          }

          .support-strip,
          .visual-proof-section,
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
            border-radius: 8px;
            padding: 22px;
          }

          .footer-inner {
            flex-direction: column;
            align-items: flex-start;
          }

          .footer-links { justify-content: flex-start; }

          .floating-whatsapp {
            right: 12px;
            left: auto;
            bottom: 12px;
            width: 58px;
            height: 58px;
            max-width: none;
            justify-content: center;
            padding: 0;
          }

          .floating-whatsapp-copy,
          .floating-whatsapp-badge {
            display: none;
          }
        }
      `}</style>
      <Nav />
      <Hero />
      <SupportStrip />
      <VisualProofSection />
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
  return (
    <span className={`logo-lockup${small ? " is-small" : ""}`} aria-hidden="true">
      <img className="logo-icon" src="/pedidosimple-icon.png" alt="" />
      <img className="logo-wordmark" src="/pedidosimple-wordmark.png" alt="" />
    </span>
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
