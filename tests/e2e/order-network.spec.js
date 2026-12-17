import { expect, test } from '@playwright/test'

const COMERCIOS_KEY = 'delivery_admin_comercios_cache_v2'

test('un corte antes o después de guardar no confirma en falso ni duplica el pedido', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/menu/parrilla-del-sur')
  await expect(page.getByText('La Parrilla del Sur')).toBeVisible()
  const store = await page.evaluate((storageKey) => {
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    const comercio = comercios.find((item) => item.slug === 'parrilla-del-sur')
    if (!comercio) throw new Error('No se encontro el comercio de prueba')
    comercio.forzarApertura = true
    comercio.forzarCierre = false
    comercio.subscriptionStatus = 'active'
    comercio.subscriptionActiveUntil = '2099-12-31T23:59:59.000Z'
    comercio.contacto = { ...(comercio.contacto || {}), gestionPedidos: 'app', pedidosWhatsapp: '+54 9 11 2345-6789' }
    comercio.envios = (comercio.envios || []).map((envio) => ({ ...envio, on: true, horarios: [] }))
    comercio.pagos = (comercio.pagos || []).map((pago) => ({ ...pago, on: pago.metodo === 'Efectivo' }))
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))

    return comercio
  }, COMERCIOS_KEY)
  const attempts = []
  const orders = new Map()
  await page.addInitScript(() => { window.__E2E_API__ = location.origin })
  await page.route('**/api/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    let data = path.startsWith('/api/public/comercios/') ? store : []
    if (path === '/api/pedidos' && request.method() === 'POST') {
      const {id, trackingToken} = request.postDataJSON()
      expect(request.postDataJSON().items[0].ingredientes[0].grupoNombre).toBeTruthy()
      attempts.push({id, trackingToken})
      if (attempts.length === 1) return route.abort('connectionfailed')
      if (!orders.has(id)) orders.set(id, {id, trackingToken})
      if (attempts.length === 2) return route.abort('connectionreset')
      await new Promise(resolve => setTimeout(resolve, 1200))
      data = orders.get(id)
    }
    await route.fulfill({json:{ok:true, data}})
  })
  await page.reload()
  const addFirstProduct = page.getByRole('button', { name: /^Agregar / }).first()
  await expect(addFirstProduct).toBeVisible()
  await addFirstProduct.click()
  const productDialog = page.getByRole('dialog').last()
  if (await productDialog.isVisible().catch(() => false)) {
    let productoAgregado = false
    for (let intento = 0; intento < 8; intento += 1) {
      const confirmarAgregar = productDialog.getByRole('button', { name: /^Agregar/ }).last()
      if (await confirmarAgregar.isVisible().catch(() => false)) {
        await confirmarAgregar.click()
        productoAgregado = true
        break
      }

      const siguienteEtapa = productDialog.getByRole('button', { name: /Siguiente etapa/ })
      await expect(siguienteEtapa).toBeVisible()
      await expect(siguienteEtapa).toBeEnabled()
      await siguienteEtapa.click()
    }
    expect(productoAgregado).toBeTruthy()
  }
  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await page.getByRole('button', { name: 'Continuar con mis datos' }).click()
  const datosCliente = page.getByRole('textbox')
  await datosCliente.nth(0).fill('Cliente de prueba')
  await datosCliente.nth(1).fill('1122334455')
  await datosCliente.nth(2).fill('Calle 123')
  await page.getByRole('button', { name: /Elegir entrega/ }).click()
  await page.getByText('Retiro en local', { exact: true }).click()
  await page.getByRole('button', { name: /Elegir forma de pago/ }).click()
  await page.getByText('Efectivo', { exact: true }).click()
  await page.getByRole('button', { name: 'Pago exacto' }).click()

  const confirm = page.getByRole('button', {name:'Confirmar pedido', exact:true})
  await page.context().setOffline(true)
  await expect(confirm).toBeDisabled()
  await page.context().setOffline(false)
  for (const count of [0, 1]) {
    await confirm.click()
    await expect(page.getByRole('alert').filter({hasText:/No recibimos/})).toBeVisible()
    expect(orders.size).toBe(count)
    expect(page.url()).not.toContain('pedidoConfirmado=')
    await page.waitForTimeout(2100)
  }
  await confirm.click()
  await expect(page.getByRole('button', {name:'Preparando...'})).toBeDisabled()
  await expect(page).toHaveURL(/pedidoConfirmado=/)
  expect(attempts).toEqual(Array(3).fill(attempts[0]))
  expect(orders.size).toBe(1)
})
