import { expect, test } from '@playwright/test'

const COMERCIOS_KEY = 'delivery_admin_comercios_cache_v2'

test('el cliente arma el pedido y lo abre completo en WhatsApp', async ({ page }) => {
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
    comercio.menu = [...(comercio.menu || []), { id: 987654, cat: 'Entradas', nombre: 'Papas WhatsApp QA', descripcion: '', precio: 1800, on: true, disponibleEnApp: true, disponibleParaDelivery: true, ingredientes: [], unidades: [] }]
    comercio.envios = (comercio.envios || []).map((envio) => ({ ...envio, on: true, horarios: [] }))
    comercio.pagos = (comercio.pagos || []).map((pago) => ({ ...pago, on: pago.metodo === 'Efectivo' }))
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))
  }, COMERCIOS_KEY)
  await page.reload()

  await page.getByRole('button', { name: 'Agregar Empanadas x6' }).click()
  await page.getByRole('dialog', { name: 'Personalizar Empanadas x6' }).getByRole('button', { name: /^Agregar / }).click()
  await page.getByRole('button', { name: 'Agregar Papas WhatsApp QA' }).click()
  await page.getByRole('dialog', { name: 'Personalizar Papas WhatsApp QA' }).getByRole('button', { name: /^Agregar / }).click()
  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await page.getByRole('button', { name: 'Continuar con mis datos' }).click()
  await page.getByPlaceholder('Maria Garcia').fill('Cliente WhatsApp')
  await page.getByPlaceholder('11 4567-8901').fill('1122334455')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle 123')
  await page.getByRole('button', { name: 'Elegir entrega' }).click()
  await page.getByText('Retiro en local', { exact: true }).click()
  await page.getByRole('button', { name: 'Elegir pago' }).click()
  await page.getByText('Efectivo', { exact: true }).click()
  await page.getByLabel('Monto de dinero en efectivo').fill('10000')

  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Enviar pedido por WhatsApp' }).click()
  const popup = await popupPromise
  expect(popup.url()).toContain('phone=5491123456789')
  const decodedPopupUrl = decodeURIComponent(popup.url()).replaceAll('+', ' ')
  expect(decodedPopupUrl).toContain('Cliente WhatsApp')
  expect(decodedPopupUrl).toContain('Empanadas x6')
  expect(decodedPopupUrl).toContain('___________')
  expect(decodedPopupUrl).toContain('Papas WhatsApp QA')
  await expect(page.getByRole('heading', { name: 'Tu pedido está listo' })).toBeVisible()
  await expect(page.getByText(/todavía no recibió el pedido/i)).toBeVisible()
})
