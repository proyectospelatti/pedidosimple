import { expect } from '@playwright/test'

export async function loginAsSuperAdmin(page) {
  await page.goto('/login')
  await page.getByPlaceholder('Ej: parrilla').fill('admin')
  await page.locator('input[type="password"]').fill('admin123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible()
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
}

const PIZZERIA = {
  nombre: 'Pizzeria Test QA',
  siglas: 'PT',
  usuario: 'pizzeria_test_qa',
  password: 'test1234',
}

async function activarModoEdicion(page) {
  await expect(page.getByRole('button', { name: /Guardado automáticamente|Guardando|Guardado en este dispositivo/ })).toBeVisible({ timeout: 10000 })
}

export async function completeMerchantSetupIfVisible(page) {
  const overlay = page.locator('.merchant-setup-overlay')
  const appeared = await overlay.waitFor({ state: 'visible', timeout: 15000 }).then(() => true).catch(() => false)
  if (!appeared) return
  const firstStep = overlay.getByRole('dialog')
  const phone = firstStep.getByLabel('WhatsApp o teléfono')
  if (!await phone.inputValue()) await phone.fill('1123456789')
  await firstStep.getByRole('button', { name: 'Guardar y continuar' }).click()
  const orders = page.getByRole('dialog', { name: /gestionar tus pedidos/i })
  await orders.getByRole('button', { name: 'Guardar y continuar' }).click()
  const shipping = page.getByRole('dialog', { name: /entregás los pedidos/i })
  await shipping.getByRole('button', { name: /Retiro en el local/i }).click()
  await shipping.getByRole('button', { name: 'Guardar y continuar' }).click()
  const schedule = page.getByRole('dialog', { name: /Cuándo recibís pedidos/i })
  await schedule.getByRole('button', { name: 'Todos los días' }).click()
  await schedule.getByRole('button', { name: 'Guardar y continuar' }).click()
  const payments = page.getByRole('dialog', { name: /Cómo pueden pagarte/i })
  await payments.getByRole('button', { name: /Efectivo/i }).click()
  await payments.getByRole('button', { name: 'Guardar y continuar' }).click()
  const menu = page.getByRole('dialog', { name: /Empecemos tu menú/i })
  await menu.getByLabel('Nombre del producto').fill('Producto inicial QA')
  await menu.getByLabel('Precio').fill('1000')
  await menu.getByRole('button', { name: 'Guardar y continuar' }).click()
  await page.getByRole('dialog', { name: /Tu comercio ya tiene una base/i }).getByRole('button', { name: 'Entrar a mi comercio' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

async function asegurarEnvio(page, tipo, costo = '0') {
  const envios = page.getByRole('button', { name: 'Eliminar envio' })
  const enviosAntes = await envios.count()
  const tiposExistentes = await envios.evaluateAll((buttons) => buttons.map((button) => button.parentElement?.textContent || ''))
  if (tiposExistentes.some((texto) => texto.toLowerCase().includes(tipo.toLowerCase()))) return
  await page.getByRole('button', { name: /\+ env[ií]o/i }).click()
  await page.locator('select').first().selectOption({ label: tipo })
  if (tipo !== 'Retiro en local') {
    await page.locator('input[type="number"]').fill(costo)
  }
  await page.getByRole('button', { name: 'Agregar envio', exact: true }).click()
  await expect(envios).toHaveCount(enviosAntes + 1, { timeout: 6000 })
}

const COMERCIOS_STORAGE_KEY = 'delivery_admin_comercios_cache_v2'
const PEDIDOS_STORAGE_KEY = 'delivery_admin_pedidos_cache_v2'
const TRACKING_STORAGE_KEY = 'delivery_tracking_by_comercio_v1'

export async function seedPedidoLocal(page, {
  comercioSlug = 'pizzeria-test-qa',
  clienteNombre = `Cliente QA ${Date.now()}`,
  estado = 'pendiente',
  setAsLastTracking = false,
} = {}) {
  return page.evaluate(({ comercioSlug, clienteNombre, estado, setAsLastTracking, comerciosKey, pedidosKey, trackingKey }) => {
    const readArray = (key) => {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(key) || '[]')
        return Array.isArray(parsed) ? parsed : []
      } catch {
        return []
      }
    }
    const comercios = readArray(comerciosKey)
    const comercio = comercios.find((item) => String(item?.slug || '').toLowerCase() === comercioSlug.toLowerCase())
    if (!comercio?.id) throw new Error(`No se encontró el comercio ${comercioSlug} para preparar el pedido E2E.`)

    const createdAt = new Date().toISOString()
    const pedidoId = Number(`${Date.now()}${Math.floor(Math.random() * 1000)}`)
    const trackingToken = `qa-${Math.random().toString(16).slice(2, 10)}-${Date.now().toString(16)}`
    const pedido = {
      id: pedidoId,
      trackingToken,
      comercioId: comercio.id,
      comercioNombre: comercio.nombre,
      hora: createdAt,
      createdAt,
      fechaDia: createdAt.slice(0, 10),
      estado,
      origenPedido: 'cliente_menu',
      cliente: {
        nombre: clienteNombre,
        telefono: '1122334455',
        direccion: 'Calle QA 789',
        comentario: '',
      },
      items: [{ id: `qa-item-${pedidoId}`, sourceItemId: 1, nombre: 'Pizza Mozzarella', qty: 1, precio: 5000 }],
      envio: { id: 1, tipo: 'Delivery propio', costo: 500 },
      pago: { id: 1, metodo: 'Efectivo', montoCon: 10000, cambio: 4500, estado: 'pendiente' },
      subtotal: 5000,
      total: 5500,
    }
    const pedidos = readArray(pedidosKey)
    window.localStorage.setItem(pedidosKey, JSON.stringify([pedido, ...pedidos]))

    if (setAsLastTracking) {
      let tracking = {}
      try {
        tracking = JSON.parse(window.localStorage.getItem(trackingKey) || '{}') || {}
      } catch {
        tracking = {}
      }
      tracking[String(comercio.id)] = trackingToken
      window.localStorage.setItem(trackingKey, JSON.stringify(tracking))
    }

    return { pedidoId, trackingToken, comercioId: comercio.id, clienteNombre }
  }, {
    comercioSlug,
    clienteNombre,
    estado,
    setAsLastTracking,
    comerciosKey: COMERCIOS_STORAGE_KEY,
    pedidosKey: PEDIDOS_STORAGE_KEY,
    trackingKey: TRACKING_STORAGE_KEY,
  })
}

/** Garantiza que el comercio Pizzeria Test QA exista con menu, envios y pago listos. */
export async function setupPizzeriaTestQA(page) {
  await loginAsSuperAdmin(page)
  const existe = await page.getByText(PIZZERIA.nombre).isVisible().catch(() => false)
  if (!existe) {
    await page.getByRole('button', { name: '+ Nuevo comercio' }).click()
    await page.getByPlaceholder('La Parrilla del Sur').fill(PIZZERIA.nombre)
    await page.getByPlaceholder('PS').fill(PIZZERIA.siglas)
    await page.getByPlaceholder('Breve descripcion').fill('Comercio de prueba QA')
    await page.getByPlaceholder('parrilla_centro').fill(PIZZERIA.usuario)
    await page.locator('input[placeholder="Contrasena inicial"]').fill(PIZZERIA.password)
    await page.locator('input[placeholder="Repetir contrasena"]').fill(PIZZERIA.password)
    await page.getByRole('button', { name: /crear comercio/i }).click()
    await expect(page.getByText(PIZZERIA.nombre).first()).toBeVisible({ timeout: 8000 })
  }
  await page.getByRole('button', { name: /salir|cerrar sesi[oó]n/i }).click()

  await page.goto('/login')
  await page.getByPlaceholder('Ej: parrilla').fill(PIZZERIA.usuario)
  await page.locator('input[type="password"]').fill(PIZZERIA.password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText(PIZZERIA.nombre).first()).toBeVisible({ timeout: 8000 })
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
  await completeMerchantSetupIfVisible(page)

  await page.getByRole('button', { name: /^Men[uú]$/i }).click()
  await activarModoEdicion(page)
  const hayProducto = await page.getByText('Pizza Mozzarella').isVisible().catch(() => false)
  if (!hayProducto) {
    await page.getByRole('button', { name: /Añadir producto/i }).first().click()
    await page.getByPlaceholder('Milanesa napolitana').fill('Pizza Mozzarella')
    const select = page.locator('select').first()
    await expect(select).toBeVisible({ timeout: 5000 })
    const hasPizzas = await select
      .locator('option')
      .filter({ hasText: /^Pizzas$/ })
      .count()
      .then((c) => c > 0)
      .catch(() => false)
    if (!hasPizzas) {
      await select.selectOption({ value: '__nueva__' })
      await page.getByPlaceholder('Ej: Hamburguesas, Pizzas...', { exact: true }).fill('Pizzas')
    } else {
      await select.selectOption({ label: 'Pizzas' })
    }
    await page.locator('input[type="number"]').first().fill('5000')
    await page.getByRole('button', { name: /agregar producto/i }).click()
    await expect(page.getByText('Pizza Mozzarella').first()).toBeVisible({ timeout: 6000 })
  }

  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Configuración' }).click()
  await page.getByRole('button', { name: /^Entregas \d+ activos$/i }).click()
  await activarModoEdicion(page)
  await asegurarEnvio(page, 'Delivery', '500')
  await asegurarEnvio(page, 'Retiro en local')

  await page.getByRole('button',{name:'← Configuración'}).click()
  await page.getByRole('button', { name: /^Cobros \d+ activos$/i }).click()
  await activarModoEdicion(page)
  const hayEfectivo = await page.getByText('Efectivo', { exact: true }).isVisible().catch(() => false)
  if (!hayEfectivo) {
    const addBtn = page.getByRole('button', { name: /\+ m[eé]todo/i })
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click()
      await page.getByRole('button', { name: 'Agregar metodo', exact: true }).first().click()
      await expect(page.getByText('Efectivo', { exact: true })).toBeVisible({ timeout: 6000 })
    }
  }

  const salirVisible = page.getByRole('button', { name: /salir|cerrar sesi[oó]n/i })
  if (!await salirVisible.isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Más', exact: true }).click()
  }
  const salir = page.getByRole('button', { name: /salir|cerrar sesi[oó]n/i }).or(page.getByRole('menuitem', { name: /salir|cerrar sesi[oó]n/i }))
  await salir.click()
}
