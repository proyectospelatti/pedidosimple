// Landing page de PedidoSimple — pedidosimple.online
import { useState, useEffect, useRef } from "react";

export default function Landing() {
  return (
    <div style={{ fontFamily: FONT, color: TEXT, background: "#000", overflowX: "hidden" }}>
      <Nav />
      <Hero />
      <LogoStrip />
      <Features />
      <HowItWorks />
      <Stats />
      <Benefits />
      <CtaFinal />
      <Footer />
    </div>
  );
}

// ─── TOKENS ──────────────────────────────────────────────────────────────────

const ACCENT = "#6C5CE7";
const ACCENT_GLOW = "rgba(108,92,231,0.35)";
const ACCENT_SOFT = "rgba(108,92,231,0.12)";
const GRADIENT = "linear-gradient(135deg, #6C5CE7 0%, #A29BFE 100%)";
const GRADIENT_TEXT = "linear-gradient(135deg, #A29BFE 0%, #6C5CE7 50%, #FD79A8 100%)";
const TEXT = "#F5F5F0";
const TEXT_SEC = "#A0A09A";
const TEXT_DIM = "#6B6B65";
const BG_DARK = "#0A0A0A";
const BG_CARD = "#111111";
const BG_CARD_HOVER = "#161616";
const BORDER = "rgba(255,255,255,0.06)";
const BORDER_HOVER = "rgba(255,255,255,0.12)";
const FONT = "'Manrope', 'Inter', -apple-system, sans-serif";
const R = 16;

// ─── ANIMATED GRADIENT BLOB ──────────────────────────────────────────────────

function GradientBlob({ top, left, size = 600, color1 = "rgba(108,92,231,0.15)", color2 = "rgba(253,121,168,0.08)", delay = 0 }) {
  return (
    <div style={{
      position: "absolute", top, left, width: size, height: size,
      background: `radial-gradient(circle, ${color1} 0%, ${color2} 40%, transparent 70%)`,
      borderRadius: "50%", filter: "blur(80px)", pointerEvents: "none",
      animation: `blobFloat 8s ease-in-out ${delay}s infinite alternate`,
    }} />
  );
}

// ─── SECTION REVEAL ──────────────────────────────────────────────────────────

function Reveal({ children, delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } }, { threshold: 0.15 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} style={{
      opacity: visible ? 1 : 0,
      transform: visible ? "translateY(0)" : "translateY(32px)",
      transition: `opacity 0.7s cubic-bezier(.16,1,.3,1) ${delay}s, transform 0.7s cubic-bezier(.16,1,.3,1) ${delay}s`,
    }}>
      {children}
    </div>
  );
}

// ─── NAV ─────────────────────────────────────────────────────────────────────

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  }, []);
  return (
    <header style={{
      position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
      background: scrolled ? "rgba(10,10,10,0.85)" : "transparent",
      backdropFilter: scrolled ? "blur(20px) saturate(1.4)" : "none",
      borderBottom: scrolled ? `1px solid ${BORDER}` : "1px solid transparent",
      transition: "all 0.3s ease", padding: "0 24px",
    }}>
      <div style={{ maxWidth: 1200, margin: "0 auto", height: 64, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <a href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10 }}>
          <LogoMark size={32} />
          <span style={{ fontWeight: 800, fontSize: 18, color: TEXT, letterSpacing: "-0.03em" }}>PedidoSimple</span>
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <a href="/menu/pizzeria-test-qa" style={{ fontSize: 14, fontWeight: 600, color: TEXT_SEC, textDecoration: "none", padding: "8px 16px", transition: "color 0.2s" }}
            onMouseEnter={e => e.currentTarget.style.color = TEXT}
            onMouseLeave={e => e.currentTarget.style.color = TEXT_SEC}>Ver demo</a>
          <a href="/login" style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: ACCENT, color: "#fff", fontWeight: 700, fontSize: 14,
            padding: "10px 24px", borderRadius: R, border: "none", textDecoration: "none",
            boxShadow: `0 0 20px ${ACCENT_GLOW}`, transition: "transform 0.15s, box-shadow 0.15s",
          }}
            onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-1px)"; e.currentTarget.style.boxShadow = `0 4px 24px ${ACCENT_GLOW}`; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = `0 0 20px ${ACCENT_GLOW}`; }}>
            Ingresar
          </a>
        </div>
      </div>
    </header>
  );
}

