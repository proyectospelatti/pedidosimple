import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin, setupPizzeriaTestQA } from './helpers'

const COMERCIO_NOMBRE = 'Pizzeria Test QA'

test('comercio puede crear pedido manual y verlo en historial', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  await loginAsSuperAdmin(page)

  const comercioCard = page.getByText(COMERCIO_NOMBRE).locator('xpath=../..')
  await expect(comercioCard).toBeVisible({ timeout: 15000 })
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()

  const pedidosTab = page.getByRole('tab', { name: /Pedidos/i })
  if (await pedidosTab.isVisible().catch(() => false)) {
    await pedidosTab.click()
  }

  const clienteManual = `QA Manual ${Date.now()}`

  await page.getByRole('button', { name: /Pedido manual/i }).click()
  await expect(page.getByPlaceholder('Cliente (ej: Mostrador)')).toBeVisible({ timeout: 10000 })

  await page.getByRole('button', { name: 'Agregar', exact: true }).first().click()
  await page.getByRole('button', { name: 'Agregar al pedido', exact: true }).click()
  await page.getByPlaceholder('Cliente (ej: Mostrador)').fill(clienteManual)
  await page.getByRole('button', { name: /Guardar en historial/i }).click()

  await expect(page.getByRole('tab', { name: /Historial/i })).toBeVisible({ timeout: 10000 })
  await expect(page.getByText(clienteManual)).toBeVisible({ timeout: 15000 })
})

test('pedido manual con delivery conserva el repartidor al despachar', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  await loginAsSuperAdmin(page)

  const comercioCard = page.getByText(COMERCIO_NOMBRE).locator('xpath=../..')
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()
  await page.getByRole('button', { name: /^Men/ }).click()
  await page.getByRole('button', { name: /^Equipo/ }).click()

  const deliveryName = `Delivery manual QA ${Date.now()}`
  const deliverySectionHeader = page.getByText(/^Usuarios repartidores/)
  await deliverySectionHeader.locator('..').getByRole('button', { name: '+ Agregar' }).click()
  await page.getByPlaceholder('juan.delivery').fill(`delivery-manual-${Date.now()}`)
  await page.getByPlaceholder(/^Ej: Juan/).fill(deliveryName)
  await page.locator('input[type="password"]').first().fill('test123456')
  await page.getByPlaceholder('repetir').fill('test123456')
  await page.getByRole('button', { name: 'Guardar repartidor' }).click()
  await expect(page.getByText(deliveryName, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Pedidos', exact: true }).click()
  await page.getByRole('button', { name: /Pedido manual/i }).click()
  const pedidoDialog = page.getByRole('dialog', { name: 'Pedido manual' })
  const envioSelect = pedidoDialog.locator('select').filter({ has: page.locator('option', { hasText: /^Delivery$/ }) })
  await envioSelect.selectOption({ label: 'Delivery' })
  await pedidoDialog.getByPlaceholder(/Direccion \/ referencia/i).fill('Calle QA 123')
  await pedidoDialog.locator('select').filter({ has: page.locator('option', { hasText: deliveryName }) }).selectOption({ label: deliveryName })
  await pedidoDialog.getByRole('button', { name: 'Agregar', exact: true }).first().click()
  await page.getByRole('button', { name: 'Agregar al pedido', exact: true }).click()

  const clienteManual = `QA Delivery ${Date.now()}`
  await pedidoDialog.getByPlaceholder('Cliente (ej: Mostrador)').fill(clienteManual)
  await pedidoDialog.getByRole('button', { name: 'Agregar a pedidos', exact: true }).click()

  const pedidoCard = page.getByText(clienteManual, { exact: true }).locator('xpath=ancestor::article | ancestor::div[contains(@class, "MuiPaper-root")]').first()
  await expect(page.getByText(clienteManual, { exact: true })).toBeVisible({ timeout: 15000 })
  const despachar = pedidoCard.getByRole('button', { name: /Despachar/i })
  await expect(despachar).toBeVisible()
  await despachar.click()
  await expect(page.getByRole('dialog', { name: 'Asignar repartidor' })).toHaveCount(0)
})
