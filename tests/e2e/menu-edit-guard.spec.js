import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('edicion de menu protegida y confirmacion al borrar item', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()

  await expect(page.getByRole('button', { name: '+ Producto', exact: true })).toBeDisabled()

  await page.getByRole('button', { name: 'Activar edición' }).click()
  await expect(page.getByText('Edición activada')).toBeVisible()
  await expect(page.getByRole('button', { name: '+ Producto', exact: true })).toBeEnabled()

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
  await page.getByRole('button', { name: 'Activar edición' }).click()
  await page.getByRole('button', { name: '+ Producto', exact: true }).click()

  await expect(page.getByRole('button', { name: '1. Básico' })).toBeVisible()
  await expect(page.getByRole('button', { name: '2. Venta' })).toBeVisible()
  await expect(page.getByRole('button', { name: '3. Avanzado' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Vista previa' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agregar producto' })).toBeVisible()
})
