import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin, seedPedidoLocal, setupPizzeriaTestQA } from './helpers'

const COMERCIO_SLUG = 'pizzeria-test-qa'

test('flujo de pedidos: detalle e intercambio de estado', async ({ page }) => {
  // Asegurar que el comercio de prueba esté configurado correctamente
  await setupPizzeriaTestQA(page)

  const clienteNombre = `QA Pedido Flow ${Date.now()}`
  await seedPedidoLocal(page, { comercioSlug: COMERCIO_SLUG, clienteNombre })

  // Volver a la vista admin
  await loginAsSuperAdmin(page)
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 })
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
  const comerciosButton = page.getByRole('button', { name: 'Comercios' })
  if (await comerciosButton.isVisible().catch(() => false)) {
    await comerciosButton.click()
  }
  const comercioCard = page.getByText('Pizzeria Test QA').locator('xpath=../..')
  await expect(comercioCard).toBeVisible({ timeout: 10000 })
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()
  await page.getByPlaceholder(/Buscar por #ID, nombre o tel/i).fill(clienteNombre)
  await expect(page.getByRole('button', { name: /Tomar pedido|Marcar listo|Despachar/ }).first()).toBeVisible({ timeout: 10000 })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Ver detalle' }).first().click()
  const detailDialog = page.getByRole('dialog')
  await expect(detailDialog).toBeVisible()
  const detailBox = await detailDialog.boundingBox()
  expect(detailBox?.x).toBeLessThanOrEqual(1)
  expect(detailBox?.y).toBeLessThanOrEqual(1)
  expect(detailBox?.width).toBeGreaterThanOrEqual(389)
  expect(detailBox?.height).toBeGreaterThanOrEqual(843)
  await expect.poll(() => detailDialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Editar pedido' }).click()
  await expect(page.getByRole('dialog', { name: /Editar pedido #/ })).toBeVisible()
  await page.getByRole('button', { name: /Agregar una unidad de/ }).first().click()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Pedido actualizado y total recalculado.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Imprimir ticket' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

  const accionPedido = page.getByRole('button', { name: /Tomar pedido|Marcar listo|Despachar/ }).first()
  const accionAnterior = (await accionPedido.innerText()).trim()
  await accionPedido.click()

  if (accionAnterior === 'Tomar pedido') {
    await expect(page.getByRole('button', { name: 'Marcar listo' }).first()).toBeVisible()
  } else if (accionAnterior === 'Marcar listo') {
    await expect(page.getByRole('button', { name: 'Despachar' }).first()).toBeVisible()
  } else {
    await expect(page.getByRole('button', { name: 'Marcar entregado' }).first()).toBeVisible()
  }
})

test('la lista y las etapas conservan pedidos largos sin recortes', async ({page}, info) => {
  await setupPizzeriaTestQA(page)
  await seedPedidoLocal(page, {comercioSlug:COMERCIO_SLUG, clienteNombre:'Lucía Torres', estado:'pendiente'})
  await seedPedidoLocal(page, {comercioSlug:COMERCIO_SLUG, clienteNombre:'Carlos Suárez', estado:'listo'})
  await seedPedidoLocal(page, {comercioSlug:COMERCIO_SLUG, clienteNombre:'Cliente ' + 'A'.repeat(85), estado:'preparado'})
  await loginAsSuperAdmin(page)
  await page.getByText('Pizzeria Test QA').locator('xpath=../..').getByRole('button',{name:'Gestionar'}).click()
  await expect(page.getByText('Lucía Torres',{exact:true})).toBeVisible()
  for (const width of [1440,1024,390,320]) {
    await page.setViewportSize({width,height:940})
    for (const mode of ['Lista','Kanban']) {
      await page.getByTitle(mode,{exact:true}).click()
      const tickets = page.locator('.order-ticket')
      await expect(tickets).toHaveCount(3)
      await expect.poll(() => page.evaluate(() => {
        const blocks = document.querySelectorAll('.order-ticket, .order-toolbar, .order-ticket footer, .order-summary, .order-mode, .order-heading')
        return Array.from(blocks).filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth+1).map(el => el.className)
      })).toEqual([])
      if ([1440,390].includes(width)) await page.screenshot({path:info.outputPath(mode+width+'.png'),fullPage:true})
    }
  }
  await page.getByRole('button',{name:/^Listos:/}).click()
  await expect(page.locator('.order-ticket')).toHaveCount(1)
  await expect(page.getByText('Carlos Suárez',{exact:true})).toBeVisible()
  await page.getByRole('tab',{name:/Historial/}).click()
  await expect(page.getByRole('searchbox',{name:'Buscar pedidos'})).toBeVisible()
})
