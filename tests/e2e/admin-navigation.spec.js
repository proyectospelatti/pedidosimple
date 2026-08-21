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
  await page.getByRole('menuitem', { name: 'Salir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible()
})

test('login del comercio es claro y usable en celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')

  await expect(page.getByRole('heading', { name: 'Bienvenido' })).toBeVisible()
  await expect(page.getByPlaceholder('Ej: parrilla')).toBeVisible()
  await expect(page.getByPlaceholder('Tu contrasena', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ingresar al panel' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Repartidor' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Mozo' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Creá tu comercio' })).toBeVisible()

  const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }))
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth)
})
