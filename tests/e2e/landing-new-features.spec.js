import { test, expect } from '@playwright/test';

test('nuevas secciones interactivas y de conversion en la landing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  // 1. Hero trust badges y notificación WhatsApp
  await expect(page.getByText('Sin tarjeta de crédito')).toBeVisible();
  await expect(page.getByText('Listo en 10 min')).toBeVisible();
  await expect(page.getByText('Notificación en WhatsApp')).toBeVisible();

  // 2. Tabla comparativa: El método tradicional vs Con PedidoSimple
  await expect(page.getByText('El caos de todos los días vs. la tranquilidad con PedidoSimple')).toBeVisible();
  await expect(page.getByText('✕ El método tradicional')).toBeVisible();
  await expect(page.getByText('✓ Con PedidoSimple')).toBeVisible();
  await expect(page.getByText('Audios interminables de WhatsApp')).toBeVisible();

  // 3. Calculadora de Ahorro de comisiones interactiva
  const calcHeading = page.getByText('Dejá de regalar hasta un 30% de tus ventas en comisiones');
  await expect(calcHeading).toBeVisible();

  const slider = page.getByLabel('Ventas mensuales estimadas');
  await expect(slider).toBeVisible();

  // Verificar que el banner de ahorro se muestre
  await expect(page.locator('.savings-result-banner')).toContainText('Ahorro estimado en tu bolsillo');

  // 4. Prueba social y testimonios
  await expect(page.getByText('Gastronómicos que ya recuperaron el control de su negocio')).toBeVisible();
  await expect(page.getByText('+200')).toBeVisible();
  await expect(page.getByText('Locales gastronómicos')).toBeVisible();
  await expect(page.getByText('Pizzería Napolitana')).toBeVisible();
  await expect(page.getByText('Fuego Burgers')).toBeVisible();

  // 5. Sin desbordamiento horizontal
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
