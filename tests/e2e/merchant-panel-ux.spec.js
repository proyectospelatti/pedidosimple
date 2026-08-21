import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('panel del comerciante prioriza operación y agrupa su configuración', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()

  await expect(page.getByRole('region', { name: 'Resumen operativo' })).toBeVisible()
  await expect(page.getByText('Pendientes', { exact: true })).toBeVisible()
  await expect(page.getByText('Ventas hoy')).toBeVisible()
  await expect(page.getByText('Pedidos + mesas')).toHaveCount(0)

  const resumenOperativo = page.getByRole('region', { name: 'Resumen operativo' })
  const resumenAntes = await resumenOperativo.boundingBox()
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await expect(page.getByRole('menu', { name: 'Más opciones' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Configuración' })).toBeVisible()
  const resumenDespues = await resumenOperativo.boundingBox()
  expect(Math.abs((resumenDespues?.y || 0) - (resumenAntes?.y || 0))).toBeLessThan(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu', { name: 'Más opciones' })).toBeHidden()

  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await expect(page.getByText('Estás viendo la configuración')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Secciones de configuración' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Comercio Datos, horarios y contacto' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delivery/retiro 2 activos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pagos 2 activos' })).toBeVisible()

  await page.getByRole('button', { name: 'Activar edición' }).click()
  await expect(page.getByText('Edición activada')).toBeVisible()
})

test('panel del comerciante conserva acciones esenciales en celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()

  await expect(page.getByRole('button', { name: 'Pedidos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Menú' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ajustes' })).toBeVisible()
  await page.getByRole('button', { name: 'Acciones' }).click()
  await expect(page.getByRole('button', { name: 'QR' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Configuración' })).toBeVisible()
})
