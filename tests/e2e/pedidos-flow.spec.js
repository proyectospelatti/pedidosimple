import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin, setupPizzeriaTestQA } from './helpers'

const COMERCIO_SLUG = 'pizzeria-test-qa'

test('flujo de pedidos: detalle e intercambio de estado', async ({ page }) => {
  // Asegurar que el comercio de prueba esté configurado correctamente
  await setupPizzeriaTestQA(page)

  // Crear un pedido de prueba como cliente (necesario porque ENABLE_DB_SEED=false)
  await loginAsSuperAdmin(page)
  await page.goto(`/menu/${COMERCIO_SLUG}`)

  await expect(page.getByRole('button', { name: '+' }).first()).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: '+' }).first().click()
  await page.getByRole('button', { name: /Agregar\s+\$/ }).click()
  await page.getByRole('button', { name: /Ver pedido/ }).click()

  await page.getByRole('button', { name: 'Continuar' }).click({ force: true })
  await page.getByPlaceholder('Maria Garcia').fill('QA Pedido Flow')
  await page.getByPlaceholder('11 4567-8901').fill('1122334455')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle QA 456')
  await page.getByRole('button', { name: 'Continuar' }).click({ force: true })

  await page.getByText('Delivery propio').first().click()
  await page.getByRole('button', { name: 'Elegir pago' }).click({ force: true })
  await page.getByText('Efectivo').first().click()
  await page.locator('input[type="number"]').fill('10000')
  await page.getByRole('button', { name: 'Confirmar pedido' }).click({ force: true })

  await expect(page.getByRole('button', { name: 'Ver seguimiento en vivo' })).toBeVisible({ timeout: 15000 })

  // Volver a la vista admin
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 })
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})

  // Buscar comercio con pedido activo
  const gestionarCount = await page.getByRole('button', { name: 'Gestionar' }).count()
  let comercioConPedidoActivo = false
  for (let i = 0; i < gestionarCount; i += 1) {
    await page.getByRole('button', { name: 'Gestionar' }).nth(i).click()
    const hayAccionPedido = await page
      .getByRole('button', { name: /Tomar pedido|Marcar listo|Despachar/ })
      .first()
      .waitFor({ state: 'visible', timeout: 7000 })
      .then(() => true)
      .catch(() => false)
    if (hayAccionPedido) {
      comercioConPedidoActivo = true
      break
    }
    await page.getByRole('button', { name: 'Comercios' }).click()
  }
  expect(comercioConPedidoActivo).toBeTruthy()

  await page.getByRole('button', { name: 'Ver detalle' }).first().click()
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
