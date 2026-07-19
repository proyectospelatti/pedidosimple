import { useEffect, useRef, useState } from "react";

const ACCESS_OPTIONS = [
  { label: "Comercio", href: "/login", desc: "Gestion de pedidos, menu, cobros y equipo." },
  { label: "Delivery", href: "/delivery", desc: "Repartos asignados, direcciones y avances." },
  { label: "Mozo", href: "/mozo", desc: "Mesas, comandas y cuentas del salon." },
];

const CAPABILITIES = [
  { label: "Venta directa", value: "0%", detail: "comision por pedido" },
  { label: "Equipo ordenado", value: "3", detail: "accesos por rol" },
  { label: "Prueba gratis", value: "7", detail: "dias para probar" },
];

const FLOW = [
  ["01", "Cliente pide", "Tu menu online recibe pedidos sin intermediarios."],
  ["02", "Cocina prepara", "El panel muestra estados, detalles y prioridades."],
  ["03", "Equipo entrega", "Delivery y salon trabajan con vistas propias."],
];

const PLANS = [
  {
    name: "Plan Pedidos",
    price: "$25.000",
    detail: "por mes · 7 días gratis",
    items: ["Menu digital", "Panel de pedidos", "Seguimiento del cliente", "Acceso delivery"],
  },
];

const SUBSCRIPTION_MERCADO_PAGO_URL = "https://mpago.la/1Wt593H";
const SUBSCRIPTION_TRANSFER_URL = "https://wa.me/542352487435?text=Hola%2C%20quiero%20renovar%20mi%20plan%20de%20PedidoSimple%20por%20transferencia%20o%20pago%20manual.";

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
    }, { threshold: 0.16 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
}

