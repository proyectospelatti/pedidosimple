import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('flujo de pedidos: detalle e intercambio de estado', async ({ page }) => {
  await loginAsSuperAdmin(page)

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
