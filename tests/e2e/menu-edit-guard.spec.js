import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('edicion de menu protegida y alerta al borrar item', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('tab', { name: 'Edicion' }).click()

  await expect(page.getByRole('button', { name: '+ Producto' })).toBeDisabled()

  await page.getByRole('button', { name: 'Modo edicion: OFF' }).click()
  await expect(page.getByRole('button', { name: '+ Producto' })).toBeEnabled()

  const deleteButtons = page.getByTitle('Eliminar producto')
  await expect(deleteButtons.first()).toBeVisible()
  const countBefore = await deleteButtons.count()

  let dialogMessage = ''
  page.once('dialog', async (dialog) => {
    dialogMessage = dialog.message()
    await dialog.dismiss()
  })
  await deleteButtons.first().click()
  await expect.poll(() => dialogMessage).toContain('Eliminar producto')

  await expect(deleteButtons).toHaveCount(countBefore)
})
