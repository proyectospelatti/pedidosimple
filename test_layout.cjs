const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  try {
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
    const html = await page.content();
    fs.writeFileSync('C:\\Users\\Lucas Pelatti\\Desktop\\Gestor-de-pedidos-gh\\page_dump.html', html);
    await page.screenshot({ path: 'C:\\Users\\Lucas Pelatti\\Desktop\\Gestor-de-pedidos-gh\\screenshot.png' });
    console.log("Dump y captura generados.");
  } catch (err) {
    console.error(err);
  } finally {
    await browser.close();
  }
})();
