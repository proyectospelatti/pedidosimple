import { test, expect } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`landing y demo en ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/api/public/subscription-plans', route => route.fulfill({ json: { ok: true, data: [{ id: 'pedidos', amount: 27000 }, { id: 'pedidos_mesas', amount: 54000 }] } }));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('menú digital con QR');
    await expect(page.locator('#plan')).toContainText('$27.000');
    await page.getByRole('button', { name: 'Añadir Pizza mozzarella', exact: true }).click();
    await expect(page.locator('.demo-receipt')).toContainText('Total: $ 12.500');
    await page.getByRole('button', { name: 'WhatsApp', exact: true }).click();
    await page.getByRole('button', { name: 'Ver mensaje listo para enviar' }).click();
    await expect(page.locator('#demo p[role="status"]')).toContainText('toca Enviar');
    await page.getByRole('button', { name: 'Quitar Pizza mozzarella', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Ver mensaje listo para enviar' })).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.getByRole('link', { name: 'Explorar todas las funciones' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Herramientas');
    if (width === 390) {
      await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
      await expect(page.getByRole('navigation', { name: 'Navegación móvil' })).toBeVisible();
    }
  });
}
