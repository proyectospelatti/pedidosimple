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
  await expect(page.getByText('Menú y productos')).toBeVisible()

  const editarMenu = page.getByRole('button', { name: 'Editar menú' })
  const editarMenuBox = await editarMenu.boundingBox()
  expect(editarMenuBox?.width || 0).toBeLessThan(240)
  await editarMenu.click()
  await expect(page.getByText('Edición activa')).toBeVisible()
  await expect(page.getByRole('button', { name: /Producto activo\. Cambiar a producto pausado/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Visible en menú\. Cambiar a oculto del menú/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Con delivery\. Cambiar a sin delivery/ }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Configuración' }).click()
  await expect(page.getByText('Todo listo para trabajar, en un solo lugar.')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Secciones de configuración' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Perfil del comercio/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Delivery y retiro/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Medios de pago/ }).first()).toBeVisible()
})

test('panel del comerciante conserva acciones esenciales en celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()

  await expect(page.getByRole('button', { name: 'Pedidos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Menú' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Config.' })).toBeVisible()
  await page.getByRole('button', { name: 'Acciones' }).click()
  await expect(page.getByRole('button', { name: 'QR' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Configuración' })).toBeVisible()
  await page.getByRole('button', { name: 'Configuración' }).click()
  await expect(page.getByLabel('Sección de configuración')).toBeVisible()
  await expect(page.getByText('Todo listo para trabajar, en un solo lugar.')).toBeVisible()
})

test('reportes permite combinar filtros y recalcula el período', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Reportes' }).click()

  await expect(page.getByText('Reportes de ventas y productos')).toBeVisible()
  await expect(page.getByLabel('Resumen del reporte')).toBeVisible()
  await page.getByLabel('Período del reporte').selectOption('7')
  await page.getByLabel('Estado del pedido').selectOption('entregado')
  await page.getByLabel('Tipo de entrega').selectOption('delivery')
  await expect(page.getByText(/Período actual:.*Últimos 7 días/)).toBeVisible()

  await page.getByLabel('Período del reporte').selectOption('custom')
  await expect(page.getByLabel('Fecha inicial del reporte')).toBeVisible()
  await expect(page.getByLabel('Fecha final del reporte')).toBeVisible()
})

test('Mesas abre en otra pestaña sin sacar al comercio de Pedidos', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await expect(page.getByRole('heading', { name: 'Pedidos' })).toBeVisible()

  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Mesas', exact: true }).click()
  const mesasPage = await popupPromise
  await mesasPage.waitForLoadState('domcontentloaded')
  await expect(mesasPage).toHaveURL(/\/mesas$/)
  await expect(page.getByRole('heading', { name: 'Pedidos' })).toBeVisible()
  await mesasPage.close()
})
