import { test, expect } from '@playwright/test'
import { setupPizzeriaTestQA } from './helpers.js'

const COMERCIO_SLUG = 'pizzeria-test-qa'

async function hacerPedido(page) {
  const addItemButton = page.getByRole('button', { name: /^Agregar (?!a favoritos)/i }).first()
  await expect(addItemButton).toBeVisible({ timeout: 30000 })
  await addItemButton.click()
  const addModalButton = page.getByRole('button', { name: /Agregar .*\$/ })
  if (await addModalButton.isVisible().catch(() => false)) {
    await addModalButton.click()
  }
  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await page.getByRole('button', { name: 'Continuar' }).click({ force: true })
  await page.getByPlaceholder('Maria Garcia').fill('QA Seguimiento')
  await page.getByPlaceholder('11 4567-8901').fill('1122334455')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle QA 123')
  await page.getByRole('button', { name: 'Continuar' }).click({ force: true })
  await page.getByText('Delivery propio').first().click()
  await page.getByRole('button', { name: 'Elegir pago' }).click({ force: true })
  await page.getByText('Efectivo').first().click()
  await page.locator('input[type="number"]').fill('10000')
  await page.getByRole('button', { name: 'Confirmar pedido' }).click({ force: true })
  await expect(page.getByRole('button', { name: 'Ver seguimiento en vivo' })).toBeVisible({ timeout: 15000 })
}

test('cliente puede abrir seguimiento en vivo desde pedido confirmado', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  await page.goto(`/menu/${COMERCIO_SLUG}`)
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})

  // Wait for at least one '+' button (menu item) to appear
  const addItemButton = page.getByRole('button', { name: /^Agregar (?!a favoritos)/i }).first()
  await expect(addItemButton).toBeVisible({ timeout: 30000 })
  await addItemButton.click()
  const addModalButton = page.getByRole('button', { name: /Agregar .*\$/ })
  if (await addModalButton.isVisible().catch(() => false)) {
    await addModalButton.click()
  }
  await page.getByRole('button', { name: /Ver pedido/ }).click()

  await page.getByRole('button', { name: 'Continuar' }).click({ force: true })
  await page.getByPlaceholder('Maria Garcia').fill('QA Seguimiento')
  await page.getByPlaceholder('11 4567-8901').fill('1122334455')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle QA 123')
  await page.getByRole('button', { name: 'Continuar' }).click({ force: true })

  await page.getByText('Delivery propio').first().click()
  await page.getByRole('button', { name: 'Elegir pago' }).click({ force: true })
  await page.getByText('Efectivo').first().click()
  await page.locator('input[type="number"]').fill('10000')
  await page.getByRole('button', { name: 'Confirmar pedido' }).click({ force: true })

  await expect(page.getByRole('button', { name: 'Ver seguimiento en vivo' })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', { name: 'Ver seguimiento en vivo' }).click()

  await expect(page.getByText('Tiempo real')).toBeVisible()
  await expect(page.getByText('Pendiente', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copiar enlace de seguimiento' })).toBeVisible()

  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByRole('button', { name: 'Seguir ultimo pedido' })).toBeVisible()
  await page.getByRole('button', { name: 'Seguir ultimo pedido' }).click()
  await expect(page.getByText('Tiempo real')).toBeVisible()
})

test('seguimiento apunta al pedido nuevo y no al anterior tras hacer otro pedido', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  await page.goto(`/menu/${COMERCIO_SLUG}`)
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})

  // Pedido A
  await hacerPedido(page)
  await page.getByRole('button', { name: 'Ver seguimiento en vivo' }).click()
  await expect(page.getByText('Tiempo real')).toBeVisible()

  // Capturar ID del pedido A desde la URL (/seguimiento/<id>)
  const urlPedidoA = page.url()
  const idPedidoA = urlPedidoA.split('/seguimiento/')[1]?.split('?')[0]
  expect(idPedidoA).toBeTruthy()

  // Volver al menu (antes del fix, menuTrackingPedidoId quedaba = idPedidoA)
  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByRole('button', { name: 'Seguir ultimo pedido' })).toBeVisible()

  // Hacer otro pedido (Pedido B) — ya estamos en el menu, vamos directo
  await hacerPedido(page)

  // Desde la confirmacion del pedido B, volver al menu
  await page.getByRole('button', { name: 'Hacer otro pedido' }).click()

  // El boton "Seguir ultimo pedido" debe apuntar al pedido B, no al A
  await page.getByRole('button', { name: 'Seguir ultimo pedido' }).click()
  await expect(page.getByText('Tiempo real')).toBeVisible()

  const urlPedidoB = page.url()
  const idPedidoB = urlPedidoB.split('/seguimiento/')[1]?.split('?')[0]
  expect(idPedidoB).toBeTruthy()
  expect(idPedidoB).not.toBe(idPedidoA)
})
