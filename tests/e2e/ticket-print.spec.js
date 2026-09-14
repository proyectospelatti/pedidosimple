import { test, expect } from '@playwright/test';
import { loginAsSuperAdmin, seedPedidoLocal, setupPizzeriaTestQA } from './helpers';

const COMERCIO_SLUG = 'pizzeria-test-qa';

test('imprimir ticket genera el contenido HTML completo sin quedar en blanco', async ({ page }) => {
  await setupPizzeriaTestQA(page);
  const clienteNombre = 'QA Ticket Print ' + Date.now();
  await seedPedidoLocal(page, { comercioSlug: COMERCIO_SLUG, clienteNombre });
  await loginAsSuperAdmin(page);
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 });
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  const comerciosButton = page.getByRole('button', { name: 'Comercios' });
  if (await comerciosButton.isVisible().catch(() => false)) {
    await comerciosButton.click();
  }
  const comercioCard = page.getByText('Pizzeria Test QA').locator('xpath=../..');
  await expect(comercioCard).toBeVisible({ timeout: 10000 });
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click();
  await page.getByPlaceholder(/Buscar por #ID, nombre o tel/i).fill(clienteNombre);
  await page.getByRole('button', { name: 'Ver detalle' }).first().click();
  const detailDialog = page.getByRole('dialog');
  await expect(detailDialog).toBeVisible();
  await page.evaluate(() => {
    window.__capturedTicketHtml = '';
    window.open = () => ({
      document: { write: (c) => { window.__capturedTicketHtml += c; }, close: () => {} },
      focus: () => {},
      print: () => {},
      close: () => {}
    });
  });
  const printBtn = page.getByRole('button', { name: 'Imprimir ticket' });
  await expect(printBtn).toBeVisible();
  await printBtn.click();
  const capturedHtml = await page.evaluate(() => window.__capturedTicketHtml);
  expect(capturedHtml.length).toBeGreaterThan(100);
  expect(capturedHtml).toContain('Ticket pedido #');
  expect(capturedHtml).toContain('Total');
  expect(capturedHtml).toContain('Cliente:');
});