import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('superadmin puede navegar admin y cerrar sesion', async ({ page }) => {
  await loginAsSuperAdmin(page)

  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await expect(page.getByRole('tab', { name: 'Pedidos' })).toBeVisible()

  await page.getByRole('tab', { name: 'Edicion' }).click()
  await expect(page.getByRole('tab', { name: 'Menu' })).toBeVisible()

  await page.getByRole('tab', { name: 'Clientes' }).click()
  await expect(page.getByText('Ventana de clientes')).toBeVisible()

  await page.getByRole('button', { name: 'Cerrar sesion' }).click()
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible()
})
