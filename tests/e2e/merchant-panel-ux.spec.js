import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('panel del comerciante prioriza operación y agrupa su configuración', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()

  await expect(page.getByRole('region', { name: 'Resumen operativo' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Todos: \d+ pedidos$/ })).toHaveAttribute('aria-pressed', 'true')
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

  await expect(page.getByRole('button', { name: /Guardado automáticamente|Guardado en este dispositivo/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Producto activo\. Cambiar a producto pausado/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Visible en menú\. Cambiar a oculto del menú/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Con delivery\. Cambiar a sin delivery/ }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Configuración' }).click()
  await expect(page.getByRole('heading', { name: /lo esencial para recibir pedidos|configuración esencial está completa/i })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Secciones de configuración' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Datos de mi local/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Entregas/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Cobros/ }).first()).toBeVisible()
})

test('panel del comerciante conserva acciones esenciales en celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()

  await expect(page.getByRole('button', { name: 'Pedidos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Menú', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Más', exact: true })).toBeVisible()
  const mobileNav = page.getByRole('navigation', { name: 'Navegación principal del comercio' })
  await expect(mobileNav).toBeVisible()
  await expect(mobileNav.getByRole('button', { name: /Mesas|Reportes/ })).toBeVisible()
  await expect(mobileNav.getByRole('button', { name: 'Cliente' })).toHaveCount(0)
  await mobileNav.getByRole('button', { name: 'Más' }).click()
  const moreSheet = page.getByRole('dialog', { name: 'Más opciones' })
  await expect(moreSheet).toBeVisible()
  await expect(moreSheet.getByRole('button', { name: /QR del menú/ })).toBeVisible()
  await moreSheet.getByRole('button', { name: /Configuración/ }).click()
  await expect(page.getByRole('button', { name: /Cambiar sección/ })).toHaveCount(0)
  const settingsSheet = page.getByRole('navigation', { name: 'Secciones de configuración' })
  await expect(settingsSheet).toBeVisible()
  await expect(settingsSheet.getByRole('button', { name: /Datos de mi local/ })).toBeVisible()
  await expect(settingsSheet.getByRole('button', { name: /Cobros/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /lo esencial para recibir pedidos|configuración esencial está completa/i })).toBeVisible()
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

test('menu del comerciante no desborda el ancho en celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await expect(page.getByText('Menú y productos')).toBeVisible()

  const pageWidths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))
  expect(pageWidths.content).toBeLessThanOrEqual(pageWidths.viewport)
  await expect(page.locator('.merchant-menu-filters__row').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Añadir producto/ }).first()).toBeVisible()
})

test('el editor de producto deja las opciones avanzadas plegadas al comenzar', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: /Añadir producto/ }).first().click()

  await expect(page.getByRole('heading', { name: 'Nuevo producto' })).toBeVisible()
  await expect(page.getByText(/Empezá por lo esencial/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agregar producto', exact: true })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toBeInViewport()
  const availability = page.locator('.merchant-product-availability')
  await expect(availability).toBeVisible()
  await expect(availability).not.toHaveAttribute('open', '')
  await availability.locator('summary').click()
  await expect(page.getByText('Disponible para pedidos online de clientes')).toBeVisible()
  await expect(page.getByText('Disponible para delivery')).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()
})

test('configuración permite entrar directamente a cada tarea y buscar por nombre', async ({page}) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button',{name:'Gestionar'}).first().click()
  await page.getByRole('button',{name:'Ajustes',exact:true}).click()
  const directory = page.getByRole('navigation',{name:'Secciones de configuración'})
  for (const [word, label, text] of [
    ['estado','Abrir o cerrar el local','Zona de riesgo'],
    ['color','Apariencia','Personalizado'],
    ['demora','Demoras','Resaltar pedidos demorados'],
    ['pin','Mi equipo','Generar PIN'],
    ['salón','Mesas','Sistema de mesas'],
    ['ticket','Tickets','Tamaño de ticket'],
    ['mitad','Opciones del menú','Exigir completar mitades']
  ]) {
    await directory.getByRole('searchbox').fill(word)
    await directory.getByRole('button',{name:new RegExp('^'+label)}).click()
    await expect(page.getByText(text).first()).toBeVisible()
    await page.getByRole('button',{name:'← Configuración'}).click()
  }
})
