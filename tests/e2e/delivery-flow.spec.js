import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('flujo delivery: crear, editar y eliminar delivery en cualquier comercio', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 })

  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: /^Equipo/ }).click()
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

  const deliveryCard = page.getByText(deliveryName, { exact: true }).locator('..').locator('..')
  await expect(deliveryCard).toBeVisible({ timeout: 10000 })

  await deliveryCard.getByRole('button', { name: 'Editar' }).click()
  const updatedName = `${deliveryName} Editado`
  await page.getByPlaceholder('Ej: Juan Pérez').fill(updatedName)
  await page.getByRole('button', { name: 'Guardar repartidor' }).click()

  const updatedCard = page.getByText(updatedName, { exact: true }).locator('..').locator('..')
  await expect(updatedCard).toBeVisible({ timeout: 10000 })

  await updatedCard.getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.getByRole('heading', { name: 'Eliminar repartidor' })).toBeVisible()
  await page.getByRole('button', { name: 'Eliminar repartidor' }).click()
  await expect(page.getByText(updatedName, { exact: true })).toHaveCount(0, { timeout: 10000 })
})

test('flujo equipo: eliminar un mozo existente', async ({ page }) => {
  const mozoName = `Mozo QA ${Date.now()}`
  await page.addInitScript(({ name }) => {
    window.localStorage.setItem('delivery_admin_users_v1', JSON.stringify([
      { id: 'sa', role: 'superadmin', usuario: 'admin', password: 'admin123', nombre: 'Super Admin' },
      { id: 'mz:999991', role: 'mozo', comercioId: 1, usuario: 'mozo-qa', password: 'test123456', nombre: name, activo: true },
    ]))
  }, { name: mozoName })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: /^Equipo/ }).click()

  const mozoCard = page.getByText(mozoName, { exact: true }).locator('..').locator('..')
  await expect(mozoCard).toBeVisible()
  await mozoCard.getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.getByRole('heading', { name: 'Eliminar mozo' })).toBeVisible()
  await page.getByRole('button', { name: 'Eliminar mozo' }).click()
  await expect(page.getByText(mozoName, { exact: true })).toHaveCount(0)
})
