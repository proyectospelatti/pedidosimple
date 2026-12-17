import { test, expect } from '@playwright/test'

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
