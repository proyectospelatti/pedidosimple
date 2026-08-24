import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin, setupPizzeriaTestQA } from './helpers'

const COMERCIO_NOMBRE = 'Pizzeria Test QA'
const COMERCIO_SLUG = 'pizzeria-test-qa'
const COMERCIOS_STORAGE_KEY = 'delivery_admin_comercios_cache_v2'
const PEDIDOS_STORAGE_KEY = 'delivery_admin_pedidos_cache_v2'

async function abrirGestionComercio(page) {
  await loginAsSuperAdmin(page)
  const comercioCard = page.getByText(COMERCIO_NOMBRE).locator('xpath=../..')
  await expect(comercioCard).toBeVisible({ timeout: 10000 })
  await comercioCard.getByRole('button', { name: 'Gestionar' }).click()
}

async function seedPedidoPendienteLocal(page, clienteNombre) {
  return page.evaluate(({ slug, clienteNombre, comerciosKey, pedidosKey }) => {
    const parseArray = (value) => {
      try {
        const parsed = JSON.parse(value || '[]')
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    }

    const comercios = parseArray(window.localStorage.getItem(comerciosKey))
    const comercio = comercios.find((item) => String(item?.slug || '').toLowerCase() === String(slug || '').toLowerCase())
    if (!comercio || !comercio.id) {
      throw new Error('No se encontro comercio para seed de pedido local')
    }

    const now = new Date().toISOString()
    const pedidoId = Number(`${Date.now()}${Math.floor(Math.random() * 1000)}`)
    const trackingToken = `qa-${Math.random().toString(16).slice(2, 10)}-${Date.now().toString(16)}`
    const pedido = {
      id: pedidoId,
      trackingToken,
      comercioId: comercio.id,
      comercioNombre: String(comercio.nombre || COMERCIO_NOMBRE),
      hora: now,
      createdAt: now,
      fechaDia: now.slice(0, 10),
      estado: 'pendiente',
      origenPedido: 'cliente_menu',
      cliente: {
        nombre: clienteNombre,
        telefono: '1122334455',
        direccion: 'Calle QA 789',
        comentario: '',
      },
      items: [
        {
          id: 'qa-item-1',
          nombre: 'Pizza Mozzarella',
          qty: 1,
          precio: 5000,
        },
      ],
      envio: {
        tipo: 'Delivery propio',
        costo: 500,
      },
      pago: {
        metodo: 'Efectivo',
        montoCon: 10000,
        cambio: 4500,
        estado: 'pendiente',
      },
      subtotal: 5000,
      total: 5500,
    }

    const pedidos = parseArray(window.localStorage.getItem(pedidosKey))
    pedidos.unshift(pedido)
    window.localStorage.setItem(pedidosKey, JSON.stringify(pedidos))

    return { pedidoId, trackingToken }
  }, {
    slug: COMERCIO_SLUG,
    clienteNombre,
    comerciosKey: COMERCIOS_STORAGE_KEY,
    pedidosKey: PEDIDOS_STORAGE_KEY,
  })
}

test('funcionan QR de menu y rechazo con motivo visible para cliente', async ({ page }) => {
  test.setTimeout(180000)
  await setupPizzeriaTestQA(page)

  // Seed local para no depender de backend remoto en E2E
  const clienteNombre = `QA Rechazo ${Date.now()}`
  const { trackingToken } = await seedPedidoPendienteLocal(page, clienteNombre)

  // 1) QR del menu en panel de comercio
  await abrirGestionComercio(page)
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'QR del menú', exact: true }).click()
  await expect(page.getByText(/QR del men/i)).toBeVisible({ timeout: 10000 })
  await expect(page.getByAltText(/QR men/i)).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('button', { name: /Descargar PNG/i })).toBeEnabled()
  await expect(page.getByText(/\/menu\/pizzeria-test-qa$/)).toBeVisible()
  await page.getByRole('button', { name: /Copiar link/i }).click()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

  // 2) Rechazar pedido en panel con motivo
  await page.getByPlaceholder(/Buscar por #ID, nombre o tel/i).fill(clienteNombre)
  const tarjetaPedido = page.locator('.MuiPaper-root').filter({ hasText: clienteNombre }).first()
  await expect(tarjetaPedido).toBeVisible({ timeout: 15000 })
  await tarjetaPedido.getByRole('button', { name: 'Rechazar' }).click()

  await expect(page.getByText(/Rechazar pedido #/i)).toBeVisible({ timeout: 10000 })
  await page.getByRole('button', { name: 'Fuera de zona de entrega' }).click()
  await page.getByRole('button', { name: 'Rechazar pedido' }).click()

  // 3) Cliente ve el motivo en seguimiento
  await page.goto(`/seguimiento/${trackingToken}`)
  await expect(page.getByText(/Pedido rechazado/i)).toBeVisible({ timeout: 15000 })
  await expect(page.getByText(/Motivo:\s*Fuera de zona de entrega/i)).toBeVisible({ timeout: 15000 })
})
