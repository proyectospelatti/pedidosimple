import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('flujo delivery: crear, editar y eliminar delivery en cualquier comercio', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 })

  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('tab', { name: 'Edicion' }).click()
  await page.getByRole('tab', { name: 'Opciones' }).click()
  await expect(page.getByText(/Usuarios repartidores/)).toBeVisible({ timeout: 5000 })

  const deliverySectionHeader = page.getByText(/^Usuarios repartidores/)
  await deliverySectionHeader.locator('..').getByRole('button', { name: '+ Agregar' }).click()

  const timestamp = Date.now()
  const username = `test-del-${timestamp}`
  const deliveryName = `Delivery QA ${timestamp}`
  await page.getByPlaceholder('juan.delivery').fill(username)
  await page.getByPlaceholder('Ej: Juan Pérez').fill(deliveryName)
  await page.getByPlaceholder('mínimo 6 caracteres').fill('test123456')
  await page.getByPlaceholder('repetir').fill('test123456')
  await page.getByRole('button', { name: 'Guardar repartidor' }).click()

  const deliveryCard = page.locator('div').filter({ hasText: deliveryName }).first()
  await expect(deliveryCard).toBeVisible({ timeout: 10000 })

  await deliveryCard.getByRole('button', { name: 'Editar' }).click()
  const updatedName = `${deliveryName} Editado`
  await page.getByPlaceholder('Ej: Juan Pérez').fill(updatedName)
  await page.getByRole('button', { name: 'Guardar repartidor' }).click()

  const updatedCard = page.locator('div').filter({ hasText: updatedName }).first()
  await expect(updatedCard).toBeVisible({ timeout: 10000 })

  page.once('dialog', dialog => dialog.accept())
  await updatedCard.getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.locator('div').filter({ hasText: updatedName })).toHaveCount(0, { timeout: 10000 })
})
