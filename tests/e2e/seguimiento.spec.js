import { test, expect } from '@playwright/test'
import { seedPedidoLocal, setupPizzeriaTestQA } from './helpers.js'

const COMERCIO_SLUG = 'pizzeria-test-qa'

test('cliente puede abrir el seguimiento en vivo de su último pedido confirmado', async ({ page }) => {
  await setupPizzeriaTestQA(page)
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
