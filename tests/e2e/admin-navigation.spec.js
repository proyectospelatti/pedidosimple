import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('superadmin puede navegar admin y cerrar sesion', async ({ page }) => {
  await loginAsSuperAdmin(page)

  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await expect(page.getByRole('button', { name: 'Pedidos', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Secciones de configuración' })).toBeVisible()

  await page.getByRole('button', { name: 'Comercio Datos, horarios y contacto' }).click()
  await expect(page.getByText('Perfil del comercio')).toBeVisible()

  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible()
})
