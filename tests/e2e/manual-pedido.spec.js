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
