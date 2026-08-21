import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('la landing y el registro muestran los precios vigentes por defecto', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('$25.000', { exact: true })).toBeVisible()
  await expect(page.getByText('$50.000', { exact: true })).toBeVisible()

  await page.goto('/crear-comercio')
  await expect(page.getByText('$ 25.000 por mes', { exact: true })).toBeVisible()
  await expect(page.getByText('$ 50.000 por mes', { exact: true })).toBeVisible()
})

test('superadmin puede abrir la edición global de precios en escritorio y celular', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Precios de planes' }).click()
  await expect(page.getByRole('heading', { name: 'Precios de los planes' })).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Precio mensual de Menú online', exact: true })).toHaveValue('25000')
  await expect(page.getByRole('spinbutton', { name: 'Precio mensual de Menú online + mesas', exact: true })).toHaveValue('50000')

  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await expect(page.getByRole('button', { name: 'Guardar precios' })).toBeVisible()
})
