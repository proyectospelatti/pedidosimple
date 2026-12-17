import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin, setupPizzeriaTestQA } from './helpers'

const COMERCIO_NOMBRE = 'Pizzeria Test QA'

async function abrirPedidoManualComoAdmin(page) {
  await setupPizzeriaTestQA(page)
  await loginAsSuperAdmin(page)
  const comercioCard = page.getByText(COMERCIO_NOMBRE).locator('xpath=../..')
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()
  await page.getByRole('button', { name: 'Pedido manual', exact: true }).click()
  return page.getByRole('dialog', { name: 'Pedido manual' })
}

test('pedido manual separa menú, items y formulario en escritorio y celular', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const pedidoDialog = await abrirPedidoManualComoAdmin(page)
  await expect(pedidoDialog).toBeVisible()

  const menuPanel = pedidoDialog.locator('.manual-order-menu')
  const itemsPanel = pedidoDialog.locator('.manual-order-items')
  const formPanel = pedidoDialog.locator('.manual-order-form')
  const actionsPanel = pedidoDialog.locator('.manual-order-actions')
  await expect(menuPanel.getByText('Menú', { exact: true })).toBeVisible()
  await expect(itemsPanel.getByText('Items seleccionados', { exact: true })).toBeVisible()
  await expect(formPanel.getByText('Formulario y acciones', { exact: true })).toBeVisible()

  const [menuBox, itemsBox, formBox, actionsBox] = await Promise.all([
    menuPanel.boundingBox(),
    itemsPanel.boundingBox(),
    formPanel.boundingBox(),
    actionsPanel.boundingBox(),
  ])
  expect(menuBox.x).toBeLessThan(itemsBox.x)
  expect(itemsBox.x).toBeLessThan(formBox.x)
  expect(actionsBox.x).toBeGreaterThanOrEqual(formBox.x - 1)
  expect(actionsBox.x + actionsBox.width).toBeLessThanOrEqual(formBox.x + formBox.width + 1)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => pedidoDialog.locator('.manual-order-layout').evaluate((element) => getComputedStyle(element).gridTemplateColumns)).not.toContain(' ')
  expect(await menuPanel.evaluate((element) => getComputedStyle(element).gridRowStart)).toBe('1')
  expect(await itemsPanel.evaluate((element) => getComputedStyle(element).gridRowStart)).toBe('2')
  expect(await formPanel.evaluate((element) => getComputedStyle(element).gridRowStart)).toBe('3')
  expect(await actionsPanel.evaluate((element) => getComputedStyle(element).gridRowStart)).toBe('4')
})

test('sin servidor el pedido manual muestra el error y conserva el borrador', async ({ page }) => {
  const dialog = await abrirPedidoManualComoAdmin(page)
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).first().click()
  await page.getByRole('button', { name: 'Agregar al pedido', exact: true }).click()
  await dialog.getByPlaceholder('Cliente (ej: Mostrador)').fill('Pedido sin conexión QA')
  await dialog.getByRole('button', { name: 'Guardar en historial', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('No hay conexión con el servidor')
  await expect(dialog.getByPlaceholder('Cliente (ej: Mostrador)')).toHaveValue('Pedido sin conexión QA')
  await expect(dialog.locator('.manual-order-items')).toContainText('1 items')
  await expect(dialog.getByRole('button', { name: 'Guardar en historial', exact: true })).toBeEnabled()
})

async function conectarApiDePrueba(page) {
  const { comercios, users } = await page.evaluate(() => ({
    comercios: JSON.parse(localStorage.getItem('delivery_admin_comercios_cache_v2')),
    users: JSON.parse(localStorage.getItem('delivery_admin_users_v1')),
  }))
  for (const c of comercios) {
    c.planId = 'pedidos_mesas'
    c.mesasHabilitadas = true
  }
  const pedidos = []
  await page.addInitScript(() => { window.__E2E_API__ = location.origin })
  await page.route('**/api/**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const body = req.postDataJSON() || {}
    let data = null
    if (path === '/api/comercios') data = comercios
    if (path.startsWith('/api/staff/')) {
      const id = body.id || 'pin:' + users.length
      const person = users.find(u => u.id === id) || { id, usuario: id, nombre: body.nombre + ' ' + body.apellido, role: body.role, comercioId: Number(path.split('/')[3]) }
      person.activo = body.action !== 'revoke'
      if (!body.id) users.push(person)
      data = {person, pin: person.activo ? (body.id ? '12345679' : '12345678') : null}
    }
    if (path === '/api/users') {
      if (req.method() === 'PUT') users.push(body)
      data = req.method() === 'GET' ? users : body
    }
    if (path === '/api/pedidos') {
      if (req.method() === 'POST') pedidos.push(body)
      data = req.method() === 'GET' ? pedidos : body
    }
    if (path.startsWith('/api/pedidos/') && req.method() === 'PATCH') {
      const pedido = pedidos.find(p => String(p.id) === path.split('/').pop())
      data = Object.assign(pedido, body)
    }
    await route.fulfill({ json: { ok: true, data } })
  })
  await page.reload()
  await expect(page.getByText(COMERCIO_NOMBRE).first()).toBeVisible()
}

