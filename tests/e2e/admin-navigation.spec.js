import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('superadmin puede navegar admin y cerrar sesion', async ({ page }) => {
  await loginAsSuperAdmin(page)

  const mesasToggle = page.getByRole('button', { name: /mesas de/i }).first()
  await expect(mesasToggle).toBeVisible()
  const mesasEstadoInicial = await mesasToggle.getAttribute('aria-pressed')
  await mesasToggle.click()
  await expect(mesasToggle).toHaveAttribute('aria-pressed', mesasEstadoInicial === 'true' ? 'false' : 'true')
  await mesasToggle.click()
  await expect(mesasToggle).toHaveAttribute('aria-pressed', mesasEstadoInicial)

  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await expect(page.getByRole('button', { name: 'Pedidos', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await expect(page.getByText('Menú y productos')).toBeVisible()
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Configuración' }).click()
  await expect(page.getByRole('navigation', { name: 'Secciones de configuración' })).toBeVisible()

  await page.getByRole('button', { name: /Datos de mi local/ }).first().click()
  await expect(page.getByRole('button', { name: /Guardado automáticamente|Guardado en este dispositivo/ })).toBeVisible()

  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible()
})

test('login del comercio es claro y usable en celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')

  await expect(page.getByRole('heading', { name: 'Bienvenido' })).toBeVisible()
  await expect(page.getByPlaceholder('Ej: parrilla')).toBeVisible()
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ingresar al panel' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Comercio' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mozo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delivery' })).toBeVisible()
  await expect(page.getByRole('link', { name: /comercio/ })).toBeVisible()

  const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }))
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth)

  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.merchant-login-intro')).toBeHidden()
  await expect(page.locator('.merchant-login-mobile-brand')).toBeVisible()
  await page.getByRole('button', { name: 'Ingresar al panel' }).click()
  await expect(page.getByRole('alert')).toContainText('usuario')
  await page.getByPlaceholder('Ej: parrilla').fill('parrilla')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ingresar al panel' }).click()
  await expect(page.getByRole('alert')).toContainText('contrase')
})

test('el acceso general permite elegir mozo o delivery sin mezclar comercios', async ({ page }) => {
  await page.goto('/login')

  await page.getByRole('button', { name: 'Mozo' }).click()
  await expect(page.getByPlaceholder('Ej: roma-empanadas')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ingresar como mozo' })).toBeVisible()

  await page.getByRole('button', { name: 'Delivery' }).click()
  await expect(page.getByPlaceholder('Ej: roma-empanadas')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ingresar como delivery' })).toBeVisible()

  await expect(page.getByPlaceholder('Ej: repartidor')).toHaveCount(0)
  await page.locator('input[type="password"]').fill('12345678')
  await page.getByRole('button', { name: 'Ingresar como delivery' }).click()
  await expect(page.getByText('Ingresá el nombre que aparece en el enlace de tu comercio.')).toBeVisible()
})
