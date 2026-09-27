import QRCode from 'qrcode';
import fs from 'node:fs';

async function generate() {
  const qr = await QRCode.toDataURL('https://pedidosimple.online/menu/fuego-hamburguesas', {
    width: 600,
    margin: 2,
    color: { dark: '#0f172a', light: '#ffffff' }
  });

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cartelería QR para Mesas - PedidoSimple</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background: radial-gradient(circle at 50% 20%, #1e293b 0%, #0b0f19 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 20px;
      color: #0f172a;
    }
    .stand-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      filter: drop-shadow(0 25px 35px rgba(0, 0, 0, 0.5));
    }
    .card {
      background: #ffffff;
      width: 360px;
      border-radius: 26px;
      padding: 32px 28px 24px;
      text-align: center;
      position: relative;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.4);
    }
    .top-bar {
      position: absolute;
      top: 0; left: 0; right: 0; height: 8px;
      background: linear-gradient(90deg, #dc2626, #ea580c, #f59e0b);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #fef2f2;
      color: #dc2626;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
      padding: 6px 14px;
      border-radius: 9999px;
      border: 1px solid #fee2e2;
      margin-bottom: 14px;
    }
    .brand-title {
      font-size: 26px;
      font-weight: 900;
      color: #0f172a;
      letter-spacing: -0.5px;
      margin-bottom: 4px;
    }
    .brand-sub {
      font-size: 13.5px;
      color: #64748b;
      margin-bottom: 20px;
      font-weight: 500;
      line-height: 1.4;
    }
    .qr-frame {
      background: #f8fafc;
      border: 2px dashed #cbd5e1;
      border-radius: 22px;
      padding: 16px;
      display: inline-block;
      margin-bottom: 18px;
      box-shadow: inset 0 2px 6px rgba(0,0,0,0.03);
    }
    .qr-img {
      width: 220px;
      height: 220px;
      display: block;
      border-radius: 12px;
    }
    .steps {
      display: grid;
      gap: 9px;
      text-align: left;
      background: #f8fafc;
      padding: 14px 16px;
      border-radius: 16px;
      margin-bottom: 18px;
    }
    .step-item {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: #334155;
      font-weight: 600;
    }
    .step-num {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #dc2626;
      color: #ffffff;
      font-size: 11px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .table-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #0f172a;
      color: #ffffff;
      padding: 7px 16px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .footer-url {
      font-size: 11.5px;
      color: #94a3b8;
      font-weight: 600;
    }
    .acrylic-base {
      width: 280px;
      height: 16px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0.1) 100%);
      border-radius: 0 0 12px 12px;
      box-shadow: 0 15px 30px rgba(0,0,0,0.6);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-top: none;
      margin-top: -1px;
    }
  </style>
</head>
<body>
  <div class="stand-container">
    <div class="card">
      <div class="top-bar"></div>
      <div class="badge">📱 Menú Digital QR</div>
      <h1 class="brand-title">Fuego Burgers</h1>
      <p class="brand-sub">Escaneá con tu celular para ver la carta y pedir</p>
      
      <div class="qr-frame">
        <img class="qr-img" src="${qr}" alt="QR Fuego Burgers" />
      </div>

      <div class="steps">
        <div class="step-item">
          <span class="step-num">1</span>
          <span>Abrí la cámara de tu celular</span>
        </div>
        <div class="step-item">
          <span class="step-num">2</span>
          <span>Apuntá al código QR</span>
        </div>
        <div class="step-item">
          <span class="step-num">3</span>
          <span>Elegí tus platos y confirmá al instante</span>
        </div>
      </div>

      <div class="table-tag">📍 Mesa 04 • Salón Principal</div>
      <div class="footer-url">Sin descargar apps • pedidosimple.online</div>
    </div>
    <div class="acrylic-base"></div>
  </div>
</body>
</html>`;

  fs.writeFileSync('public/qr_stand_demo.html', html, 'utf8');
  console.log('Successfully created public/qr_stand_demo.html');
}

generate();
