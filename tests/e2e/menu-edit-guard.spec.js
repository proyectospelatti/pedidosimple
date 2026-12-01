import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('el menu siempre es editable y conserva deshacer al borrar', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()

  await expect(page.getByRole('button', { name: /Añadir producto/i }).first()).toBeEnabled()
  await expect(page.getByRole('button', { name: /Guardado automáticamente|Guardando|Guardado en este dispositivo/ })).toBeVisible()

  const deleteButtons = page.getByTitle('Eliminar producto')
  await expect(deleteButtons.first()).toBeVisible()
  const countBefore = await deleteButtons.count()

  await deleteButtons.first().click()
  await expect(page.getByRole('button', { name: 'Deshacer' })).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()

  await expect(deleteButtons).toHaveCount(countBefore)
})

test('editor de producto conserva acciones accesibles en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: /Añadir producto/i }).first().click()

  await expect(page.getByRole('button', { name: '1 Básico', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '2 Variantes', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '3 Promos y opciones', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible()
  await expect(page.getByText('Vista previa para tus clientes', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agregar producto' })).toBeVisible()
})