function AccessMenu({ className = "", primary = false, onNavigate }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    function close(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      document.removeEventListener("keydown", escape);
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
            <strong>{option.label}</strong>
            <span>{option.desc}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

function MobileAccessLinks({ onNavigate }) {
  return (
    <div className="mobile-access-links">
      {ACCESS_OPTIONS.map((option) => (
        <a
          key={option.href}
          href={option.href}
          onClick={onNavigate}
        >
          <strong>{option.label}</strong>
          <span>{option.desc}</span>
        </a>
      ))}
    </div>
  );
}

function Nav() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 16);
    }
    function handleResize() {
      if (window.innerWidth > 900) setMobileOpen(false);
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
      <div className="shell nav-inner">
        <a href="/" className="brand" aria-label="PedidoSimple">
          <LogoMark />
        </a>
        <nav className="desktop-nav" aria-label="Principal">
          <a href="#sistema">Como funciona</a>
          <a href="#planes">Planes</a>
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
        <a href="#sistema" onClick={() => setMobileOpen(false)}>Como funciona</a>
        <a href="#planes" onClick={() => setMobileOpen(false)}>Planes</a>
        <MobileAccessLinks onNavigate={() => setMobileOpen(false)} />
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="hero-backdrop" aria-hidden="true" />
      <div className="shell hero-grid">
        <div className="hero-copy" data-reveal>
          <span className="kicker">Pedidos online sin comision</span>
          <h1>Tu restaurante vende directo, sin complicarse.</h1>
          <p className="hero-lede">
            Menu digital, pedidos, cocina, delivery y mesas en un solo sistema para comercios gastronomicos.
          </p>
          <div className="hero-actions">
            <a className="whatsapp-button" href="/crear-comercio">
              Crear mi comercio
              <small>7 dias gratis</small>
            </a>
            <a className="hero-login" href="/login">Ya tengo cuenta</a>
          </div>
        </div>

        <div className="command-panel" data-reveal>
          <div className="panel-header">
            <span>Todo en un solo lugar</span>
            <strong>PedidoSimple</strong>
          </div>
          <div className="ticket active"><strong>Una operacion mas clara desde el primer pedido.</strong><small>Tu equipo ve solo lo que necesita para trabajar mejor.</small></div>
          <div className="mini-grid">
            <div><strong>Menu</strong><span>digital propio</span></div>
            <div><strong>Pedidos</strong><span>en tiempo real</span></div>
            <div><strong>Equipo</strong><span>por roles</span></div>
          </div>
        </div>
      </div>
      <div className="shell capability-strip" data-reveal>
        {CAPABILITIES.map((item) => (
          <article key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <p>{item.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function SystemSection() {
  return (
    <section id="sistema" className="system-section">
      <div className="shell split-grid">
        <div className="section-copy" data-reveal>
          <span className="kicker">Un solo tablero</span>
          <h2>Una herramienta clara para cada parte de tu negocio.</h2>
          <p>
            Tu comercio recibe pedidos desde su propio menu y cada persona trabaja desde la vista que necesita.
          </p>
        </div>
        <div className="flow-stack">
          {FLOW.map(([number, title, text]) => (
            <article key={number} className="flow-item" data-reveal>
              <span>{number}</span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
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
    <section id="planes" className="pricing-section">
      <div className="shell pricing-layout">
        <div className="section-copy" data-reveal>
          <span className="kicker">Planes simples</span>
          <h2>Planes claros, sin comision por pedido.</h2>
          <p>
            Crea tu comercio en minutos y proba el sistema durante 7 dias. Si necesitas ayuda, tambien podes escribir por{" "}
            <a href="https://wa.me/542352487435" target="_blank" rel="noreferrer">WhatsApp</a>.
          </p>
        </div>
        <div className={`pricing-grid${PLANS.length === 1 ? " is-single" : ""}`}>
          {PLANS.map((plan) => (
            <article key={plan.name} className="pricing-card" data-reveal>
              <span>{plan.name}</span>
              <div className="price">
                <strong>{plan.price}</strong>
                <small>{plan.detail}</small>
              </div>
              {plan.laterPrice && <div className="price-after">Luego {plan.laterPrice}</div>}
              <ul>
                {plan.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <div className="pricing-payment-actions">
                <a className="pricing-payment-primary" href={SUBSCRIPTION_MERCADO_PAGO_URL} target="_blank" rel="noreferrer">Suscribirme con Mercado Pago</a>
                <a className="pricing-payment-secondary" href={SUBSCRIPTION_TRANSFER_URL} target="_blank" rel="noreferrer">Pagar por transferencia o manual</a>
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
    <section className="faq-section" aria-labelledby="preguntas-title">
      <div className="shell faq-layout" data-reveal>
        <div className="section-copy">
          <span className="kicker">Preguntas frecuentes</span>
          <h2 id="preguntas-title">Lo esencial, antes de empezar.</h2>
        </div>
        <div className="faq-list">
          <details><summary>¿PedidoSimple cobra comision por pedido?</summary><p>No. Tu comercio recibe pedidos desde su propio menu digital sin comision por venta.</p></details>
          <details><summary>¿Puedo usarlo con delivery y mesas?</summary><p>Si. El sistema incluye accesos separados para comercio, delivery y mozos.</p></details>
          <details><summary>¿Como funciona la prueba gratuita y el pago?</summary><p>Tenes 7 dias gratis. Luego podes suscribirte con Mercado Pago o coordinar una transferencia para acreditarla manualmente.</p></details>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="final-cta">
      <div className="shell cta-card" data-reveal>
        <div>
          <span className="kicker">Probalo en tu comercio</span>
          <h2>Empeza a vender desde tu propio menu online.</h2>
        </div>
        <a className="whatsapp-button" href="/crear-comercio">
          Crear mi comercio
          <small>7 dias gratis</small>
        </a>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer-inner">
        <LogoMark small />
        <div>
          <a href="/login">Comercio</a>
          <a href="/crear-comercio">Crear comercio</a>
          <a href="/delivery">Delivery</a>
          <a href="/mozo">Mozo</a>
        </div>
      </div>
    </footer>
  );
}

function FloatingWhatsApp() {
  return (
    <a className="floating-whatsapp" href="https://wa.me/542352487435" target="_blank" rel="noreferrer" aria-label="Contactar por WhatsApp">
      <WhatsAppIcon />
      <span>WhatsApp</span>
    </a>
  );
}

export default function Landing() {
  useRevealOnScroll();

  useEffect(() => {
    document.title = "PedidoSimple | Pedidos online para restaurantes sin comisiones";
  }, []);

  return (
    <div className="landing-page">
      <style>{`
        :root {
          --bg: #080b10;
          --panel: rgba(14, 18, 25, 0.78);
          --panel-solid: #10141c;
          --ink: #f7f3ea;
          --muted: #b7afa3;
          --line: rgba(247, 243, 234, 0.16);
          --orange: #ff6740;
          --gold: #e8b96a;
          --cyan: #6fe5dc;
          --shadow: 0 24px 70px rgba(0, 0, 0, 0.36);
          --display: "Sora", "Trebuchet MS", sans-serif;
          --body: "IBM Plex Sans", "Segoe UI", sans-serif;
        }

        html { scroll-behavior: smooth; }
        body { background: var(--bg); }

        .landing-page {
          box-sizing: border-box;
          min-height: 100vh;
          overflow-x: clip;
          color: var(--ink);
          background:
            linear-gradient(180deg, rgba(8, 11, 16, 0.42) 0%, #080b10 760px),
            radial-gradient(circle at 16% 10%, rgba(255, 103, 64, 0.2), transparent 30%),
            radial-gradient(circle at 88% 26%, rgba(111, 229, 220, 0.16), transparent 28%),
            #080b10;
          font-family: var(--body);
        }

        .shell {
          box-sizing: border-box;
          width: min(1180px, calc(100% - 32px));
          margin: 0 auto;
        }

        .landing-page *,
        .landing-page *::before,
        .landing-page *::after {
          box-sizing: border-box;
        }

        [data-reveal] {
          opacity: 0;
          transform: translateY(24px);
          transition: opacity .7s ease, transform .7s ease;
        }

        [data-reveal].is-visible {
          opacity: 1;
          transform: translateY(0);
        }

        .topbar {
          position: fixed;
          inset: 0 0 auto 0;
          z-index: 50;
          padding: 16px 0;
          transition: padding .2s ease, background .2s ease;
        }

        .topbar.is-scrolled {
          padding: 8px 0;
          background: rgba(8, 11, 16, 0.76);
          backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }

        .nav-inner,
        .desktop-nav,
        .desktop-actions,
        .hero-actions,
        .panel-header,
        .footer-inner,
        .footer-inner div {
          display: flex;
          align-items: center;
        }

        .nav-inner {
          justify-content: space-between;
          gap: 20px;
          min-height: 58px;
        }

        .brand,
        .desktop-nav a,
        .footer-inner a {
          color: var(--ink);
          text-decoration: none;
        }

        .brand {
          padding: 6px 10px;
          border-radius: 999px;
          background: rgba(247, 243, 234, 0.92);
          box-shadow: 0 12px 28px rgba(0,0,0,.18);
        }

        .logo-lockup {
          display: inline-flex;
          align-items: center;
          gap: 10px;
        }

        .logo-icon {
          width: 38px;
          height: 38px;
          object-fit: contain;
        }

        .logo-wordmark {
          width: 148px;
          height: auto;
          object-fit: contain;
          filter: drop-shadow(0 10px 22px rgba(0,0,0,.28));
        }

        .logo-lockup.is-small .logo-icon { width: 30px; height: 30px; }
        .logo-lockup.is-small .logo-wordmark { width: 124px; }

        .desktop-nav {
          gap: 8px;
          padding: 6px;
          border: 1px solid var(--line);
          border-radius: 999px;
          background: rgba(255,255,255,0.05);
        }

        .desktop-nav a {
          padding: 9px 14px;
          border-radius: 999px;
          color: rgba(247,243,234,.76);
          font-size: .92rem;
          font-weight: 700;
        }

        .desktop-nav a:hover {
          background: rgba(255,255,255,0.08);
          color: var(--ink);
        }

        .access-menu {
          position: relative;
          z-index: 30;
        }

        .access-trigger,
        .whatsapp-button {
          border: 1px solid var(--line);
          border-radius: 999px;
          min-height: 46px;
          padding: 0 18px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          color: var(--ink);
          background: rgba(255,255,255,0.08);
          font: inherit;
          font-weight: 800;
          cursor: pointer;
          text-decoration: none;
          transition: transform .18s ease, border-color .18s ease, background .18s ease;
        }

        .access-trigger:hover,
        .whatsapp-button:hover {
          transform: translateY(-1px);
          border-color: rgba(255,255,255,0.34);
        }

        .access-trigger-primary,
        .whatsapp-button {
          background: linear-gradient(135deg, var(--orange), #f03c23);
          border-color: rgba(255, 103, 64, .7);
          color: white;
          box-shadow: 0 16px 36px rgba(255, 103, 64, 0.24);
        }

        .whatsapp-button {
          min-height: 58px;
          padding: 0 24px;
          flex-direction: column;
          gap: 0;
          align-items: flex-start;
        }

        .whatsapp-button small {
          font-size: .78rem;
          opacity: .8;
        }

        .hero-login {
          color: rgba(247,243,234,.8);
          font-weight: 800;
          text-decoration: none;
          padding: 14px 4px;
        }

        .hero-login:hover { color: var(--ink); text-decoration: underline; }

        .access-popover {
          position: absolute;
          z-index: 80;
          top: calc(100% + 12px);
          right: 0;
          min-width: 290px;
          padding: 8px;
          border-radius: 18px;
          border: 1px solid var(--line);
          background: rgba(12, 15, 21, 0.96);
          box-shadow: var(--shadow);
          opacity: 0;
          pointer-events: none;
          transform: translateY(8px);
          transition: opacity .18s ease, transform .18s ease;
        }

        .access-popover.is-open {
          opacity: 1;
          pointer-events: auto;
          transform: translateY(0);
        }

        .access-option {
          display: grid;
          gap: 4px;
          padding: 13px 14px;
          border-radius: 12px;
          color: var(--ink);
          text-decoration: none;
        }

        .access-option:hover { background: rgba(255,255,255,0.08); }
        .access-option span { color: var(--muted); line-height: 1.4; font-size: .9rem; }

        .mobile-toggle,
        .mobile-drawer {
          display: none;
        }

        .mobile-toggle {
          width: 46px;
          height: 46px;
          border: 1px solid var(--line);
          border-radius: 999px;
          background: rgba(255,255,255,0.08);
          align-items: center;
          justify-content: center;
          flex-direction: column;
          gap: 5px;
        }

        .mobile-toggle span {
          width: 18px;
          height: 2px;
          border-radius: 2px;
          background: var(--ink);
        }

        .mobile-drawer {
          width: min(1180px, calc(100% - 32px));
          margin: 8px auto 0;
          padding: 12px;
          border: 1px solid var(--line);
          border-radius: 18px;
          background: rgba(12, 15, 21, 0.96);
          box-shadow: var(--shadow);
          flex-direction: column;
          gap: 8px;
        }

        .mobile-drawer.is-open { display: flex; }
        .mobile-drawer > a { color: var(--ink); text-decoration: none; padding: 12px; font-weight: 800; }

        .mobile-access-links {
          display: grid;
          gap: 8px;
          padding-top: 8px;
          border-top: 1px solid var(--line);
        }

        .mobile-access-links a {
          display: grid;
          gap: 3px;
          padding: 13px 14px;
          border-radius: 14px;
          background: rgba(255,255,255,0.07);
          color: var(--ink);
          text-decoration: none;
        }

        .mobile-access-links strong {
          font-size: .95rem;
        }

        .mobile-access-links span {
          color: var(--muted);
          font-size: .82rem;
          line-height: 1.35;
        }

        .hero {
          position: relative;
          min-height: 100vh;
          padding: 132px 0 76px;
          display: grid;
          align-items: end;
        }

        .hero-backdrop {
          position: absolute;
          inset: 0;
          background:
            radial-gradient(circle at 28% 58%, rgba(255,103,64,.16), transparent 28%),
            linear-gradient(90deg, rgba(8,11,16,.98) 0%, rgba(8,11,16,.82) 48%, rgba(8,11,16,.34) 100%),
            linear-gradient(180deg, rgba(8,11,16,.08) 0%, #080b10 100%),
            url("/landing-hero-restaurant.jpg") center right/cover;
        }

        .hero-grid {
          position: relative;
          z-index: 6;
          display: grid;
          grid-template-columns: minmax(0, 0.92fr) minmax(380px, 0.78fr);
          gap: clamp(38px, 5vw, 72px);
          align-items: center;
        }

        .kicker {
          display: inline-flex;
          width: fit-content;
          padding: 8px 11px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.18);
          background: rgba(255,255,255,0.07);
          color: var(--gold);
          font-size: .78rem;
          font-weight: 900;
          letter-spacing: .08em;
          text-transform: uppercase;
        }

        .hero-copy h1,
        .section-copy h2,
        .cta-card h2 {
          margin: 18px 0 0;
          font-family: var(--display);
          line-height: .93;
          letter-spacing: 0;
        }

        .hero-copy h1 {
          max-width: 690px;
          font-size: clamp(3.9rem, 7vw, 6.35rem);
        }

        .hero-lede {
          max-width: 660px;
          margin: 26px 0 0;
          color: rgba(247,243,234,.78);
          font-size: clamp(1.12rem, 1.55vw, 1.32rem);
          line-height: 1.55;
        }

        .hero-actions {
          position: relative;
          z-index: 8;
          gap: 14px;
          flex-wrap: wrap;
          margin-top: 30px;
        }

        .command-panel {
          position: relative;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          padding: 20px;
          border: 1px solid rgba(255,255,255,0.18);
          border-radius: 26px;
          background:
            linear-gradient(180deg, rgba(20,24,33,.9), rgba(14,18,25,.66)),
            rgba(255,255,255,.04);
          backdrop-filter: blur(22px);
          box-shadow: 0 30px 90px rgba(0,0,0,.46);
        }

        .panel-header {
          justify-content: space-between;
          color: var(--muted);
          font-weight: 800;
        }

        .panel-header strong { color: var(--cyan); }

        .ticket,
        .route-card,
        .mini-grid div,
        .flow-item,
        .pricing-card,
        .cta-card {
          border: 1px solid var(--line);
          background: rgba(255,255,255,0.065);
          border-radius: 18px;
        }

        .ticket {
          display: grid;
          gap: 6px;
          margin-top: 18px;
          padding: 20px;
        }

        .ticket span,
        .route-card span,
        .feature-card span,
        .pricing-card > span {
          color: var(--gold);
          font-size: .78rem;
          font-weight: 900;
          letter-spacing: .08em;
          text-transform: uppercase;
        }

        .ticket strong { font-size: 1.22rem; }
        .ticket.active {
          background: linear-gradient(135deg, rgba(255,255,255,.09), rgba(255,255,255,.04));
        }
        .ticket small,
        .route-card small {
          color: var(--muted);
          font-weight: 700;
        }

        .mini-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-top: 12px;
        }

        .mini-grid div {
          padding: 16px;
          min-height: 96px;
          background: linear-gradient(180deg, rgba(255,255,255,.09), rgba(255,255,255,.045));
        }

        .mini-grid strong {
          display: block;
          font-family: var(--display);
          font-size: 2rem;
          line-height: 1;
        }

        .mini-grid span { display: block; margin-top: 8px; color: var(--muted); }

        .route-card {
          display: grid;
          gap: 7px;
          margin-top: 12px;
          padding: 20px;
          background: linear-gradient(135deg, rgba(111,229,220,.16), rgba(255,255,255,.06));
        }

        .capability-strip {
          position: relative;
          z-index: 0;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1px;
          margin-top: 46px;
          border: 1px solid var(--line);
          border-radius: 24px;
          overflow: hidden;
          background: rgba(255,255,255,0.08);
          backdrop-filter: blur(18px);
        }

        .capability-strip article {
          padding: 22px;
          background: rgba(8,11,16,.44);
        }

        .capability-strip span {
          display: block;
          color: var(--muted);
          font-weight: 800;
        }

        .capability-strip strong {
          display: block;
          margin-top: 10px;
          font-family: var(--display);
          font-size: clamp(2.4rem, 4vw, 4.2rem);
          line-height: .9;
        }

        .capability-strip p {
          margin: 8px 0 0;
          color: var(--gold);
          font-weight: 800;
        }

        .system-section,
        .operation-section,
        .pricing-section,
        .final-cta {
          padding: 96px 0;
        }

        .split-grid,
        .pricing-layout {
          display: grid;
          grid-template-columns: minmax(0, .8fr) minmax(0, 1.1fr);
          gap: 48px;
          align-items: start;
        }

        .section-copy h2,
        .cta-card h2 {
          font-size: clamp(2.4rem, 5vw, 5.7rem);
        }

        .section-copy p {
          max-width: 570px;
          margin: 22px 0 0;
          color: var(--muted);
          font-size: 1.08rem;
          line-height: 1.7;
        }

        .section-copy a {
          color: var(--gold);
          font-weight: 900;
          text-decoration: none;
        }

        .flow-stack {
          display: grid;
          gap: 12px;
        }

        .flow-item {
          display: grid;
          grid-template-columns: 72px 1fr;
          gap: 18px;
          padding: 22px;
        }

        .flow-item > span {
          width: 56px;
          height: 56px;
          border-radius: 16px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(255,103,64,.14);
          color: var(--orange);
          font-family: var(--display);
          font-weight: 900;
        }

        .flow-item h3,
        .feature-card h3 {
          margin: 0;
          font-family: var(--display);
          letter-spacing: 0;
        }

        .flow-item p {
          margin: 8px 0 0;
          color: var(--muted);
          line-height: 1.55;
        }

        .operation-section {
          background: #f7f3ea;
          color: #10141c;
        }

        .operation-section .kicker {
          color: #b8462e;
          border-color: rgba(16,20,28,.14);
          background: rgba(16,20,28,.05);
        }

        .operation-section .section-copy p { color: #5c554d; }

        .section-copy.wide {
          max-width: 840px;
          margin-bottom: 34px;
        }

        .feature-gallery {
          display: grid;
          grid-template-columns: 1.15fr .85fr;
          grid-template-areas:
            "main side"
            "main lower";
          gap: 18px;
        }

        .feature-card {
          position: relative;
          min-height: 340px;
          overflow: hidden;
          border-radius: 26px;
          background: #10141c;
          color: white;
          box-shadow: 0 24px 60px rgba(8,11,16,.16);
        }

        .feature-1 { grid-area: main; min-height: 710px; }
        .feature-2 { grid-area: side; }
        .feature-3 { grid-area: lower; }

        .feature-card img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transform: scale(1.01);
        }

        .feature-card::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(8,11,16,.08), rgba(8,11,16,.82));
        }

        .feature-card div {
          position: absolute;
          inset: auto 0 0 0;
          z-index: 1;
          padding: 28px;
        }

        .feature-card h3 {
          max-width: 520px;
          margin-top: 12px;
          font-size: clamp(1.65rem, 3vw, 3.1rem);
          line-height: 1;
        }

        .feature-card p {
          max-width: 520px;
          margin: 14px 0 0;
          color: rgba(255,255,255,.8);
          line-height: 1.58;
        }

        .pricing-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .pricing-grid.is-single { grid-template-columns: minmax(0, 1fr); }

        .pricing-card {
          padding: 28px;
          min-height: 420px;
          background: linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.045));
        }

        .price {
          margin-top: 24px;
        }

        .price strong {
          display: block;
          font-family: var(--display);
          font-size: clamp(2.8rem, 5vw, 4.7rem);
          line-height: .9;
        }

        .price small { color: var(--muted); font-weight: 800; }

        .price-after {
          width: fit-content;
          margin-top: 14px;
          padding: 8px 11px;
          border: 1px solid rgba(232, 185, 106, 0.26);
          border-radius: 999px;
          background: rgba(232, 185, 106, 0.08);
          color: var(--gold);
          font-size: .9rem;
          font-weight: 900;
        }

        .pricing-card ul {
          list-style: none;
          padding: 0;
          margin: 28px 0 0;
          display: grid;
          gap: 10px;
        }

        .pricing-card li {
          padding: 12px 0;
          border-top: 1px solid var(--line);
          color: rgba(247,243,234,.84);
          font-weight: 800;
        }

        .pricing-payment-actions {
          display: grid;
          gap: 10px;
          margin-top: 24px;
        }

        .pricing-payment-primary,
        .pricing-payment-secondary {
          min-height: 46px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          font-size: .92rem;
          font-weight: 900;
          text-align: center;
          text-decoration: none;
        }

        .pricing-payment-primary {
          color: #ffffff;
          background: linear-gradient(135deg, var(--orange), #f03c23);
        }

        .pricing-payment-secondary {
          color: var(--ink);
          border: 1px solid var(--line);
          background: rgba(255,255,255,.04);
        }

        .faq-section {
          padding: 0 0 96px;
        }

        .faq-layout {
          display: grid;
          grid-template-columns: minmax(0, .8fr) minmax(0, 1.1fr);
          gap: 48px;
          align-items: start;
          padding-top: 32px;
          border-top: 1px solid var(--line);
        }

        .faq-list {
          display: grid;
          gap: 8px;
        }

        .faq-list details {
          padding: 18px 0;
          border-bottom: 1px solid var(--line);
        }

        .faq-list summary {
          cursor: pointer;
          color: var(--ink);
          font-weight: 800;
          list-style-position: outside;
        }

        .faq-list p {
          margin: 10px 0 0;
          color: var(--muted);
          line-height: 1.6;
        }

        .cta-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 28px;
          padding: 38px;
          background:
            linear-gradient(135deg, rgba(255,103,64,.22), rgba(111,229,220,.12)),
            rgba(255,255,255,.07);
        }

        .cta-card h2 {
          max-width: 790px;
          font-size: clamp(2.1rem, 4vw, 4.6rem);
        }

        .cta-card .whatsapp-button {
          min-width: 214px;
          align-items: center;
          text-align: center;
        }

        .footer {
          padding: 0 0 46px;
        }

        .footer-inner {
          justify-content: space-between;
          gap: 20px;
          padding-top: 24px;
          border-top: 1px solid var(--line);
        }

        .footer-inner div {
          gap: 18px;
          flex-wrap: wrap;
        }

        .footer .logo-lockup {
          padding: 6px 10px;
          border-radius: 999px;
          background: rgba(247, 243, 234, 0.92);
        }

        .floating-whatsapp {
          position: fixed;
          right: 18px;
          bottom: 18px;
          z-index: 70;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          min-height: 54px;
          padding: 0 17px;
          border-radius: 999px;
          background: #20b66b;
          color: white;
          text-decoration: none;
          font-weight: 900;
          box-shadow: 0 18px 42px rgba(32,182,107,.28);
        }

        @media (max-width: 980px) {
          .desktop-nav,
          .desktop-actions { display: none; }
          .mobile-toggle { display: inline-flex; }
          .floating-whatsapp { display: none; }
          .hero-grid,
          .split-grid,
          .pricing-layout,
          .faq-layout,
          .feature-gallery {
            grid-template-columns: 1fr;
            grid-template-areas: none;
          }
          .feature-1,
          .feature-2,
          .feature-3 {
            grid-area: auto;
            min-height: 390px;
          }
          .command-panel {
            max-width: 560px;
            margin-top: 8px;
          }
        }

        @media (max-width: 720px) {
          .shell { width: min(100% - 22px, 1180px); }
          .logo-wordmark { width: 132px; }
          .hero {
            min-height: auto;
            padding: 104px 0 54px;
          }
          .hero-copy h1 { font-size: clamp(2.85rem, 13.4vw, 4.25rem); }
          .hero-lede { font-size: 1rem; }
          .hero-actions,
          .cta-card {
            align-items: stretch;
            flex-direction: column;
          }
          .hero-actions > *,
          .cta-card .whatsapp-button,
          .access-trigger {
            width: 100%;
            box-sizing: border-box;
          }
          .access-popover {
            left: 0;
            right: 0;
            min-width: 0;
          }
          .capability-strip,
          .pricing-grid {
            grid-template-columns: 1fr;
          }
          .mini-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 8px;
          }
          .command-panel {
            padding: 14px;
            border-radius: 22px;
          }
          .ticket {
            margin-top: 14px;
            padding: 16px;
            border-radius: 16px;
          }
          .ticket strong {
            font-size: 1.04rem;
            line-height: 1.35;
          }
          .mini-grid div {
            min-height: 76px;
            padding: 12px 10px;
            border-radius: 16px;
          }
          .mini-grid strong {
            font-size: 1.55rem;
          }
          .mini-grid span {
            margin-top: 6px;
            font-size: .82rem;
          }
          .route-card {
            padding: 16px;
            border-radius: 16px;
          }
          .system-section,
          .operation-section,
          .pricing-section,
          .final-cta,
          .faq-section {
            padding: 68px 0;
          }
          .section-copy h2,
          .cta-card h2 {
            font-size: clamp(2rem, 11vw, 3.3rem);
          }
          .flow-item {
            grid-template-columns: 1fr;
          }
          .feature-card,
          .feature-1,
          .feature-2,
          .feature-3 {
            min-height: 360px;
            border-radius: 20px;
          }
          .pricing-card,
          .cta-card {
            border-radius: 20px;
            padding: 24px;
          }
          .floating-whatsapp {
            width: 56px;
            height: 56px;
            padding: 0;
            justify-content: center;
          }
          .floating-whatsapp span { display: none; }
          .footer-inner {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>
      <Nav />
      <main>
        <Hero />
        <SystemSection />
        <PricingSection />
        <FaqSection />
        <FinalCta />
      </main>
      <FloatingWhatsApp />
      <Footer />
    </div>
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

function ChevronDown() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M20 11.7c0 4.6-3.7 8.3-8.3 8.3-1.5 0-2.9-.4-4.1-1.1L4 20l1.2-3.5A8.3 8.3 0 1 1 20 11.7Z"
        fill="currentColor"
        opacity="0.2"
      />
      <path
        d="M17.4 14.3c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1-.1.2-.6.8-.7 1-.1.1-.3.1-.5 0-.2-.1-.9-.3-1.7-1-.6-.5-1-1.1-1.2-1.3-.1-.2 0-.3.1-.5.1-.1.2-.3.4-.4.1-.1.1-.2.2-.4.1-.1 0-.3 0-.4 0-.1-.5-1.3-.7-1.7-.2-.4-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.3c.1.1 1.5 2.4 3.8 3.3 2.2.9 2.2.6 2.6.5.4-.1 1.4-.6 1.6-1.2.2-.6.2-1 .1-1.1-.1-.1-.2-.1-.5-.3Z"
        fill="currentColor"
      />
    </svg>
  );
}
