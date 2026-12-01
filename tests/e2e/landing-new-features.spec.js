import { test, expect } from '@playwright/test';

test('la landing explica las funciones reales sin métricas inventadas', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Menú Online con QR');
  await expect(page.getByText('1 mes de prueba gratis', { exact: true })).toBeVisible();
  await expect(page.getByText('Sin tarjeta requerida')).toBeVisible();
  await expect(page.getByText('Configuración guiada')).toBeVisible();

  const funciones = page.locator('#funciones');
  await expect(funciones.getByRole('heading', { name: 'Menú digital con tu QR' })).toBeVisible();
  await expect(funciones.getByRole('heading', { name: 'Pedidos por WhatsApp o en la aplicación' })).toBeVisible();
  await expect(funciones.getByRole('heading', { name: 'Panel de pedidos y pedido manual' })).toBeVisible();
  await expect(funciones.getByRole('heading', { name: 'Salón, mesas y mozos' })).toBeVisible();
  await expect(funciones.getByRole('heading', { name: 'Delivery y retiro en el local' })).toBeVisible();
  await expect(funciones.getByRole('heading', { name: 'Reportes para entender tus ventas' })).toBeVisible();
  await expect(funciones.getByRole('heading', { name: 'Cupones, promociones y pagos' })).toBeVisible();
  await expect(funciones.getByRole('heading', { name: 'Tickets con la identidad de tu local' })).toBeVisible();
  await expect(funciones).toContainText('El cliente debe tocar “Enviar”');
  await expect(funciones).toContainText('pedidos manuales');

  await expect(page.getByText('4.9 / 5')).toHaveCount(0);
  await expect(page.getByText('+200')).toHaveCount(0);
  const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noOverflow).toBeTruthy();
});

test('sticky mobile CTA visible al scrollear en moviles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  // Al inicio no debe tener la clase visible
  const stickyCta = page.locator('.sticky-mobile-cta');
  await expect(stickyCta).not.toHaveClass(/is-visible/);

  // Scrollear hacia abajo
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo({ top: 1000, behavior: 'instant' });
    window.dispatchEvent(new Event('scroll'));
  });

  // Ahora debe ser visible y tener is-visible
  await expect(stickyCta).toHaveClass(/is-visible/);
  await expect(stickyCta).toBeVisible();
  await expect(page.locator('.sticky-mobile-button')).toHaveText(/Probar 1 mes gratis/);
});
