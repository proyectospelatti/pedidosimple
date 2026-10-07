import { test, expect } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`landing y funciones principales en ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/api/public/subscription-plans', route => route.fulfill({ json: { ok: true, data: [{ id: 'pedidos', amount: 27000 }, { id: 'pedidos_mesas', amount: 54000 }] } }));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Menú Online con QR');
    await expect(page.locator('#plan')).toContainText('$27.000');
    await expect(page.getByRole('heading', { name: 'Menú digital con tu QR' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pedidos por WhatsApp o en la aplicación' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Panel de pedidos y pedido manual' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Delivery y retiro en el local' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Reportes para entender tus ventas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tickets con la identidad de tu local' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.locator('#funciones').scrollIntoViewIfNeeded();
    await expect(page.locator('#funciones')).toBeInViewport();
    if (width === 390) {
      await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
      await expect(page.getByRole('navigation', { name: 'Navegación móvil' })).toBeVisible();
    }
  });
}
