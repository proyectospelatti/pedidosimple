import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('edicion de menu protegida y confirmacion al borrar item', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú' }).click()

  await expect(page.getByRole('button', { name: '+ Producto' })).toBeDisabled()

  await page.getByRole('button', { name: 'Activar edición' }).click()
  await expect(page.getByText('Edición activada')).toBeVisible()
  await expect(page.getByRole('button', { name: '+ Producto' })).toBeEnabled()

  const deleteButtons = page.getByTitle('Eliminar producto')
  await expect(deleteButtons.first()).toBeVisible()
  const countBefore = await deleteButtons.count()

  await deleteButtons.first().click()
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()

  await expect(deleteButtons).toHaveCount(countBefore)
})
