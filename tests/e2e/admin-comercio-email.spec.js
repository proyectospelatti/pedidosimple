import { test, expect } from '@playwright/test';
import { loginAsSuperAdmin } from './helpers';

test('superadmin puede ver, modificar y persistir el email de un comercio', async ({ page }) => {
  await loginAsSuperAdmin(page);

  // 1. Verificar que el superadmin está en la vista de Comercios
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible();

  // 2. Encontrar la tarjeta de La Parrilla del Sur
  const parrillaCard = page.locator('.MuiPaper-root', { hasText: 'La Parrilla del Sur' }).first();
  await expect(parrillaCard).toBeVisible();

  // 3. Abrir el modal de edición
  await parrillaCard.getByRole('button', { name: 'Editar' }).click();
  const editModal = page.getByRole('dialog');
  await expect(editModal).toBeVisible();
  await expect(editModal.getByText('Editar comercio')).toBeVisible();

  // 4. Modificar el correo electrónico
  const emailInput = editModal.getByLabel(/Correo electrónico/i);
  await expect(emailInput).toBeVisible();
  await emailInput.fill('admin-parrilla@restaurante.com');

  // 5. Guardar los cambios
  await editModal.getByRole('button', { name: /Guardar cambios|Guardar|Editar/i }).click();
  await expect(editModal).not.toBeVisible();

  // 6. Verificar que la tarjeta ahora muestra el email asignado
  await expect(parrillaCard.getByText('✉ admin-parrilla@restaurante.com')).toBeVisible();

  // 7. Persistencia al recargar
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible();
  const reloadedCard = page.locator('.MuiPaper-root', { hasText: 'La Parrilla del Sur' }).first();
  await expect(reloadedCard.getByText('✉ admin-parrilla@restaurante.com')).toBeVisible();

  // 8. Reabrir edición y comprobar que el valor se mantiene
  await reloadedCard.getByRole('button', { name: 'Editar' }).click();
  const reloadedModal = page.getByRole('dialog');
  await expect(reloadedModal).toBeVisible();
  await expect(reloadedModal.getByLabel(/Correo electrónico/i)).toHaveValue('admin-parrilla@restaurante.com');
  await reloadedModal.getByRole('button', { name: 'Cerrar' }).or(reloadedModal.locator('button:has-text("×")')).first().click();
});

test('superadmin puede agregar un nuevo comercio con su correo electrónico', async ({ page }) => {
  await loginAsSuperAdmin(page);

  await page.getByRole('button', { name: '+ Nuevo comercio' }).click();
  const addModal = page.getByRole('dialog');
  await expect(addModal).toBeVisible();
  await expect(addModal.getByText('Nuevo comercio')).toBeVisible();

  const timestamp = Date.now();
  await addModal.getByPlaceholder('La Parrilla del Sur').fill(`Bar Central ${timestamp}`);
  await addModal.getByPlaceholder('PS').fill('BC');
  await addModal.getByLabel(/Correo electrónico/i).fill(`contacto@barcentral${timestamp}.com`);
  await addModal.getByPlaceholder('parrilla_centro').fill(`bar_central_${timestamp}`);
  await addModal.getByPlaceholder('Contrasena inicial').fill('password123');
  await addModal.getByPlaceholder('Repetir contrasena').fill('password123');

  await addModal.getByRole('button', { name: /Crear|Guardar/i }).last().click();
  await expect(addModal).not.toBeVisible();

  // Verificar que el nuevo comercio aparece con su chip de email
  const newCard = page.locator('.MuiPaper-root', { hasText: `Bar Central ${timestamp}` }).first();
  await expect(newCard).toBeVisible();
  await expect(newCard.getByText(`✉ contacto@barcentral${timestamp}.com`)).toBeVisible();
});
