import { test, expect } from '@playwright/test'
import { seedPedidoLocal, setupPizzeriaTestQA } from './helpers.js'

const COMERCIO_SLUG = 'pizzeria-test-qa'

test('cliente puede abrir el seguimiento en vivo de su último pedido confirmado', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/menu/${COMERCIO_SLUG}`)
  await page.evaluate((slug) => {
    const storageKey = 'delivery_admin_comercios_cache_v2'
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    const comercio = comercios.find((item) => item.slug === slug)
    if (!comercio) throw new Error('No se encontro el comercio para configurar el tema E2E')
    Object.assign(comercio, {
      menuTema: 'moderno',
      colorFondo: '#101418',
      colorCard: '#171C22',
      colorPrimario: '#F9C74F',
      colorTexto: '#FFFFFF',
      colorTextoGeneral: '#121212',
      colorBordeBtn: '#F9C74F',
    })
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))
  }, COMERCIO_SLUG)
  const pedido = await seedPedidoLocal(page, {
    comercioSlug: COMERCIO_SLUG,
    clienteNombre: 'QA Seguimiento',
    setAsLastTracking: true,
  })
  await page.goto(`/menu/${COMERCIO_SLUG}`)
  await page.getByRole('button', { name: 'Seguir ultimo pedido' }).click()

  await expect(page.getByText('Tiempo real')).toBeVisible()
  await expect(page.getByText('Pendiente', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copiar enlace de seguimiento' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/seguimiento/${pedido.trackingToken}$`))
  await expect(page.locator('.public-live-tracking')).toHaveCSS('background-color', 'rgb(16, 20, 24)')
  await expect(page.locator('.public-live-tracking__status')).toHaveCSS('background-color', 'rgb(23, 28, 34)')
  await expect(page.getByRole('button', { name: 'Copiar enlace de seguimiento' })).toHaveCSS('background-color', 'rgb(249, 199, 79)')
  await expect(page.getByRole('button', { name: 'Copiar enlace de seguimiento' })).toHaveCSS('color', 'rgb(23, 35, 61)')

  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByRole('button', { name: 'Seguir ultimo pedido' })).toBeVisible()
  await page.getByRole('button', { name: 'Seguir ultimo pedido' }).click()
  await expect(page.getByText('Tiempo real')).toBeVisible()
})

test('seguimiento apunta al pedido nuevo y no al anterior tras hacer otro pedido', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  const pedidoA = await seedPedidoLocal(page, {
    comercioSlug: COMERCIO_SLUG,
    clienteNombre: 'QA Seguimiento A',
    setAsLastTracking: true,
  })
  await page.goto(`/menu/${COMERCIO_SLUG}`)
  await page.getByRole('button', { name: 'Seguir ultimo pedido' }).click()
  await expect(page.getByText('Tiempo real')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/seguimiento/${pedidoA.trackingToken}$`))

  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByRole('button', { name: 'Seguir ultimo pedido' })).toBeVisible()

  const pedidoB = await seedPedidoLocal(page, {
    comercioSlug: COMERCIO_SLUG,
    clienteNombre: 'QA Seguimiento B',
    setAsLastTracking: true,
  })
  await page.goto(`/menu/${COMERCIO_SLUG}`)
  await page.getByRole('button', { name: 'Seguir ultimo pedido' }).click()
  await expect(page.getByText('Tiempo real')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/seguimiento/${pedidoB.trackingToken}$`))
  expect(pedidoB.trackingToken).not.toBe(pedidoA.trackingToken)
})
