import { createServer } from 'vite';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Use the actual landing component: search engines and visitors see the same copy.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { default: Landing, FAQS } = await server.ssrLoadModule('/src/Landing.jsx');
  const template = await readFile('dist/index.html', 'utf8');
  await writeFile('dist/app-shell.html', template.replace('content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"', 'content="noindex, follow"'));
  const assets = await readdir('dist/assets');
  const styles = assets.filter(name => /^(Landing|index)-.*\.css$/.test(name)).map(name => `<link rel="stylesheet" href="/assets/${name}">`).join('');
  for (const [route, catalog] of [['', false], ['funciones', true]]) {
    const markup = renderToStaticMarkup(React.createElement(Landing, { catalog }));
    let html = template.replace(/<div id="root">[\s\S]*?<\/div>\s*(?=<\/body>|<script)/, `<div id="root">${markup}</div>`);
    html = html.replace('</head>', styles + '</head>').replace('<body>', '<body class="landing-route-active">');
    html = html.replaceAll('Menú digital y pedidos para restaurantes | PedidoSimple', 'Menú Online y Carta Virtual QR para Restaurantes | PedidoSimple');
    html = html.replace(/(<script id="pedidosimple-structured-data"[^>]*>)([\s\S]*?)(<\/script>)/, (_, start, json, end) => {
      const data = JSON.parse(json);
      const page = data['@graph'].find(item => item['@type'] === 'WebPage');
      if (catalog) {
        page.url = 'https://pedidosimple.online/funciones/';
        page['@id'] = page.url + '#webpage';
        page.name = 'Funciones para tu comercio | PedidoSimple';
      }
      const faq = data['@graph'].find(item => item['@type'] === 'FAQPage');
      faq.mainEntity = FAQS.map(([name, answer]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: answer } }));
      if (catalog) data['@graph'] = data['@graph'].filter(item => item['@type'] !== 'FAQPage');
      // Prices are administered dynamically; do not publish stale build-time offers.
      const app = data['@graph'].find(item => item['@type'] === 'SoftwareApplication');
      delete app.offers;
      app.featureList.push('Pedidos por WhatsApp o desde la aplicación');
      return start + JSON.stringify(data).replace(/</g, '\\u003c') + end;
    });
    if (catalog) {
      html = html.replace(/<title>.*?<\/title>/, '<title>Funciones para tu comercio | PedidoSimple</title>')
        .replace('<link rel="canonical" href="https://pedidosimple.online/"', '<link rel="canonical" href="https://pedidosimple.online/funciones/"')
        .replace('property="og:url" content="https://pedidosimple.online/"', 'property="og:url" content="https://pedidosimple.online/funciones/"');
      await mkdir('dist/funciones', { recursive: true });
    }
    await writeFile(`dist/${route ? route + '/' : ''}index.html`, html);
  }
} finally { await server.close(); }
