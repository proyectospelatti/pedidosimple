import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('flujo de pedidos: detalle e intercambio de estado', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()

  await expect(page.getByRole('button', { name: 'Tomar pedido' }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Ver detalle' }).first().click()
  await expect(page.getByRole('button', { name: 'Imprimir ticket' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

  await page.getByRole('button', { name: 'Tomar pedido' }).first().click()
  await expect(page.getByRole('button', { name: 'Marcar listo' }).first()).toBeVisible()
})