test('comercio puede crear pedido manual y verlo en historial', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  await loginAsSuperAdmin(page)
  await conectarApiDePrueba(page)

  const comercioCard = page.getByText(COMERCIO_NOMBRE).locator('xpath=../..')
  await expect(comercioCard).toBeVisible({ timeout: 15000 })
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()

  const pedidosTab = page.getByRole('tab', { name: /Pedidos/i })
  if (await pedidosTab.isVisible().catch(() => false)) {
    await pedidosTab.click()
  }

  const clienteManual = `QA Manual ${Date.now()}`

  await page.getByRole('button', { name: 'Pedido manual', exact: true }).click()
  await expect(page.getByPlaceholder('Cliente (ej: Mostrador)')).toBeVisible({ timeout: 10000 })

  await page.getByRole('button', { name: 'Agregar', exact: true }).first().click()
  await page.getByRole('button', { name: 'Agregar al pedido', exact: true }).click()
  await page.getByPlaceholder('Cliente (ej: Mostrador)').fill(clienteManual)
  await page.getByRole('button', { name: /Guardar en historial/i }).click()

  await expect(page.getByRole('tab', { name: /Historial/i })).toBeVisible({ timeout: 10000 })
  await expect(page.getByText(clienteManual)).toBeVisible({ timeout: 15000 })
})

