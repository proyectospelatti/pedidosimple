import { chromium } from 'playwright';
import fs from 'fs';

const PIZZERIA = {
  nombre: 'Pizzeria Test QA',
  usuario: 'pizzeria_test_qa',
  password: 'test1234',
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const report = [];

  try {
    console.log("1. Ingresando como superadmin y configurando Pizzeria...");
    await page.goto('http://localhost:5173');
    
    // Login as SuperAdmin
    await page.getByPlaceholder('Ej: parrilla').fill('admin');
    await page.locator('input[type="password"]').fill('admin123');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    
    // Wait for "Comercios" to appear
    await page.waitForTimeout(2000);
    const heading = page.getByRole('heading', { name: 'Comercios' });
    
    // Check if Pizzeria already exists
    const existe = await page.getByText(PIZZERIA.nombre).isVisible().catch(() => false);
    if (!existe) {
      console.log("Creando Pizzeria Test QA...");
      await page.getByRole('button', { name: '+ Nuevo comercio' }).click();
      await page.getByPlaceholder('La Parrilla del Sur').fill(PIZZERIA.nombre);
      await page.getByPlaceholder('PS').fill('PT');
      await page.getByPlaceholder('Breve descripcion').fill('Comercio de prueba QA');
      await page.getByPlaceholder('parrilla_centro').fill(PIZZERIA.usuario);
      await page.locator('input[placeholder="Contrasena inicial"]').fill(PIZZERIA.password);
      await page.locator('input[placeholder="Repetir contrasena"]').fill(PIZZERIA.password);
      await page.getByRole('button', { name: /crear comercio/i }).click();
      await page.waitForTimeout(3000);
    }
    
    await page.getByRole('button', { name: /cerrar sesion/i }).click();
    await page.waitForTimeout(1000);

    console.log("2. Ingresando como Pizzeria...");
    await page.getByPlaceholder('Ej: parrilla').fill(PIZZERIA.usuario);
    await page.locator('input[type="password"]').fill(PIZZERIA.password);
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.waitForTimeout(3000);

    console.log("3. Navegando a 'Mesas'...");
    // Try to find the Mesas button
    const mesasButton = page.locator('text=Mesas').first();
    if (await mesasButton.count() > 0) {
      await mesasButton.click();
    } else {
      console.log("Boton mesas no encontrado, yendo por URL /mesas");
      await page.goto('http://localhost:5173/mesas');
    }
    await page.waitForTimeout(2000);

    console.log("4. Buscando 'Editar layout'...");
    const editLayoutBtn = page.locator('text=Editar layout, text=Modo Edicion').first();
    if (await editLayoutBtn.count() > 0) {
      await editLayoutBtn.click();
    } else {
      console.log("Boton Editar layout no encontrado");
    }
    await page.waitForTimeout(2000);

    console.log("Tomando screenshot del layout...");
    await page.screenshot({ path: 'C:\\Users\\Lucas Pelatti\\Desktop\\Gestor-de-pedidos-gh\\layout_test.png' });

    console.log("Preparando pruebas de interaccion...");
    const gridContainer = page.locator('.react-transform-component, .layout-grid, [id="layout-grid"], .grid-container, .react-transform-wrapper').first();
    
    if (await gridContainer.count() === 0) {
      throw new Error("No se encontro el contenedor del grid para hacer pruebas.");
    }

    console.log("-> Probando Zoom con scroll del mouse");
    try {
      await gridContainer.hover();
      await page.mouse.wheel(0, -100);
      await page.waitForTimeout(500);
      report.push("Zoom con scroll: SI (se envio evento de scroll sin errores)");
    } catch(e) {
      report.push("Zoom con scroll: NO (" + e.message + ")");
    }

    console.log("-> Probando Pan con Ctrl+drag / arrastrar grid");
    try {
      const box = await gridContainer.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.keyboard.down('Control');
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2 + 100);
      await page.mouse.up();
      await page.keyboard.up('Control');
      await page.waitForTimeout(500);
      report.push("Pan con Ctrl+drag: SI (se enviaron eventos sin errores)");
    } catch(e) {
      report.push("Pan con Ctrl+drag: NO (" + e.message + ")");
    }

    console.log("-> Probando click en una mesa para seleccionarla");
    const mesa = page.locator('.mesa, [class*="Mesa"], .table-item').first();
    if (await mesa.count() > 0) {
      await mesa.click();
      report.push("Click en mesa: SI (mesa clickeada)");
      
      console.log("-> Verificando panel de edición");
      const panel = page.locator('text=Configurar Mesa, text=Panel de edición, .edit-panel').first();
      if (await panel.isVisible({ timeout: 2000 }).catch(()=>false)) {
        report.push("Panel de edición aparece al seleccionar mesa: SI");
      } else {
        report.push("Panel de edición aparece al seleccionar mesa: NO (no apareció en pantalla)");
      }

      console.log("-> Probando arrastrar una mesa");
      try {
        const mbox = await mesa.boundingBox();
        await page.mouse.move(mbox.x + mbox.width / 2, mbox.y + mbox.height / 2);
        await page.mouse.down();
        
        await page.mouse.move(mbox.x + mbox.width / 2 + 50, mbox.y + mbox.height / 2 + 50);
        
        console.log("-> Verificando grid azul al arrastrar");
        const gridClasses = await gridContainer.getAttribute('class');
        const gridStyles = await gridContainer.getAttribute('style');
        
        // Let's also check a generic blue color in styles or 'dragging' class
        if ((gridClasses && (gridClasses.includes('blue') || gridClasses.includes('dragging') || gridClasses.includes('active'))) || 
            (gridStyles && (gridStyles.includes('blue') || gridStyles.includes('rgb(0, 0, 255)')))) {
          report.push("Grid se pone azul al arrastrar: SI");
        } else {
          report.push("Grid se pone azul al arrastrar: NO (no se detectaron clases ni estilos 'blue', 'dragging' o 'active' en el contenedor)");
        }

        await page.mouse.up();
        report.push("Arrastrar mesa: SI (movimiento ejecutado)");
      } catch(e) {
        report.push("Arrastrar mesa: NO (" + e.message + ")");
      }
    } else {
      // Intentar crear una mesa si hay un boton
      const addMesaBtn = page.locator('button:has-text("+ Mesa"), button:has-text("Agregar Mesa")').first();
      if (await addMesaBtn.count() > 0) {
        await addMesaBtn.click();
        await page.waitForTimeout(1000);
        const mesa2 = page.locator('.mesa, [class*="Mesa"], .table-item').first();
        if (await mesa2.count() > 0) {
          await mesa2.click();
          report.push("Click en mesa (creada ahora): SI");
        } else {
          report.push("Click en mesa: FALLO (se intento crear mesa pero no aparecio)");
        }
      } else {
        report.push("No se encontraron mesas ni el boton para crear mesas para la prueba.");
      }
    }

    console.log("-> Probando controles de zoom");
    const zoomIn = page.locator('button:has-text("+"), [aria-label="Zoom in"], [aria-label="Zoom In"]').first();
    const zoomOut = page.locator('button:has-text("-"), [aria-label="Zoom out"], [aria-label="Zoom Out"]').first();
    const zoomReset = page.locator('button:has-text("%"), [aria-label="Reset zoom"]').first();
    
    if (await zoomIn.count() > 0 && await zoomOut.count() > 0) {
      await zoomIn.click();
      await zoomOut.click();
      if (await zoomReset.count() > 0) await zoomReset.click();
      report.push("Controles de zoom (+/- y %): SI");
    } else {
      report.push("Controles de zoom (+/- y %): NO (no se encontraron en el DOM)");
    }

    console.log("-> Verificando minimapa");
    const minimap = page.locator('.minimapa, [class*="minimap"], #minimap').first();
    if (await minimap.count() > 0) {
      if (await minimap.isVisible()) {
        report.push("Minimapa se muestra: SI");
      } else {
        report.push("Minimapa se muestra: NO (elemento en DOM pero no visible)");
      }
    } else {
      report.push("Minimapa se muestra: NO (no se encontró en el DOM)");
    }

  } catch (err) {
    console.error("Error durante las pruebas:", err);
    report.push("ERROR DE EJECUCION: " + err.message);
  } finally {
    fs.writeFileSync('C:\\Users\\Lucas Pelatti\\Desktop\\Gestor-de-pedidos-gh\\reporte_pruebas.txt', report.join('\n'));
    console.log("Reporte guardado en reporte_pruebas.txt");
    await browser.close();
  }
})();
