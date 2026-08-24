import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin, setupPizzeriaTestQA } from './helpers'

const COMERCIO_SLUG = 'pizzeria-test-qa'

test('flujo de pedidos: detalle e intercambio de estado', async ({ page }) => {
  // Asegurar que el comercio de prueba esté configurado correctamente
  await setupPizzeriaTestQA(page)

  // Crear un pedido de prueba como cliente (necesario porque ENABLE_DB_SEED=false)
  await page.goto(`/menu/${COMERCIO_SLUG}`)

  const addItemButton = page.getByRole('button', { name: /^Agregar (?!a favoritos)/i }).first()
  await expect(addItemButton).toBeVisible({ timeout: 30000 })
  await addItemButton.click()
  const addModalButton = page.getByRole('button', { name: /Agregar .*\$/ })
  if (await addModalButton.isVisible().catch(() => false)) {
    await addModalButton.click()
  }
  await page.getByRole('button', { name: /Ver pedido/ }).click()

  await page.getByRole('button', { name: 'Continuar' }).click({ force: true })
  await page.getByPlaceholder('Maria Garcia').fill('QA Pedido Flow')
  await page.getByPlaceholder('11 4567-8901').fill('1122334455')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle QA 456')
  await page.getByRole('button', { name: 'Elegir entrega' }).click({ force: true })

  await page.getByText('Delivery', { exact: true }).first().click()
  await page.getByRole('button', { name: 'Elegir pago' }).click({ force: true })
  await page.getByText('Efectivo').first().click()
  await page.locator('input[type="number"]').fill('10000')
  await page.getByRole('button', { name: 'Confirmar pedido' }).click({ force: true })

  await expect(page.getByRole('button', { name: 'Ver seguimiento en vivo' })).toBeVisible({ timeout: 15000 })

  // Volver a la vista admin
  await loginAsSuperAdmin(page)
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 })
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
  const comerciosButton = page.getByRole('button', { name: 'Comercios' })
  if (await comerciosButton.isVisible().catch(() => false)) {
    await comerciosButton.click()
  }
  const comercioCard = page.getByText('Pizzeria Test QA').locator('xpath=../..')
  await expect(comercioCard).toBeVisible({ timeout: 10000 })
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()
  await expect(page.getByRole('button', { name: /Tomar pedido|Marcar listo|Despachar/ }).first()).toBeVisible({ timeout: 10000 })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Ver detalle' }).first().click()
  const detailDialog = page.getByRole('dialog')
  await expect(detailDialog).toBeVisible()
  const detailBox = await detailDialog.boundingBox()
  expect(detailBox?.x).toBeLessThanOrEqual(1)
  expect(detailBox?.y).toBeLessThanOrEqual(1)
  expect(detailBox?.width).toBeGreaterThanOrEqual(389)
  expect(detailBox?.height).toBeGreaterThanOrEqual(843)
  await expect.poll(() => detailDialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Editar pedido' }).click()
  await expect(page.getByRole('dialog', { name: /Editar pedido #/ })).toBeVisible()
  await page.getByRole('button', { name: /Agregar una unidad de/ }).first().click()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Pedido actualizado y total recalculado.')).toBeVisible()
  await expect(page.getByText(/Pedido editado por el comercio/)).toBeAttached()
  await expect(page.getByRole('button', { name: 'Imprimir ticket' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

  const accionPedido = page.getByRole('button', { name: /Tomar pedido|Marcar listo|Despachar/ }).first()
  const accionAnterior = (await accionPedido.innerText()).trim()
  await accionPedido.click()

  if (accionAnterior === 'Tomar pedido') {
    await expect(page.getByRole('button', { name: 'Marcar listo' }).first()).toBeVisible()
  } else if (accionAnterior === 'Marcar listo') {
    await expect(page.getByRole('button', { name: 'Despachar' }).first()).toBeVisible()
  } else {
    await expect(page.getByRole('button', { name: 'Marcar entregado' }).first()).toBeVisible()
  }
})