test('pedido manual con delivery conserva el repartidor al despachar', async ({ page }) => {
  await setupPizzeriaTestQA(page)
  await loginAsSuperAdmin(page)
  await conectarApiDePrueba(page)

  const comercioCard = page.getByText(COMERCIO_NOMBRE).locator('xpath=../..')
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()
  const resumenOperativo = page.getByRole('region', { name: 'Resumen operativo' })
  await page.getByRole('button', { name: /^Men/ }).click()
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Configuración' }).click()
  await page.getByRole('button', { name: /Mi equipo/ }).first().click()

  const deliveryName = 'Juan Pérez'
  const team = page.locator('.team-pins')
  await team.getByLabel('Nombre').fill('Juan')
  await expect(team.getByText('Generar PIN')).toBeDisabled()
  await team.getByLabel('Apellido').fill('Pérez')
  await team.getByText('Generar PIN').click()
  await expect(team.locator('.team-person')).toContainText(deliveryName)
  await team.getByText('Ocultar PIN').click()

  await page.getByRole('button', { name: 'Pedidos', exact: true }).click()
  await page.getByRole('button', { name: 'Pedido manual', exact: true }).click()
  const pedidoDialog = page.getByRole('dialog', { name: 'Pedido manual' })
  const envioSelect = pedidoDialog.locator('select').filter({ has: page.locator('option', { hasText: /^Delivery$/ }) })
  await envioSelect.selectOption({ label: 'Delivery' })
  await pedidoDialog.getByPlaceholder(/Direccion \/ referencia/i).fill('Calle QA 123')
  await pedidoDialog.locator('select').filter({ has: page.locator('option', { hasText: deliveryName }) }).selectOption({ label: deliveryName })
  await pedidoDialog.getByRole('button', { name: 'Agregar', exact: true }).first().click()
  await page.getByRole('button', { name: 'Agregar al pedido', exact: true }).click()

  const clienteManual = `QA Delivery ${Date.now()}`
  await pedidoDialog.getByPlaceholder('Cliente (ej: Mostrador)').fill(clienteManual)
  await pedidoDialog.getByRole('button', { name: 'Agregar a pedidos', exact: true }).click()

  const notificationStack = page.getByLabel('Notificaciones del panel')
  await expect(notificationStack).toBeVisible()
  await expect.poll(() => notificationStack.evaluate(element => getComputedStyle(element).position)).toBe('fixed')
  const resumenAntes = await resumenOperativo.boundingBox()
  await notificationStack.getByRole('button', { name: 'Cerrar aviso de nuevo pedido' }).click()
  await expect(notificationStack.getByRole('status')).toHaveCount(0)
  const resumenDespues = await resumenOperativo.boundingBox()
  expect(Math.abs((resumenDespues?.y || 0) - (resumenAntes?.y || 0))).toBeLessThan(1)

  await expect(page.getByText(clienteManual, { exact: true })).toBeVisible({ timeout: 15000 })
  const despachar = page.getByRole('button', { name: /Despachar/i })
  await expect(despachar).toBeVisible()
  const pending = () => page.evaluate(() => JSON.parse(localStorage.getItem('pedidosimple_offline_queue_v1') || '[]'))
  const endpoint = '**/api/pedidos/*'
  await page.route(endpoint, route => route.request().method() === 'PATCH' ? route.abort('connectionfailed') : route.fallback())
  await despachar.click()
  await expect.poll(pending).toMatchObject([{type:'pedido:update',payload:{estado:'en_camino'}}])
  await page.unroute(endpoint)
  const retry = page.waitForResponse(response => response.url().includes('/api/pedidos/') && response.request().method() === 'PATCH' && response.ok())
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  expect((await retry).request().postDataJSON().estado).toBe('en_camino')
  await expect.poll(pending).toEqual([])
  await expect(page.getByRole('dialog', { name: 'Asignar repartidor' })).toHaveCount(0)
})

test('equipo genera, renueva y desactiva el PIN personal de un mozo', async ({page}) => {
  await setupPizzeriaTestQA(page)
  await loginAsSuperAdmin(page)
  await conectarApiDePrueba(page)
  await page.getByText(COMERCIO_NOMBRE).locator('xpath=../..').getByRole('button', {name:'Gestionar'}).click()
  await page.getByRole('button', {name:'Ajustes', exact:true}).click()
  await page.getByRole('searchbox', {name:'Buscar ajustes'}).fill('PIN')
  await page.locator('.merchant-settings-directory').getByText('Mi equipo', {exact:true}).click()
  const team = page.locator('.team-pins')
  await team.getByLabel('Nombre').fill('Ana')
  await team.getByLabel('Apellido').fill('Ruiz')
  await team.getByLabel('Rol').selectOption('mozo')
  await team.getByText('Generar PIN').click()
  await expect(team.locator('output')).toHaveText('12345678')
  await expect(team.locator('.team-person')).toContainText('Ana Ruiz')
  page.on('dialog', d => d.accept())
  await team.getByText('Renovar PIN').click()
  await expect(team.locator('output')).toHaveText('12345679')
  await team.getByText('Desactivar').click()
  await expect(team.locator('output')).toHaveCount(0)
  await expect(team.locator('.team-person')).toContainText('Sin acceso')
})
