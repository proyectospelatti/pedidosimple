import { test, expect } from '@playwright/test';

test('Test Editor Layout Fixes', async ({ page }) => {
  // Use http://127.0.0.1:4173 to ensure playwright connects properly
  console.log('Navegando a la aplicación...');
  await page.goto('/');

  // 1. Login
  console.log('Haciendo login...');
  await page.fill('input[placeholder="Ej: parrilla"]', 'pizzeria_test_qa');
  await page.fill('input[type="password"]', 'demo123');
  await page.click('button:has-text("Ingresar")');

  // Esperar a que entre
  try {
    await page.waitForURL('**/', { timeout: 10000 });
    console.log('Login exitoso.');
  } catch (e) {
    console.log('Login timeout. Screenshot...');
    await page.screenshot({ path: 'test_login_timeout.png' });
    throw e;
  }

  // 2. Ir a Mesas -> Plano del salon
  console.log('Navegando a Mesas...');
  await page.click('button:has-text("Mesas")');
  console.log('Abriendo Plano del Salón...');
  await page.click('button:has-text("Plano del salón")');

  await page.waitForTimeout(2000); // Esperar que cargue el layout

  // 3. Crear una mesa con el botón "+ Mesa"
  console.log('Creando mesa nueva...');
  await page.click('button:has-text("+ Mesa")');
  await page.waitForTimeout(1000);

  // 4. Hacer CLICK (no drag) en la mesa - verificar si aparece el panel
  console.log('Haciendo click en la mesa...');
  const mesa = page.locator('div[style*="absolute"]').filter({ hasText: /Mesa \d+/ }).last();
  await mesa.click();
  await page.waitForTimeout(1000);

  // Verificar panel "Editar Mesa"
  const panelTitle = page.locator('h3:has-text("Editar Mesa")');
  const panelVisible = await panelTitle.isVisible();
  console.log('Panel visible tras click:', panelVisible);
  await page.screenshot({ path: 'test_panel.png' });

  // 5. Verificar si hay un MINIMAPA en la esquina inferior derecha
  console.log('Buscando minimapa...');
  const minimap = page.locator('div').filter({ has: page.locator('div[style*="background-color: white"]').and(page.locator('div[style*="position: absolute"]')) });
  await page.screenshot({ path: 'test_minimap.png' });

  // 6. Arrastrar una mesa y verificar si el GRID se pone azul
  console.log('Probando drag para ver color del grid...');
  const box = await mesa.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2 + 50);
    await page.waitForTimeout(500); 
    await page.screenshot({ path: 'test_drag_grid.png' });
    await page.mouse.up();
  }
});