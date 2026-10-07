import { expect, test } from '@playwright/test'

const COMERCIOS_KEY = 'delivery_admin_comercios_cache_v2'

test('el modo WhatsApp conserva el historial de la app y no promete pedidos sin conexión', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/menu/parrilla-del-sur')
  await expect(page.getByText('La Parrilla del Sur')).toBeVisible()
  await page.evaluate((storageKey) => {
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    const comercio = comercios.find((item) => item.slug === 'parrilla-del-sur')
    if (!comercio) throw new Error('No se encontro el comercio de prueba')
    comercio.forzarApertura = true
    comercio.forzarCierre = false
    comercio.subscriptionStatus = 'active'
    comercio.subscriptionActiveUntil = '2099-12-31T23:59:59.000Z'
    comercio.contacto = { ...(comercio.contacto || {}), gestionPedidos: 'whatsapp', pedidosWhatsapp: '+54 9 11 2345-6789' }
    comercio.envios = (comercio.envios || []).map((envio) => ({ ...envio, on: true, horarios: [] }))
    comercio.pagos = (comercio.pagos || []).map((pago) => ({ ...pago, on: pago.metodo === 'Efectivo' }))
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))

    const appOrder = { id: 987650, comercioId: comercio.id, estado: 'entregado', cliente: { nombre: 'Pedido de la app' }, items: [], total: 1000 }
    const whatsappOrder = { id: 987651, comercioId: comercio.id, estado: 'pendiente', esWhatsapp: true, origen: 'whatsapp', cliente: { nombre: 'Pedido de WhatsApp' }, items: [], total: 1000 }
    window.localStorage.setItem('delivery_admin_pedidos_cache_v2', JSON.stringify([appOrder, whatsappOrder]))
    window.localStorage.setItem(`historial_${comercio.id}`, JSON.stringify([String(appOrder.id), String(whatsappOrder.id)]))
  }, COMERCIOS_KEY)
  await page.reload()

  const modoPedidos = await page.evaluate((storageKey) => {
    const comercio = JSON.parse(window.localStorage.getItem(storageKey) || '[]').find((item) => item.slug === 'parrilla-del-sur')
    return { gestionPedidos: comercio?.contacto?.gestionPedidos, pedidosWhatsapp: comercio?.contacto?.pedidosWhatsapp }
  }, COMERCIOS_KEY)
  expect(modoPedidos).toEqual({ gestionPedidos: 'whatsapp', pedidosWhatsapp: '+54 9 11 2345-6789' })

  await expect(page.getByRole('button', { name: 'Mis pedidos anteriores (1)' })).toBeVisible()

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
  await datosCliente.nth(0).fill('Cliente WhatsApp')
  await datosCliente.nth(1).fill('1122334455')
  await datosCliente.nth(2).fill('Calle 123')
  await page.getByRole('button', { name: /Elegir entrega/ }).click()
  await page.getByText('Retiro en local', { exact: true }).click()
  await page.getByRole('button', { name: /Elegir forma de pago/ }).click()
  await page.getByText('Efectivo', { exact: true }).click()
  await page.getByRole('button', { name: 'Pago exacto' }).click()
  await expect(page.getByText('El pedido se enviará por WhatsApp')).toBeVisible()
  await page.context().setOffline(true)

  await expect(page.getByText('Conectate a internet para registrar el pedido en la aplicación y abrir WhatsApp.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enviar pedido por WhatsApp' })).toBeDisabled()
})
