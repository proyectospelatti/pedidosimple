import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('la landing y el registro muestran los precios vigentes por defecto', async ({ page }) => {
  await page.goto('/')
  await page.locator('#plan').scrollIntoViewIfNeeded()
  const landingPlans = page.locator('.pricing-card')
  await expect(landingPlans).toHaveCount(2)
  await expect(landingPlans.nth(0)).toContainText('25.000')
  await expect(landingPlans.nth(1)).toContainText('50.000')
  await expect(landingPlans.nth(0)).toContainText('Productos ilimitados')
  await expect(landingPlans.nth(0)).toContainText('Un QR para acceder a tu menú personalizado con tu logo')
  await expect(page.getByText('Menú digital QR ilimitado con tu marca y logo', { exact: true })).toHaveCount(0)
  await expect(page.getByText('1 mes de prueba gratis', { exact: true })).toBeVisible()

  await page.goto('/crear-comercio')
  await expect(page.getByText('1 mes gratis · luego $25.000/mes')).toBeVisible()
  await expect(page.getByText('1 mes gratis · luego $50.000/mes')).toBeVisible()
  await expect(page.getByText(/No necesitás tarjeta para empezar/)).toBeVisible()
  await expect(page.getByText(/salón, planos, reservas y acceso para mozos/)).toBeVisible()
})

test('la landing explica las funciones completas y se adapta a celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page).toHaveTitle('Menú Online y Carta Virtual QR para Restaurantes | PedidoSimple')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /menú online.*código QR/i)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://pedidosimple.online/')
  await expect(page.getByRole('heading', { name: 'Cómo funciona tu Menú Online en 3 simples pasos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Creá tu menú online y obtené tu QR' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Hacé que pedir sea tan fácil como elegir.' })).toBeVisible()
  const menuLines = page.locator('.menu-toggle span')
  await expect(menuLines).toHaveCount(2)
  const linePositions = await menuLines.evaluateAll((lines) => lines.map((line) => Math.round(line.getBoundingClientRect().top)))
  expect(linePositions[0]).not.toBe(linePositions[1])
  const heroTopBeforeMenu = await page.locator('.hero-section').evaluate((element) => element.getBoundingClientRect().top)
  await page.getByRole('button', { name: 'Abrir menú' }).click()
  await expect(page.getByRole('button', { name: 'Cerrar menú' })).toHaveAttribute('aria-expanded', 'true')
  const heroTopAfterMenu = await page.locator('.hero-section').evaluate((element) => element.getBoundingClientRect().top)
  expect(heroTopAfterMenu).toBe(heroTopBeforeMenu)
  await page.getByRole('navigation', { name: 'Navegación móvil', exact: true }).getByRole('link', { name: 'Funciones', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Todo lo que incluye tu Menú Online y Sistema Gastronómico' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Salón, mesas y mozos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Reportes para entender tus ventas' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Control absoluto de tus mesas, mozos y comandas' })).toBeVisible()
  await expect(page.getByAltText('Vista compacta de mesas y estados de ocupación en PedidoSimple')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

for (const guide of [
  ['/menu-digital/', 'Menú digital para restaurantes con código QR'],
  ['/menu-online/', 'Menú online para recibir pedidos sin comisión'],
  ['/menu-virtual/', 'Menú virtual simple, rápido y siempre actualizado'],
  ['/recursos/', 'Recursos para vender y organizar mejor tu comercio gastronómico'],
  ['/recursos/menu-digital-para-pizzerias/', 'Menú digital para pizzerías: tamaños, gustos y pedidos claros'],
  ['/recursos/menu-digital-para-rotiserias/', 'Menú digital para rotiserías: publicá el menú del día y recibí pedidos'],
  ['/recursos/sistema-de-delivery-propio/', 'Sistema de delivery propio para recibir pedidos directos'],
  ['/recursos/software-para-restaurantes-con-mesas/', 'Software para restaurantes con mesas, reservas y mozos'],
]) {
  test(`la guía ${guide[0]} tiene contenido SEO único y funciona en celular`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    // Vite sirve los index estáticos con el nombre explícito durante E2E;
    // Apache los publica con la URL limpia indicada por el canonical.
    await page.goto(`${guide[0]}index.html`)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.getByRole('heading', { name: guide[1], exact: true })).toBeVisible()
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://pedidosimple.online${guide[0]}`)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}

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