// ─── HERO ────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "120px 24px 80px", overflow: "hidden" }}>
      {/* Background effects */}
      <GradientBlob top="-20%" left="-10%" size={800} />
      <GradientBlob top="30%" left="60%" size={600} color1="rgba(253,121,168,0.12)" color2="rgba(108,92,231,0.06)" delay={2} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 0%, rgba(108,92,231,0.08) 0%, transparent 60%)", pointerEvents: "none" }} />

      {/* Grid pattern overlay */}
      <div style={{
        position: "absolute", inset: 0, opacity: 0.03, pointerEvents: "none",
        backgroundImage: "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
        backgroundSize: "60px 60px",
      }} />

      <div style={{ position: "relative", maxWidth: 900, margin: "0 auto", textAlign: "center", zIndex: 1 }}>
        {/* Badge */}
        <Reveal>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: ACCENT_SOFT, border: `1px solid rgba(108,92,231,0.25)`,
            borderRadius: 99, padding: "8px 20px", marginBottom: 32,
          }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: ACCENT, boxShadow: `0 0 8px ${ACCENT_GLOW}`, animation: "pulse 2s ease-in-out infinite" }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: "#A29BFE", letterSpacing: "0.04em" }}>Sistema de gestion para gastronomicos</span>
          </div>
        </Reveal>

        {/* Headline */}
        <Reveal delay={0.1}>
          <h1 style={{
            fontSize: "clamp(2.6rem, 6vw, 4.2rem)", fontWeight: 900,
            lineHeight: 1.05, letterSpacing: "-0.04em", margin: "0 auto 24px",
          }}>
            <span style={{ color: TEXT }}>Gestioná tus pedidos.</span>
            <br />
            <span style={{
              background: GRADIENT_TEXT, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>Sin complicaciones.</span>
          </h1>
        </Reveal>

        {/* Sub */}
        <Reveal delay={0.2}>
          <p style={{ fontSize: "clamp(1.05rem, 2vw, 1.25rem)", color: TEXT_SEC, lineHeight: 1.7, maxWidth: 560, margin: "0 auto 44px" }}>
            Menú digital, pedidos en tiempo real, delivery y mesas.
            Todo en un solo sistema pensado para tu comercio.
          </p>
        </Reveal>

        {/* CTAs */}
        <Reveal delay={0.3}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center" }}>
            <a href="/login" style={{
              display: "inline-flex", alignItems: "center", gap: 10,
              background: GRADIENT, color: "#fff", fontWeight: 800, fontSize: 16,
              padding: "16px 36px", borderRadius: R, border: "none", textDecoration: "none",
              boxShadow: `0 4px 32px ${ACCENT_GLOW}`, transition: "transform 0.2s, box-shadow 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = `0 8px 40px rgba(108,92,231,0.5)`; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = `0 4px 32px ${ACCENT_GLOW}`; }}>
              Empezá gratis
              <ArrowRight />
            </a>
            <a href="/menu/pizzeria-test-qa" style={{
              display: "inline-flex", alignItems: "center", gap: 10,
              background: "rgba(255,255,255,0.05)", color: TEXT, fontWeight: 700, fontSize: 16,
              padding: "16px 36px", borderRadius: R, border: `1.5px solid rgba(255,255,255,0.12)`,
              textDecoration: "none", transition: "border-color 0.2s, background 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.25)"; e.currentTarget.style.background = "rgba(255,255,255,0.08)"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.12)"; e.currentTarget.style.background = "rgba(255,255,255,0.05)"; }}>
              <IconPlay />
              Ver demo
            </a>
          </div>
        </Reveal>

        {/* Trust line */}
        <Reveal delay={0.4}>
          <p style={{ marginTop: 40, fontSize: 13, color: TEXT_DIM, fontWeight: 500, letterSpacing: "0.02em" }}>
            Sin costo de instalacion · Sin comisiones · Soporte incluido
          </p>
        </Reveal>
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes blobFloat { 0% { transform: translate(0, 0) scale(1); } 100% { transform: translate(30px, -20px) scale(1.1); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
      `}</style>
    </section>
  );
}

// ─── LOGO STRIP ──────────────────────────────────────────────────────────────

function LogoStrip() {
  const items = ["Pizzerias", "Restaurantes", "Dark Kitchens", "Hamburgueserias", "Heladerias", "Cafeterias", "Empanadas", "Sushi"];
  return (
    <Reveal>
      <div style={{ padding: "40px 24px", borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}` }}>
        <p style={{ textAlign: "center", fontSize: 13, color: TEXT_DIM, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 24 }}>
          Pensado para todo tipo de gastronomico
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "12px 24px", maxWidth: 800, margin: "0 auto" }}>
          {items.map(i => (
            <span key={i} style={{
              fontSize: 14, fontWeight: 600, color: TEXT_DIM, padding: "8px 20px",
              border: `1px solid ${BORDER}`, borderRadius: 99, whiteSpace: "nowrap",
            }}>{i}</span>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

// ─── FEATURES ────────────────────────────────────────────────────────────────

const FEATURES = [
  { icon: <IconMenu />, title: "Menú digital compartible", desc: "Cada comercio tiene su propia URL publica. Tus clientes piden desde el celular sin descargar nada.", color: "#6C5CE7" },
  { icon: <IconBell />, title: "Pedidos en tiempo real", desc: "Los pedidos llegan al instante con notificacion push. Segui cada estado hasta la entrega.", color: "#00B894" },
  { icon: <IconScooter />, title: "Delivery propio", desc: "Gestiona tu flota de repartidores con panel dedicado. Tambien integra PedidosYa y Rappi.", color: "#0984E3" },
  { icon: <IconTable />, title: "Sistema de mesas", desc: "Comandas por sector para mozos. Ideal para locales con salon: asignacion de mesas y seguimiento.", color: "#FDCB6E" },
  { icon: <IconLocation />, title: "Seguimiento en vivo", desc: "El cliente recibe un link de tracking y ve en tiempo real el estado de su pedido.", color: "#FD79A8" },
  { icon: <IconBuilding />, title: "Tu panel, tu equipo", desc: "Cada comercio tiene su propio panel con accesos separados para mozos y repartidores.", color: "#A29BFE" },
];

function Features() {
  return (
    <section style={{ padding: "100px 24px", position: "relative" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <Reveal>
          <div style={{ marginBottom: 64, maxWidth: 560 }}>
            <span style={{ display: "inline-block", fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: ACCENT, marginBottom: 16 }}>Funcionalidades</span>
            <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 2.6rem)", fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.035em", color: TEXT, margin: 0 }}>
              Todo lo que necesita tu comercio en un solo lugar
            </h2>
          </div>
        </Reveal>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 0.08}>
              <FeatureCard {...f} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureCard({ icon, title, desc, color }) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? BG_CARD_HOVER : BG_CARD,
        border: `1px solid ${hov ? BORDER_HOVER : BORDER}`,
        borderRadius: R + 4, padding: "32px 28px",
        display: "flex", flexDirection: "column", gap: 16,
        transition: "all 0.25s ease", cursor: "default",
        transform: hov ? "translateY(-2px)" : "translateY(0)",
      }}
    >
      <div style={{
        width: 48, height: 48, borderRadius: 12,
        background: `${color}15`, border: `1px solid ${color}25`,
        display: "flex", alignItems: "center", justifyContent: "center",
        color: color, flexShrink: 0,
      }}>
        {icon}
      </div>
      <div>
        <p style={{ fontWeight: 800, fontSize: 16, color: TEXT, marginBottom: 8, lineHeight: 1.3 }}>{title}</p>
        <p style={{ fontSize: 14.5, color: TEXT_SEC, lineHeight: 1.7, margin: 0 }}>{desc}</p>
      </div>
    </div>
  );
}

// ─── HOW IT WORKS ────────────────────────────────────────────────────────────

const STEPS_DATA = [
  { num: "01", title: "Creá tu comercio", desc: "Registra tu local en minutos. Configura nombre, horarios y metodos de envio.", icon: "🏪" },
  { num: "02", title: "Armá tu menú", desc: "Carga categorias, productos, precios y fotos. Tu menu queda online al instante.", icon: "📋" },
  { num: "03", title: "Recibí pedidos", desc: "Cada pedido llega con notificacion push. Acepta, prepara y envia con un clic.", icon: "🚀" },
];

function HowItWorks() {
  return (
    <section style={{ padding: "100px 24px", background: BG_DARK, borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}`, position: "relative", overflow: "hidden" }}>
      <GradientBlob top="20%" left="70%" size={500} color1="rgba(108,92,231,0.08)" color2="transparent" />
      <div style={{ maxWidth: 1200, margin: "0 auto", position: "relative", zIndex: 1 }}>
        <Reveal>
          <div style={{ textAlign: "center", marginBottom: 72, maxWidth: 560, margin: "0 auto 72px" }}>
            <span style={{ display: "inline-block", fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: ACCENT, marginBottom: 16 }}>Como funciona</span>
            <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 2.6rem)", fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.035em", color: TEXT, margin: 0 }}>
              Tres pasos para empezar
            </h2>
          </div>
        </Reveal>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 24 }}>
          {STEPS_DATA.map((step, i) => (
            <Reveal key={step.num} delay={i * 0.12}>
              <div style={{
                background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: R + 4,
                padding: "36px 28px", position: "relative", overflow: "hidden",
              }}>
                {/* Large bg number */}
                <span style={{
                  position: "absolute", top: -10, right: 12,
                  fontSize: 120, fontWeight: 900, color: "rgba(255,255,255,0.02)",
                  lineHeight: 1, letterSpacing: "-0.05em", pointerEvents: "none",
                }}>{step.num}</span>

                <div style={{ position: "relative", zIndex: 1 }}>
                  <span style={{ fontSize: 36, display: "block", marginBottom: 20 }}>{step.icon}</span>
                  <div style={{
                    display: "inline-flex", alignItems: "center", gap: 8,
                    background: ACCENT_SOFT, borderRadius: 8, padding: "4px 12px", marginBottom: 16,
                  }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: ACCENT, letterSpacing: "0.04em" }}>Paso {step.num}</span>
                  </div>
                  <p style={{ fontWeight: 800, fontSize: 20, color: TEXT, marginBottom: 10, lineHeight: 1.2 }}>{step.title}</p>
                  <p style={{ fontSize: 14.5, color: TEXT_SEC, lineHeight: 1.7, margin: 0 }}>{step.desc}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={0.4}>
          <div style={{ textAlign: "center", marginTop: 56 }}>
            <a href="/login" style={{
              display: "inline-flex", alignItems: "center", gap: 10,
              background: GRADIENT, color: "#fff", fontWeight: 800, fontSize: 16,
              padding: "16px 40px", borderRadius: R, border: "none", textDecoration: "none",
              boxShadow: `0 4px 32px ${ACCENT_GLOW}`, transition: "transform 0.2s",
            }}
              onMouseEnter={e => e.currentTarget.style.transform = "translateY(-2px)"}
              onMouseLeave={e => e.currentTarget.style.transform = "translateY(0)"}>
              Empezá ahora — es gratis
              <ArrowRight />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ─── STATS ───────────────────────────────────────────────────────────────────

function AnimatedNumber({ value, suffix = "" }) {
  const ref = useRef(null);
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        let start = 0;
        const duration = 1500;
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min((now - t0) / duration, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          setDisplay(Math.round(ease * value));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        obs.disconnect();
      }
    }, { threshold: 0.3 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [value]);
  return <span ref={ref}>{display.toLocaleString("es-AR")}{suffix}</span>;
}

function Stats() {
  const stats = [
    { value: 0, suffix: "%", label: "Comisiones por pedido" },
    { value: 10, suffix: " min", label: "Configuracion inicial" },
    { value: 24, suffix: "/7", label: "Sistema siempre online" },
    { value: 100, suffix: "%", label: "Tuyo, sin intermediarios" },
  ];
  return (
    <section style={{ padding: "80px 24px" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16,
        }}>
          {stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 0.1}>
              <div style={{
                textAlign: "center", padding: "36px 20px",
                background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: R + 4,
              }}>
                <div style={{
                  fontSize: "clamp(2rem, 4vw, 2.8rem)", fontWeight: 900, letterSpacing: "-0.04em",
                  background: GRADIENT_TEXT, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text",
                  marginBottom: 8, lineHeight: 1.1,
                }}>
                  <AnimatedNumber value={s.value} suffix={s.suffix} />
                </div>
                <p style={{ fontSize: 14, color: TEXT_SEC, fontWeight: 600, margin: 0 }}>{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── BENEFITS ────────────────────────────────────────────────────────────────

const BENEFITS = [
  { icon: <IconShield />, title: "Sin comisiones por pedido", desc: "Precio fijo. Cada pedido que entre es 100% tuyo, sin porcentajes ni sorpresas.", color: "#00B894" },
  { icon: <IconZap />, title: "Facil de usar desde el celular", desc: "Panel mobile-first. Administras todo desde el telefono, sin instalar aplicaciones.", color: "#FDCB6E" },
  { icon: <IconCard />, title: "MercadoPago integrado", desc: "Acepta pagos con tarjeta y transferencia directo en el checkout del cliente.", color: "#0984E3" },
  { icon: <IconHeadset />, title: "Soporte real incluido", desc: "No un bot. Soporte humano por WhatsApp. Te ayudamos a configurar todo desde el dia uno.", color: "#FD79A8" },
];

function Benefits() {
  return (
    <section style={{ padding: "100px 24px", background: BG_DARK, borderTop: `1px solid ${BORDER}` }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <Reveal>
          <div style={{ marginBottom: 64, maxWidth: 560 }}>
            <span style={{ display: "inline-block", fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: ACCENT, marginBottom: 16 }}>Por qué PedidoSimple</span>
            <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 2.6rem)", fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.035em", color: TEXT, margin: 0 }}>
              Pensado para comercios que quieren crecer
            </h2>
          </div>
        </Reveal>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
          {BENEFITS.map((b, i) => (
            <Reveal key={b.title} delay={i * 0.08}>
              <BenefitCard {...b} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function BenefitCard({ icon, title, desc, color }) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: "flex", gap: 18, alignItems: "flex-start",
        background: hov ? BG_CARD_HOVER : BG_CARD,
        border: `1px solid ${hov ? BORDER_HOVER : BORDER}`,
        borderRadius: R + 4, padding: "28px 24px",
        transition: "all 0.25s ease", cursor: "default",
      }}
    >
      <div style={{
        width: 44, height: 44, borderRadius: 12,
        background: `${color}15`, border: `1px solid ${color}25`,
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0, color: color, marginTop: 2,
      }}>
        {icon}
      </div>
      <div>
        <p style={{ fontWeight: 800, fontSize: 15, color: TEXT, marginBottom: 6, lineHeight: 1.3 }}>{title}</p>
        <p style={{ fontSize: 14, color: TEXT_SEC, lineHeight: 1.7, margin: 0 }}>{desc}</p>
      </div>
    </div>
  );
}

// ─── CTA FINAL ───────────────────────────────────────────────────────────────

function CtaFinal() {
  return (
    <section style={{ padding: "100px 24px", position: "relative", overflow: "hidden" }}>
      <GradientBlob top="-30%" left="30%" size={700} color1="rgba(108,92,231,0.2)" color2="rgba(253,121,168,0.08)" />
      <div style={{ position: "relative", zIndex: 1, maxWidth: 700, margin: "0 auto", textAlign: "center" }}>
        <Reveal>
          <h2 style={{
            fontSize: "clamp(2rem, 4vw, 3rem)", fontWeight: 900, lineHeight: 1.1,
            letterSpacing: "-0.04em", color: TEXT, marginBottom: 20,
          }}>
            Empezá a recibir pedidos
            <br />
            <span style={{ background: GRADIENT_TEXT, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>hoy mismo</span>
          </h2>
        </Reveal>
        <Reveal delay={0.1}>
          <p style={{ fontSize: 16, color: TEXT_SEC, lineHeight: 1.7, maxWidth: 460, margin: "0 auto 40px" }}>
            Configuracion en menos de 10 minutos. Sin tarjeta de credito.
          </p>
        </Reveal>
        <Reveal delay={0.2}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center" }}>
            <a href="/login" style={{
              display: "inline-flex", alignItems: "center", gap: 10,
              background: GRADIENT, color: "#fff", fontWeight: 800, fontSize: 17,
              padding: "18px 44px", borderRadius: R, border: "none", textDecoration: "none",
              boxShadow: `0 4px 40px ${ACCENT_GLOW}`, transition: "transform 0.2s, box-shadow 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = `0 8px 48px rgba(108,92,231,0.55)`; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = `0 4px 40px ${ACCENT_GLOW}`; }}>
              Crear mi cuenta gratis
              <ArrowRight />
            </a>
            <a href="/menu/pizzeria-test-qa" style={{
              display: "inline-flex", alignItems: "center", gap: 8,
              background: "rgba(255,255,255,0.05)", color: TEXT, fontWeight: 700, fontSize: 16,
              padding: "17px 36px", borderRadius: R, border: `1.5px solid rgba(255,255,255,0.12)`,
              textDecoration: "none", transition: "border-color 0.2s",
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.3)"}
              onMouseLeave={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.12)"}>
              Ver menu de ejemplo
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ─── FOOTER ──────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer style={{ padding: "40px 24px", borderTop: `1px solid ${BORDER}` }}>
      <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <LogoMark size={24} />
          <span style={{ fontWeight: 800, fontSize: 15, color: TEXT, letterSpacing: "-0.03em" }}>PedidoSimple</span>
          <span style={{ color: TEXT_DIM, fontSize: 13, marginLeft: 8 }}>© {new Date().getFullYear()}</span>
        </div>
        <nav style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", alignItems: "center" }}>
          {[
            { label: "Ingresar", href: "/login" },
            { label: "Ver demo", href: "/menu/pizzeria-test-qa" },
          ].map(({ label, href }) => (
            <a key={href} href={href} style={{ fontSize: 13, fontWeight: 600, color: TEXT_DIM, textDecoration: "none", transition: "color 0.2s" }}
              onMouseEnter={e => e.currentTarget.style.color = TEXT}
              onMouseLeave={e => e.currentTarget.style.color = TEXT_DIM}>
              {label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

// ─── ICONS ───────────────────────────────────────────────────────────────────

function IconMenu() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h10" /></svg>;
}
function IconBell() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>;
}
function IconScooter() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="5.5" cy="17.5" r="2.5" /><circle cx="18.5" cy="17.5" r="2.5" /><path d="M15 17.5H8M8 17.5V9l4-2 3 4h3" /><path d="M12 7V3" /></svg>;
}
function IconTable() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9h18M3 15h18M9 3v18M15 3v18" /><rect x="3" y="3" width="18" height="18" /></svg>;
}
function IconLocation() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>;
}
function IconBuilding() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" /></svg>;
}
function IconShield() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></svg>;
}
function IconZap() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>;
}
function IconCard() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></svg>;
}
function IconHeadset() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>;
}
function IconPlay() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polygon points="10 8 16 12 10 16 10 8" /></svg>;
}
function ArrowRight() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>;
}
function LogoMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="8" fill="url(#lg)" />
      <path d="M8 11h16M8 16h12M8 21h14" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <defs><linearGradient id="lg" x1="0" y1="0" x2="32" y2="32"><stop stopColor="#6C5CE7" /><stop offset="1" stopColor="#A29BFE" /></linearGradient></defs>
    </svg>
  );
}
