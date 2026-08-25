import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

async function seedDeliveryView(page, { apple = false } = {}) {
  await page.addInitScript(({ useAppleMaps }) => {
    const comercioId = 501
    const deliveryUserId = 'delivery_501_qa'
    const now = new Date().toISOString()
    const comercio = {
      id: comercioId,
      nombre: 'Comercio Delivery QA',
      siglas: 'CD',
      slug: 'comercio-delivery-qa',
      activo: true,
      subscriptionStatus: 'active',
      menu: [],
      envios: [{ id: 1, tipo: 'Delivery', costo: 1000, on: true }],
      pagos: [{ id: 1, metodo: 'Efectivo', on: true }],
      contacto: { telefono: '', direccion: '', horarios: [] },
    }
    const deliveryUser = {
      id: deliveryUserId,
      role: 'delivery',
      comercioId,
      usuario: 'delivery.qa',
      password: 'test123456',
      nombre: 'Delivery QA',
      activo: true,
    }
    const pedido = {
      id: 99001,
      comercioId,
      estado: 'en_camino',
      deliveryUserId,
      hora: now,
      cliente: { nombre: 'Cliente Mapa', telefono: '1122334455', direccion: 'Av. Corrientes 1234, CABA' },
      items: [{ itemId: 1, nombre: 'Producto QA', precio: 5000, qty: 1 }],
      envio: { tipo: 'Delivery', costo: 1000 },
      pago: { metodo: 'Efectivo', estado: 'pendiente_entrega' },
      total: 6000,
    }
    localStorage.setItem('delivery_admin_comercios_cache_v2', JSON.stringify([comercio]))
    localStorage.setItem('delivery_admin_pedidos_cache_v2', JSON.stringify([pedido]))
    localStorage.setItem('delivery_admin_users_v1', JSON.stringify([
      { id: 'sa', role: 'superadmin', usuario: 'admin', password: 'admin123', nombre: 'Super Admin' },
      deliveryUser,
    ]))
    localStorage.setItem('delivery_admin_selected_comercio_v1', String(comercioId))
    sessionStorage.setItem('delivery_admin_session_tab_v1', JSON.stringify({
      ...deliveryUser,
      deliveryUserId,
      authPassword: 'test123456',
      at: now,
    }))
    if (useAppleMaps) {
      Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
      Object.defineProperty(navigator, 'platform', { configurable: true, value: 'iPhone' })
    }
  }, { useAppleMaps: apple })
  await page.goto('/comercio-delivery-qa/delivery')
  await expect(page.getByText('Cliente Mapa', { exact: true })).toBeVisible()
}

test('flujo delivery: crear, editar y eliminar delivery en cualquier comercio', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 })

  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Configuración' }).click()
  await page.getByRole('button', { name: /Usuarios y accesos/ }).first().click()
  await page.getByRole('button', { name: 'Editar sección' }).click()
  await expect(page.getByText(/Usuarios repartidores/)).toBeVisible({ timeout: 5000 })

  const deliverySectionHeader = page.getByText(/^Usuarios repartidores/)
  await deliverySectionHeader.locator('..').getByRole('button', { name: '+ Agregar' }).click()

  const timestamp = Date.now()
  const username = `test-del-${timestamp}`
  const deliveryName = `Delivery QA ${timestamp}`
  await page.getByPlaceholder('juan.delivery').fill(username)
  await page.getByPlaceholder('Ej: Juan Pérez').fill(deliveryName)
  await page.getByPlaceholder('mínimo 6 caracteres').fill('test123456')
  await page.getByPlaceholder('repetir').fill('test123456')
  await page.getByRole('button', { name: 'Guardar repartidor' }).click()

  const deliveryCard = page.getByText(deliveryName, { exact: true }).locator('..').locator('..')
  await expect(deliveryCard).toBeVisible({ timeout: 10000 })

  await deliveryCard.getByRole('button', { name: 'Editar' }).click()
  const updatedName = `${deliveryName} Editado`
  await page.getByPlaceholder('Ej: Juan Pérez').fill(updatedName)
  await page.getByRole('button', { name: 'Guardar repartidor' }).click()

  const updatedCard = page.getByText(updatedName, { exact: true }).locator('..').locator('..')
  await expect(updatedCard).toBeVisible({ timeout: 10000 })

  await updatedCard.getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.getByRole('heading', { name: 'Eliminar repartidor' })).toBeVisible()
  await page.getByRole('button', { name: 'Eliminar repartidor' }).click()
  await expect(page.getByText(updatedName, { exact: true })).toHaveCount(0, { timeout: 10000 })
})

test('flujo equipo: eliminar un mozo existente', async ({ page }) => {
  const mozoName = `Mozo QA ${Date.now()}`
  await page.addInitScript(({ name }) => {
    window.localStorage.setItem('delivery_admin_users_v1', JSON.stringify([
      { id: 'sa', role: 'superadmin', usuario: 'admin', password: 'admin123', nombre: 'Super Admin' },
      { id: 'mz:999991', role: 'mozo', comercioId: 1, usuario: 'mozo-qa', password: 'test123456', nombre: name, activo: true },
    ]))
  }, { name: mozoName })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Configuración' }).click()
  await page.getByRole('button', { name: /Usuarios y accesos/ }).first().click()
  await page.getByRole('button', { name: 'Editar sección' }).click()

  const mozoCard = page.getByText(mozoName, { exact: true }).locator('..').locator('..')
  await expect(mozoCard).toBeVisible()
  await mozoCard.getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.getByRole('heading', { name: 'Eliminar mozo' })).toBeVisible()
  await page.getByRole('button', { name: 'Eliminar mozo' }).click()
  await expect(page.getByText(mozoName, { exact: true })).toHaveCount(0)
})

test('delivery inicia navegacion en Google Maps con el destino cargado', async ({ page }) => {
  await seedDeliveryView(page)
  const navegar = page.getByRole('link', { name: /Iniciar navegacion/ })
  await expect(navegar).toHaveAttribute('href', /google\.com\/maps\/dir\/\?api=1/)
  await expect(navegar).toHaveAttribute('href', /destination=Av\.%20Corrientes%201234%2C%20CABA/)
  await expect(navegar).toHaveAttribute('href', /dir_action=navigate/)
})

test('delivery usa Apple Maps en iPhone', async ({ page }) => {
  await seedDeliveryView(page, { apple: true })
  const navegar = page.getByRole('link', { name: /Iniciar navegacion/ })
  await expect(navegar).toHaveAttribute('href', /maps\.apple\.com\/\?daddr=/)
  await expect(navegar).toHaveAttribute('href', /dirflg=d/)
})
