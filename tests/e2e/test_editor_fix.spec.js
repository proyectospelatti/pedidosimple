import { test, expect } from '@playwright/test'
import { setupPizzeriaTestQA } from './helpers.js'

test('Test Editor Layout Fixes', async ({ page }) => {
  await setupPizzeriaTestQA(page)

  await page.evaluate(() => {
    const key = 'delivery_admin_comercios_cache_v2'
    const commerces = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify(commerces.map(c => ({ ...c, planId: "pedidos_mesas", mesasHabilitadas: true, contacto: { ...c.contacto, mesasHabilitadas: true } }))))
  })
  await page.goto('/login')
  await page.getByPlaceholder('Ej: parrilla').fill('pizzeria_test_qa')
  await page.locator('input[type="password"]').fill('test1234')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText('Pizzeria Test QA').first()).toBeVisible({ timeout: 10000 })
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})

  const mesasButton = page.getByRole('button', { name: 'Mesas' }).first()
  if (await mesasButton.isVisible().catch(() => false)) {
    const popupPromise = page.waitForEvent('popup')
    await mesasButton.click()
    const mesasPage = await popupPromise
    await expect(mesasPage).toHaveURL(/\/mesas$/)
    await mesasPage.close()
    await page.goto('/mesas')
  } else {
    await page.goto('/mesas')
  }

  await expect(page.getByText(/Mesas/i).first()).toBeVisible({ timeout: 10000 })

  const btnConfigurar = page.locator('button:has-text("Configurar mesas")').first()
  const btnEditar = page.locator('button:has-text("Editar")').first()
  if (await btnConfigurar.isVisible().catch(() => false)) {
    await btnConfigurar.click()
  } else {
    await expect(btnEditar).toBeVisible({ timeout: 10000 })
    await btnEditar.click()
  }

  const btnAddMesa = page.locator('button:has-text("+ Mesa"), button:has-text("Agregar Mesa")').first()
  await expect(btnAddMesa).toBeVisible({ timeout: 10000 })

  let mesa = page.locator('div:has-text("sillas")').filter({ hasText: /1/ }).first()
  if (!(await mesa.isVisible().catch(() => false))) {
    await btnAddMesa.click()
    mesa = page.locator('div:has-text("sillas")').filter({ hasText: /1/ }).first()
  }

  await expect(mesa).toBeVisible({ timeout: 10000 })
  await mesa.click({ force: true })
  await expect(page.getByText(/Editar Mesa/i).first()).toBeVisible({ timeout: 10000 })
})
