import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, renderCommerceMenuHtml, mapComercioDbRowToModel, normalizeComercioContacto, mapComercioModelToDbRow } from '../server/lib/utils.js';

test('escapeHtml escapa caracteres especiales para prevenir inyecciones', () => {
  assert.equal(escapeHtml('<script>alert("xss")</script>'), '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  assert.equal(escapeHtml("Pizzería 'El Último' & Don Juan"), "Pizzería &#039;El Último&#039; &amp; Don Juan");
});

test('renderCommerceMenuHtml reemplaza metadatos estáticos con datos del comercio', () => {
  const sampleTemplate = `<!DOCTYPE html>
<html lang="es-AR">
<head>
  <title>Menú digital con QR y pedidos por WhatsApp | PedidoSimple</title>
  <meta name="description" content="Creá un menú digital con QR y recibí pedidos online sin comisión." />
  <meta name="robots" content="noindex, follow" />
  <link rel="canonical" href="https://pedidosimple.online/" />
  <meta property="og:url" content="https://pedidosimple.online/" />
  <meta property="og:site_name" content="PedidoSimple" />
  <meta property="og:title" content="Menú digital con QR y pedidos por WhatsApp | PedidoSimple" />
  <meta property="og:description" content="Creá tu menú digital con QR y gestioná pedidos." />
  <meta property="og:image" content="https://pedidosimple.online/landing-hero-restaurant.jpg" />
  <meta property="og:image:alt" content="PedidoSimple landing" />
  <meta property="og:image:width" content="1600" />
  <meta property="og:image:height" content="1600" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta name="twitter:title" content="Menú digital con QR y pedidos por WhatsApp | PedidoSimple" />
  <meta name="twitter:description" content="Creá tu menú con QR." />
  <meta name="twitter:image" content="https://pedidosimple.online/landing-hero-restaurant.jpg" />
  <meta name="twitter:image:alt" content="PedidoSimple landing" />
  <script id="pedidosimple-structured-data" type="application/ld+json">{"@context":"https://schema.org"}</script>
</head>
<body><div id="root"></div></body>
</html>`;

  const comercio = {
    nombre: 'Soda Tome y jale',
    descripcion: 'Las mejores comidas caseras y bebidas frescas.',
    slug: 'soda-tome-y-jale',
  };

  const result = renderCommerceMenuHtml({
    templateHtml: sampleTemplate,
    comercio,
    origin: 'https://pedidosimple.online',
    slug: 'soda-tome-y-jale',
  });

  // Título
  assert.match(result, /<title>Menú online de Soda Tome y jale<\/title>/);
  assert.match(result, /<meta\s+property=["']og:title["']\s+content=["']Menú online de Soda Tome y jale["']/);
  assert.match(result, /<meta\s+name=["']twitter:title["']\s+content=["']Menú online de Soda Tome y jale["']/);

  // Descripción
  assert.match(result, /<meta\s+property=["']og:description["']\s+content=["']Las mejores comidas caseras y bebidas frescas\.["']/);
  assert.match(result, /<meta\s+name=["']description["']\s+content=["']Las mejores comidas caseras y bebidas frescas\.["']/);

  // Imagen: debe apuntar al endpoint binario del comercio con formato PNG y secure_url
  assert.match(result, /<meta\s+property=["']og:image["']\s+content=["']https:\/\/pedidosimple\.online\/api\/public\/comercios\/soda-tome-y-jale\/og-image\.png["']/);
  assert.match(result, /<meta\s+property=["']og:image:secure_url["']\s+content=["']https:\/\/pedidosimple\.online\/api\/public\/comercios\/soda-tome-y-jale\/og-image\.png["']/);
  assert.match(result, /<meta\s+name=["']twitter:image["']\s+content=["']https:\/\/pedidosimple\.online\/api\/public\/comercios\/soda-tome-y-jale\/og-image\.png["']/);
  assert.match(result, /<meta\s+property=["']og:image:alt["']\s+content=["']Logo de Soda Tome y jale["']/);

  // Dimensiones y tipo para WhatsApp
  assert.match(result, /<meta\s+property=["']og:image:width["']\s+content=["']400["']/);
  assert.match(result, /<meta\s+property=["']og:image:height["']\s+content=["']400["']/);
  assert.match(result, /<meta\s+property=["']og:image:type["']\s+content=["']image\/png["']/);

  // URL canónica
  assert.match(result, /<link\s+rel=["']canonical["']\s+href=["']https:\/\/pedidosimple\.online\/menu\/soda-tome-y-jale["']/);
  assert.match(result, /<meta\s+property=["']og:url["']\s+content=["']https:\/\/pedidosimple\.online\/menu\/soda-tome-y-jale["']/);
  assert.match(result, /<meta\s+property=["']og:site_name["']\s+content=["']Soda Tome y jale["']/);

  // Robots
  assert.match(result, /<meta\s+name=["']robots["']\s+content=["']index, follow, max-image-preview:large/);

  // JSON-LD estructurado
  assert.match(result, /"@type":"Restaurant"/);
  assert.match(result, /"name":"Soda Tome y jale"/);
});

test('renderCommerceMenuHtml usa fallback amigable cuando no hay descripción cargada', () => {
  const sampleTemplate = `<title>Default</title><meta name="description" content="default" /><meta property="og:description" content="default" />`;
  const comercio = {
    nombre: 'Burger King',
    descripcion: '',
    slug: 'burger-king',
  };

  const result = renderCommerceMenuHtml({
    templateHtml: sampleTemplate,
    comercio,
    origin: 'https://pedidosimple.online',
    slug: 'burger-king',
  });

  assert.match(result, /Menú online de Burger King\. Hacé tu pedido online por WhatsApp o en la app\./);
});

test('decodificación de imagen base64 para el endpoint og-image', () => {
  const sampleBase64Png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const match = sampleBase64Png.match(/^data:([^;]+);base64,(.+)$/);
  assert.ok(match);
  assert.equal(match[1], 'image/png');
  const buffer = Buffer.from(match[2], 'base64');
  assert.ok(buffer instanceof Buffer);
  assert.equal(buffer.length > 0, true);
  // PNG signature
  assert.equal(buffer[0], 0x89);
  assert.equal(buffer[1], 0x50);
});

test('noIndexPaths no bloquea /menu/:slug pero sí bloquea /menu exacto', () => {
  const noIndexPaths = ["/login", "/crear-comercio", "/delivery", "/mozo", "/panel", "/mesas", "/suscripcion-exitosa", "/recuperar-cuenta", "/restablecer-contrasena", "/verificar-email", "/menu", "/seguimiento"];
  const checkNoIndex = (requestPath) => noIndexPaths.some((pathPrefix) => {
    if (pathPrefix === "/menu") return requestPath === "/menu";
    return requestPath === pathPrefix || requestPath.startsWith(`${pathPrefix}/`);
  });

  assert.equal(checkNoIndex("/menu"), true);
  assert.equal(checkNoIndex("/menu/soda-tome-y-jale"), false);
  assert.equal(checkNoIndex("/panel"), true);
  assert.equal(checkNoIndex("/login"), true);
});

test('mapComercioDbRowToModel recupera logo_url completo desde contacto_json si row.logo_url fue truncado', () => {
  const fullLogo = 'data:image/png;base64,' + 'A'.repeat(100000);
  const truncatedLogo = fullLogo.slice(0, 65535);

  const row = {
    id: 1,
    nombre: 'Soda Tome y jale',
    logo_url: truncatedLogo,
    contacto_json: JSON.stringify({ logoUrl: fullLogo }),
  };

  const model = mapComercioDbRowToModel(row);
  assert.equal(model.logoUrl, fullLogo);
  assert.equal(model.logoUrl.length, 100022);
});

test('soporte para logo circular o cuadrado en persistencia y modelos', () => {
  // 1. Por defecto es circular
  assert.equal(normalizeComercioContacto({}).logoForma, 'circular');
  assert.equal(mapComercioDbRowToModel({ contacto_json: '{}' }).logoForma, 'circular');

  // 2. Cuadrado se normaliza y persiste
  const contactoCuadrado = normalizeComercioContacto({ logoForma: 'cuadrado' });
  assert.equal(contactoCuadrado.logoForma, 'cuadrado');

  const row = mapComercioModelToDbRow({
    id: 1,
    nombre: 'Soda Tome y jale',
    logoForma: 'cuadrado',
    contacto: { logoForma: 'cuadrado' },
  });
  const parsedContacto = JSON.parse(row.contacto_json);
  assert.equal(parsedContacto.logoForma, 'cuadrado');

  const deserialized = mapComercioDbRowToModel(row);
  assert.equal(deserialized.logoForma, 'cuadrado');
});



