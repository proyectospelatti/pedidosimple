import { useEffect, useState, useRef } from 'react';

export default function LandingView({ onGoToAdmin, onGoToDelivery }) {
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoStep, setDemoStep] = useState(1);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [showDemoResult, setShowDemoResult] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Particles logic
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let particles = [];
    const particleCount = 50;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    const createParticle = () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 3 + 1,
      speedX: (Math.random() - 0.5) * 0.5,
      speedY: (Math.random() - 0.5) * 0.5,
      opacity: Math.random() * 0.5 + 0.1,
      color: Math.random() > 0.5 ? '#f97316' : '#06b6d4'
    });

    const init = () => {
      particles = Array.from({ length: particleCount }, createParticle);
    };

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fill();

        particles.forEach(p2 => {
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist < 150) {
            ctx.beginPath();
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = 0.1 * (1 - dist / 150);
            ctx.lineWidth = 0.5;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        });
      });
      requestAnimationFrame(animate);
    };

    resize();
    init();
    animate();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  // Intersection Observer for animations
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('visible');
      });
    }, { threshold: 0.1 });

    document.querySelectorAll('.animate-on-scroll, .animate-on-scale').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const toggleProduct = (id) => {
    setSelectedProducts(prev => 
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const nextDemoStep = () => {
    if (demoStep < 3) {
      setDemoStep(s => s + 1);
    } else {
      setShowDemoResult(true);
      setTimeout(() => {
        setShowDemoResult(false);
        setDemoStep(1);
        setSelectedProducts([]);
      }, 3000);
    }
  };

  return (
    <div className="landing-root">
      <style>{`
        :root {
          --primary: #f97316;
          --primary-dark: #ea580c;
          --secondary: #0f172a;
          --accent: #06b6d4;
          --text: #1e293b;
          --text-muted: #64748b;
          --bg: #fafbfc;
          --bg-alt: #f1f5f9;
          --border: #e2e8f0;
          --shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
          --radius: 12px;
          --ease-out: cubic-bezier(0.25, 0.46, 0.45, 0.94);
        }

        [data-theme="dark"] {
          --text: #f1f5f9;
          --bg: #09090b;
          --bg-alt: #18181b;
          --border: #27272a;
        }

        .landing-root {
          font-family: var(--font-sans, "Nunito", ui-sans-serif, system-ui, sans-serif);
          color: var(--text);
          background: var(--bg);
          line-height: 1.6;
          overflow-x: hidden;
        }

        .container { max-width: 1200px; margin: 0 auto; padding: 0 24px; }

        /* Navbar */
        .nav {
          position: fixed; top: 20px; left: 50%; transform: translateX(-50%);
          z-index: 1000; background: rgba(255,255,255,0.8); backdrop-filter: blur(12px);
          border: 1px solid var(--border); border-radius: 100px; padding: 0 24px;
          display: flex; align-items: center; justify-content: space-between; height: 60px;
          width: 90%; max-width: 1100px; box-shadow: var(--shadow);
        }
        [data-theme="dark"] .nav { background: rgba(15,23,42,0.8); }

        .nav-logo { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 1.1rem; }
        .nav-logo svg { width: 28px; height: 28px; background: var(--primary); border-radius: 8px; padding: 5px; color: white; }
        
        .nav-links { display: flex; align-items: center; gap: 24px; }
        .nav-links a { font-size: 0.9rem; font-weight: 500; color: var(--text-muted); transition: 0.2s; }
        .nav-links a:hover { color: var(--primary); }

        .btn { padding: 10px 20px; border-radius: 100px; font-weight: 600; cursor: pointer; transition: 0.3s; border: none; font-size: 0.85rem; }
        .btn-primary { background: var(--primary); color: white; box-shadow: 0 4px 12px rgba(249,115,22,0.3); }
        .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(249,115,22,0.4); }

        /* Hero */
        .hero { min-height: 90vh; display: flex; align-items: center; position: relative; padding-top: 80px; }
        #particles-canvas { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
        
        .hero-content { display: grid; grid-template-columns: 1fr 1fr; gap: 60px; align-items: center; position: relative; z-index: 1; }
        @media (max-width: 900px) { .hero-content { grid-template-columns: 1fr; text-align: center; } .hero-desc { margin: 0 auto 32px; } }

        .hero h1 { font-size: clamp(2.5rem, 5vw, 4rem); line-height: 1.1; margin-bottom: 24px; font-weight: 800; }
        .text-gradient { background: linear-gradient(135deg, var(--primary), var(--accent)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .hero-desc { font-size: 1.1rem; color: var(--text-muted); margin-bottom: 32px; max-width: 500px; }

        /* Animations */
        .animate-on-scroll { opacity: 0; transform: translateY(30px); transition: 0.8s var(--ease-out); }
        .animate-on-scroll.visible { opacity: 1; transform: translateY(0); }

        /* Demo */
        .demo-box { background: var(--bg); border: 1px solid var(--border); border-radius: 20px; padding: 24px; box-shadow: var(--shadow); margin-top: 40px; }
        .demo-grid { display: flex; gap: 12px; margin: 20px 0; }
        .demo-item { flex: 1; padding: 16px; border: 1.5px solid var(--border); border-radius: 12px; text-align: center; cursor: pointer; transition: 0.2s; }
        .demo-item.selected { border-color: var(--primary); background: var(--primary-light); background-color: rgba(249,115,22,0.05); }
        .demo-result { padding: 12px; background: #ecfccb; border-radius: 10px; margin-top: 15px; font-weight: 600; text-align: center; }

        /* Sections */
        .section { padding: 100px 0; border-top: 1px solid var(--border); }
        .section-header { text-align: center; margin-bottom: 60px; }
        .section-header h2 { font-size: 2.5rem; margin-bottom: 16px; }

        .features-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px; }
        .feature-card { padding: 32px; border: 1px solid var(--border); border-radius: 20px; transition: 0.3s; }
        .feature-card:hover { transform: translateY(-5px); border-color: var(--primary); }
        .feature-icon { font-size: 2rem; margin-bottom: 20px; }

        .pricing-card { max-width: 400px; margin: 0 auto; padding: 48px; border: 2px solid var(--primary); border-radius: 24px; text-align: center; }
        .price { font-size: 3.5rem; font-weight: 800; margin: 20px 0; }
        .price span { font-size: 1rem; color: var(--text-muted); }

        .footer { padding: 60px 0; background: var(--secondary); color: white; text-align: center; }
      `}</style>

      <header className="nav">
        <div className="nav-logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" /></svg>
          <span>Pedidosimple</span>
        </div>
        <nav className="nav-links">
          <a href="#features">Funciones</a>
          <a href="#pricing">Precios</a>
          <button onClick={onGoToAdmin} className="btn" style={{background:'transparent', color:'var(--text)'}}>Ingresar</button>
          <button onClick={onGoToAdmin} className="btn btn-primary">Empezar</button>
        </nav>
      </header>

      <section className="hero">
        <canvas ref={canvasRef} id="particles-canvas"></canvas>
        <div className="container hero-content">
          <div className="hero-text">
            <h1 className="animate-on-scroll">
              Gestiona tus pedidos <span className="text-gradient">y tu delivery</span> sin vueltas
            </h1>
            <p className="hero-desc animate-on-scroll delay-1">
              La plataforma que usan +150 comercios para vender directo, sin comisiones y con seguimiento en tiempo real.
            </p>
            <div className="hero-ctas animate-on-scroll delay-2">
              <button onClick={onGoToAdmin} className="btn btn-primary" style={{padding:'16px 32px'}}>🚀 Prueba gratis 1 mes</button>
            </div>

            <div className="demo-box animate-on-scroll delay-3">
              <div style={{display:'flex', justifyContent:'space-between', fontSize:'0.8rem', fontWeight:700}}>
                <span>DEMO INTERACTIVA</span>
                <span>PASO {demoStep}/3</span>
              </div>
              <div className="demo-grid">
                {[
                  {id:'1', icon:'🍕', name:'Pizza'},
                  {id:'2', icon:'🍔', name:'Burger'},
                  {id:'3', icon:'🥤', name:'Bebida'}
                ].map(p => (
                  <div key={p.id} className={`demo-item ${selectedProducts.includes(p.id) ? 'selected' : ''}`} onClick={() => toggleProduct(p.id)}>
                    <div style={{fontSize:'1.5rem'}}>{p.icon}</div>
                    <div style={{fontSize:'0.7rem', fontWeight:600}}>{p.name}</div>
                  </div>
                ))}
              </div>
              <button 
                className="btn btn-primary" 
                style={{width:'100%', opacity: selectedProducts.length ? 1 : 0.5}}
                disabled={!selectedProducts.length || showDemoResult}
                onClick={nextDemoStep}
              >
                {showDemoResult ? '¡Enviado!' : demoStep === 3 ? 'Confirmar Pedido' : 'Siguiente'}
              </button>
              {showDemoResult && <div className="demo-result">✅ Pedido recibido! Preparando... ⏱️ 15 min</div>}
            </div>
          </div>
          
          <div className="hero-visual animate-on-scale" style={{display:'flex', justifyContent:'center'}}>
             <div style={{background:'white', borderRadius:24, padding:20, boxShadow:'0 20px 50px rgba(0,0,0,0.1)', width:'100%', maxWidth:350, border:'1px solid #eee'}}>
                <div style={{display:'flex', justifyContent:'space-between', marginBottom:20}}>
                   <div style={{fontWeight:800, color: 'var(--primary)'}}>Panel Control</div>
                   <div style={{fontSize:'0.8rem', color:'#999'}}>12:45 PM</div>
                </div>
                <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:20}}>
                   <div style={{background:'#f8fafc', padding:10, borderRadius:12, textAlign:'center'}}>
                      <div style={{fontSize:'1.2rem', fontWeight:800}}>23</div>
                      <div style={{fontSize:'0.6rem', color:'#999'}}>PEDIDOS</div>
                   </div>
                   <div style={{background:'#f8fafc', padding:10, borderRadius:12, textAlign:'center'}}>
                      <div style={{fontSize:'1.2rem', fontWeight:800}}>$85K</div>
                      <div style={{fontSize:'0.6rem', color:'#999'}}>VENTAS</div>
                   </div>
                </div>
                <div style={{display:'flex', gap:10, alignItems:'center', padding:12, border:'1px solid #eee', borderRadius:14, marginBottom:10}}>
                   <div style={{width:32, height:32, background:'#ffedd5', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center'}}>👤</div>
                   <div style={{flex:1}}><div style={{fontSize:'0.8rem', fontWeight:700}}>Maria G.</div><div style={{fontSize:'0.6rem', color:'#999'}}>Muzarella x2</div></div>
                   <div style={{fontWeight:700, fontSize:'0.8rem'}}>$5.000</div>
                </div>
             </div>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="container">
          <div className="section-header animate-on-scroll">
            <h2>Todo lo que necesitás</h2>
            <p>Sin apps de terceros. Sin comisiones por pedido.</p>
          </div>
          <div className="features-grid">
            <div className="feature-card animate-on-scroll">
              <div className="feature-icon">🔔</div>
              <h3>Notificaciones</h3>
              <p>Alertas instantáneas cuando llega un pedido a tu cocina.</p>
            </div>
            <div className="feature-card animate-on-scroll">
              <div className="feature-icon">📍</div>
              <h3>Seguimiento</h3>
              <p>Tus clientes ven en tiempo real el estado de su pedido.</p>
            </div>
            <div className="feature-card animate-on-scroll">
              <div className="feature-icon">🛵</div>
              <h3>Deliverys</h3>
              <p>Asigná pedidos a tus repartidores y controlá sus entregas.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="pricing">
        <div className="container">
           <div className="pricing-card animate-on-scale">
              <span style={{fontSize:'0.8rem', fontWeight:800, color:'var(--primary)'}}>PLAN ÚNICO</span>
              <div className="price">$20.000 <span>/mes</span></div>
              <p style={{color:'var(--text-muted)', marginBottom:30}}>Sin comisiones. Pedidos ilimitados. Soporte 24/7.</p>
              <button onClick={onGoToAdmin} className="btn btn-primary" style={{width:'100%', padding:16}}>Empezar Ahora</button>
           </div>
        </div>
      </section>

      <footer className="footer">
        <div className="container">
          <p>© {new Date().getFullYear()} Pedidosimple. Hecho en Argentina.</p>
          <div style={{marginTop:20, display:'flex', justifyContent:'center', gap:20, fontSize:'0.8rem', opacity:0.6}}>
            <a href="#" onClick={onGoToAdmin}>Panel Comercio</a>
            <a href="#" onClick={onGoToDelivery}>Acceso Delivery</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
