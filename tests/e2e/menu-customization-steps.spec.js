import { expect, test } from '@playwright/test';

const COMERCIOS_KEY = 'delivery_admin_comercios_cache_v2';

async function setupComercioConProductos(page) {
  await page.goto('/menu/parrilla-del-sur');
  await expect(page.getByText('La Parrilla del Sur')).toBeVisible();
  await page.evaluate(({ storageKey }) => {
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
    const comercio = comercios.find((item) => item.slug === 'parrilla-del-sur');
    if (!comercio) throw new Error('No se encontro el comercio');

    comercio.forzarApertura = true;
    comercio.forzarCierre = false;
    comercio.subscriptionStatus = 'active';
    comercio.subscriptionActiveUntil = '2099-12-31T23:59:59.000Z';
    comercio.envios = (comercio.envios || []).map((e) => ({ ...e, on: true }));
    comercio.pagos = (comercio.pagos || []).map((p) => ({ ...p, on: true }));

    const prod2Pasos = {
      id: 991,
      cat: 'Pizzas Especiales',
      nombre: 'Pizza Especial 2 Pasos',
      precio: 3000,
      on: true,
      descripcion: 'Prueba de 2 pasos',
      unidades: [
        { id: 101, nombre: 'Mediana 6 porciones', precio: 3000 },
        { id: 102, nombre: 'Grande 8 porciones', precio: 4500 },
      ],
      ingredientes: [
        { id: 201, nombre: 'Extra Queso', on: true, removable: true, precio: 500 },
        { id: 202, nombre: 'Aceitunas Verdes', on: true, removable: true },
        { id: 203, nombre: 'Masa Madre', on: true, removable: false },
      ],
    };

    const prodSoloTamanos = {
      id: 992,
      cat: 'Bebidas',
      nombre: 'Cerveza Artesanal',
      precio: 1500,
      on: true,
      descripcion: 'Solo tamaños',
      unidades: [
        { id: 301, nombre: 'Pinta 500ml', precio: 1500 },
        { id: 302, nombre: 'Growler 1.9L', precio: 3500 },
      ],
      ingredientes: [],
    };

    comercio.menu = [prod2Pasos, prodSoloTamanos, ...comercio.menu];
    window.localStorage.setItem(storageKey, JSON.stringify(comercios));
  }, { storageKey: COMERCIOS_KEY });

  await page.reload();
  await expect(page.getByText('Pizza Especial 2 Pasos')).toBeVisible();
}

test.describe('Flujo de personalizacion en 2 pasos en moviles', () => {
  test('producto con tamanos e ingredientes se separa en Paso 1 y Paso 2', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupComercioConProductos(page);

    await page.getByRole('button', { name: 'Agregar Pizza Especial 2 Pasos' }).click();
    const dialog = page.getByRole('dialog', { name: 'Personalizar Pizza Especial 2 Pasos' });
    await expect(dialog).toBeVisible();

    await expect(dialog.getByText('Paso 1 de 2')).toBeVisible();
    await expect(dialog.getByText('Elegí el tamaño')).toBeVisible();
    await expect(dialog.getByText('Mediana 6 porciones')).toBeVisible();
    await expect(dialog.getByText('Grande 8 porciones')).toBeVisible();

    await expect(dialog.getByText('Extra Queso')).not.toBeVisible();
    await expect(dialog.getByText('Aceitunas Verdes')).not.toBeVisible();

    const nextBtn = dialog.getByRole('button', { name: /Siguiente: Personalizar/i });
    await expect(nextBtn).toBeVisible();

    await dialog.getByRole('button', { name: /Grande 8 porciones/i }).click();
    await nextBtn.click();

    await expect(dialog.getByText('Paso 2 de 2')).toBeVisible();
    await expect(dialog.getByText('Personalizá tu pedido')).toBeVisible();
    await expect(dialog.getByText('Extra Queso')).toBeVisible();
    await expect(dialog.getByText('Aceitunas Verdes')).toBeVisible();
    await expect(dialog.getByText('Masa Madre')).toBeVisible();

    const backBtn = dialog.getByRole('button', { name: /Cambiar tamaño/i });
    await expect(backBtn).toBeVisible();
    await expect(backBtn).toContainText('Grande 8 porciones');

    await backBtn.click();
    await expect(dialog.getByText('Paso 1 de 2')).toBeVisible();
    await expect(dialog.getByText('Grande 8 porciones')).toBeVisible();

    await dialog.getByRole('button', { name: /Siguiente: Personalizar/i }).click();
    await expect(dialog.getByText('Paso 2 de 2')).toBeVisible();

    const addFinalBtn = dialog.getByRole('button', { name: /^Agregar /i });
    await expect(addFinalBtn).toBeVisible();

    await addFinalBtn.click();
    await expect(dialog).not.toBeVisible();

    await expect(page.getByRole('button', { name: /Ver pedido/i })).toBeVisible();
  });

  test('producto con solo tamanos muestra flujo directo sin pasos intermedios innecesarios', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupComercioConProductos(page);

    await page.getByRole('button', { name: 'Agregar Cerveza Artesanal' }).click();
    const dialog = page.getByRole('dialog', { name: 'Personalizar Cerveza Artesanal' });
    await expect(dialog).toBeVisible();

    await expect(dialog.getByText('Paso 1 de 2')).not.toBeVisible();
    await expect(dialog.getByText('Elegí el tamaño')).toBeVisible();
    await expect(dialog.getByText('Pinta 500ml')).toBeVisible();

    const addFinalBtn = dialog.getByRole('button', { name: /^Agregar /i });
    await expect(addFinalBtn).toBeVisible();

    await addFinalBtn.click();
    await expect(dialog).not.toBeVisible();
  });
});
