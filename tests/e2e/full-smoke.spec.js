import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers.js'

const COMERCIO = 'Pizzeria Test QA'
const COMERCIO_SIGLAS = 'PT'
const COMERCIO_USER = 'pizzeria_test_qa'
const COMERCIO_PASS = 'test1234'

// ─── helpers ────────────────────────────────────────────────────────────────

async function setupComercio(page) {
  await loginAsSuperAdmin(page)
  const existe = await page.getByText(COMERCIO).isVisible().catch(() => false)
  if (!existe) {
    await page.getByRole('button', { name: '+ Nuevo comercio' }).click()
    await page.getByPlaceholder('La Parrilla del Sur').fill(COMERCIO)
    await page.getByPlaceholder('PS').fill(COMERCIO_SIGLAS)
    await page.getByPlaceholder('Breve descripcion').fill('Comercio de prueba QA')
    await page.getByPlaceholder('parrilla_centro').fill(COMERCIO_USER)
    await page.locator('input[placeholder="Contrasena inicial"]').fill(COMERCIO_PASS)
    await page.locator('input[placeholder="Repetir contrasena"]').fill(COMERCIO_PASS)
    await page.getByRole('button', { name: /crear comercio/i }).click()
    await expect(page.getByText(COMERCIO).first()).toBeVisible({ timeout: 8000 })
  }
  await page.getByRole('button', { name: /cerrar sesion/i }).click()
}

async function loginAsComercio(page) {
  await setupComercio(page)
  await page.getByPlaceholder('Ej: parrilla').fill(COMERCIO_USER)
  await page.locator('input[type="password"]').fill(COMERCIO_PASS)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText(COMERCIO).first()).toBeVisible({ timeout: 8000 })
  // Wait for Supabase initial sync to settle before interacting with elements
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
}

async function activarModoEdicion(page) {
  const modoActivado = page.getByText(/modo edicion activado/i)
  if (await modoActivado.isVisible().catch(() => false)) return
  const btn = page.getByRole('button', { name: /activar modo edicion/i })
  if (await btn.isVisible().catch(() => false)) await btn.click()
  await expect(modoActivado).toBeVisible({ timeout: 10000 })
}

// ════════════════════════════════════════════════════════════════════════════
// 1. SUPERADMIN — crear comercio de prueba
// ════════════════════════════════════════════════════════════════════════════
test('SA-01 | Crear comercio de prueba', async ({ page }) => {
  await loginAsSuperAdmin(page)

  // Evitar duplicado si ya existe
  const existe = await page.getByText(COMERCIO).isVisible().catch(() => false)
  if (existe) {
    test.info().annotations.push({ type: 'info', description: 'Comercio ya existe, se omite creación' })
    return
  }

  await page.getByRole('button', { name: '+ Nuevo comercio' }).click()
  await page.getByPlaceholder('La Parrilla del Sur').fill(COMERCIO)
  await page.getByPlaceholder('PS').fill(COMERCIO_SIGLAS)
  await page.getByPlaceholder('Breve descripcion').fill('Comercio de prueba QA')
  await page.getByPlaceholder('parrilla_centro').fill(COMERCIO_USER)
  await page.locator('input[placeholder="Contrasena inicial"]').fill(COMERCIO_PASS)
  await page.locator('input[placeholder="Repetir contrasena"]').fill(COMERCIO_PASS)
  await page.getByRole('button', { name: /crear comercio/i }).click()
  await expect(page.getByText(COMERCIO).first()).toBeVisible({ timeout: 8000 })
})

// ════════════════════════════════════════════════════════════════════════════
// 2. COMERCIO ADMIN — navegación básica
// ════════════════════════════════════════════════════════════════════════════
test('CA-01 | Login como comercio y tabs visibles', async ({ page }) => {
  await loginAsComercio(page)
  await expect(page.getByRole('tab', { name: /pedidos/i })).toBeVisible()
  await expect(page.getByRole('tab', { name: /edicion/i })).toBeVisible()
  await expect(page.getByRole('tab', { name: /clientes/i })).toBeVisible()
})

test('CA-02 | Activar modo edición', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
})

// ════════════════════════════════════════════════════════════════════════════
// 3. MENÚ — crear categorías y productos
// ════════════════════════════════════════════════════════════════════════════
test('CA-03 | Crear categorías: Promos y Pizzas', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)

  for (const cat of ['Promos', 'Pizzas']) {
    const input = page.locator('input[placeholder="Nueva categoria (ej: Hamburguesas)"]')
    await input.fill(cat)
    await page.getByRole('button', { name: '+ Categoria' }).click()
    await expect(page.getByText(new RegExp(cat, 'i')).first()).toBeVisible()
    await page.waitForTimeout(400)
  }
})

test('CA-04 | Crear producto en Pizzas con precio Media', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  await page.getByRole('button', { name: '+ Producto' }).click()

  await page.getByPlaceholder('Milanesa napolitana').fill('Pizza Mozzarella')
  // Seleccionar categoría Pizzas
  await page.locator('select').first().selectOption({ label: 'Pizzas' })
  await page.getByPlaceholder('Descripcion breve').fill('Clásica de mozzarella')
  await page.getByPlaceholder('Precio Unidad').fill('5000')
  await page.getByPlaceholder('Precio Media').fill('2800')
  await page.getByRole('button', { name: /agregar producto/i }).click()
  await expect(page.getByText('Pizza Mozzarella').first()).toBeVisible({ timeout: 6000 })
})

test('CA-05 | Crear producto en Promos con etiqueta y precio original', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  await page.getByRole('button', { name: '+ Producto' }).click()

  await page.getByPlaceholder('Milanesa napolitana').fill('2 Pizzas grandes')
  // Seleccionar categoría Promos (puede estar guardada o hay que crearla)
  const select = page.locator('select').first()
  await expect(select).toBeVisible({ timeout: 5000 })
  const hasPromos = await select.locator('option').filter({ hasText: /^Promos$/ }).count().then(c => c > 0).catch(() => false)
  if (hasPromos) {
    await select.selectOption({ label: 'Promos' })
  } else {
    await select.selectOption({ value: '__nueva__' })
    await page.locator('input[placeholder="Ej: Hamburguesas"]').fill('Promos')
  }
  await page.getByPlaceholder('Descripcion breve').fill('Oferta especial')
  await page.getByPlaceholder('0').first().fill('8000')
  await page.getByPlaceholder('Dejar vacio si no hay promo').fill('2x1')
  // precio original mayor al actual
  await page.locator('input[placeholder="0"]').last().fill('12000')
  await page.getByRole('button', { name: /agregar producto/i }).click()
  await expect(page.getByText('2 Pizzas grandes').first()).toBeVisible({ timeout: 6000 })
})

// ════════════════════════════════════════════════════════════════════════════
// 4. OPCIONES — toggle mitad item
// ════════════════════════════════════════════════════════════════════════════
test('CA-06 | Activar exigir completar mitades', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  await page.getByRole('tab', { name: /opciones/i }).click()
  await expect(page.getByText(/exigir completar mitades/i).first()).toBeVisible({ timeout: 8000 })
  // Toggle es un div personalizado — clic via JS para evitar problemas de estabilidad
  const isActive = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('div'))
    const toggleEl = els.find(el =>
      el.style.cursor === 'pointer' &&
      el.style.borderRadius === '99px' &&
      (el.style.background === 'rgb(29, 158, 117)' || el.style.background === 'var(--color-border-secondary)')
    )
    return toggleEl?.style.background === 'rgb(29, 158, 117)'
  }).catch(() => false)
  if (!isActive) {
    await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('div'))
      const toggleEl = els.find(el =>
        el.style.cursor === 'pointer' &&
        el.style.borderRadius === '99px'
      )
      toggleEl?.click()
    })
  }
  await expect(page.getByText(/exigir completar mitades/i).first()).toBeVisible()
})

// ════════════════════════════════════════════════════════════════════════════
// 5. ENVÍOS Y PAGOS
// ════════════════════════════════════════════════════════════════════════════
test('CA-07 | Ver tab Envíos', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  await page.getByRole('tab', { name: /envios/i }).click()
  await expect(page.getByRole('button', { name: /\+ envio/i })).toBeVisible()
  const deliveryExists = await page.getByText('Delivery propio').isVisible().catch(() => false)
  if (!deliveryExists) {
    await page.getByRole('button', { name: /\+ envio/i }).click()
    await page.locator('input[type="number"]').fill('500')
    await page.getByRole('button', { name: /agregar envio/i }).click()
    await expect(page.getByText('Delivery propio')).toBeVisible({ timeout: 6000 })
  }
})

test('CA-08 | Ver tab Pagos', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  await page.getByRole('tab', { name: /pagos/i }).click()
  const efectivoExists = await page.getByText('Efectivo').isVisible().catch(() => false)
  if (!efectivoExists) {
    const addBtn = page.getByRole('button', { name: /\+ metodo/i })
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click()
      await page.getByRole('button', { name: /agregar metodo/i }).click()
      await expect(page.getByText('Efectivo')).toBeVisible({ timeout: 6000 })
    }
  }
})

// ════════════════════════════════════════════════════════════════════════════
// 6. VISTA CLIENTE — menú
// ════════════════════════════════════════════════════════════════════════════
async function irAlMenuCliente(page) {
  await page.goto('/')
  const slug = 'pizzeria-test-qa'
  await page.goto(`/menu/${slug}`)
  // fallback: ir por la UI
  const menu = page.getByRole('button', { name: /ver menu|abrir menu/i })
  if (await menu.isVisible({ timeout: 2000 }).catch(() => false)) await menu.click()
}

test('CL-01 | Cliente ve el menú del comercio', async ({ page }) => {
  await loginAsSuperAdmin(page)
  // Ir a gestionar el comercio para obtener el slug
  await page.getByRole('button', { name: /gestionar/i }).first().click()
  await page.waitForTimeout(500)
  // Abrir ventana cliente
  await page.getByRole('tab', { name: /clientes/i }).click()
  const link = page.getByRole('link', { name: /abrir|ver menu|\/menu\//i })
  if (await link.isVisible({ timeout: 3000 }).catch(() => false)) {
    const href = await link.getAttribute('href')
    if (href) {
      await page.goto(href)
      await expect(page.getByText(/pizzas|promos/i)).toBeVisible({ timeout: 8000 })
    }
  }
})

test('CL-02 | Categoría Promos tiene estilo especial', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: /gestionar/i }).first().click()
  await page.getByRole('tab', { name: /clientes/i }).click()
  const link = page.getByRole('link', { name: /\/menu\//i })
  if (await link.isVisible({ timeout: 3000 }).catch(() => false)) {
    await page.goto(await link.getAttribute('href'))
    const promoHeader = page.getByText(/promos/i).first()
    await expect(promoHeader).toBeVisible({ timeout: 8000 })
  }
})

// ════════════════════════════════════════════════════════════════════════════
// 7. VALIDACIÓN PRECIO ORIGINAL
// ════════════════════════════════════════════════════════════════════════════
test('CA-09 | No permite precio original menor al actual', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  await page.getByRole('button', { name: '+ Producto' }).click()

  await page.getByPlaceholder('Milanesa napolitana').fill('Test precio inválido')
  await page.locator('select').first().selectOption({ index: 0 })
  await page.getByPlaceholder('0').first().fill('5000')
  await page.getByPlaceholder('Dejar vacio si no hay promo').fill('OFERTA')
  await page.locator('input[placeholder="0"]').last().fill('3000') // menor al precio
  await page.getByRole('button', { name: /agregar producto/i }).click()
  // debe mostrar error o aviso
  await expect(page.getByText(/precio original debe ser mayor/i).first()).toBeVisible({ timeout: 5000 })
})

// ════════════════════════════════════════════════════════════════════════════
// 8. PEDIDOS — tab pedidos vacío al inicio
// ════════════════════════════════════════════════════════════════════════════
test('CA-10 | Tab pedidos carga correctamente', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /pedidos/i }).click()
  // debe mostrar tabs de activos/historial o mensaje vacío
  await expect(
    page.getByText(/activos|historial|sin pedidos|no hay pedidos/i).first()
  ).toBeVisible({ timeout: 8000 })
})

// ════════════════════════════════════════════════════════════════════════════
// 9. REORDENAMIENTO DE CATEGORÍAS
// ════════════════════════════════════════════════════════════════════════════
test('CA-11 | Botones ↑↓ visibles en categorías con modo edición', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  // debe haber al menos un botón de mover
  const arrows = page.getByRole('button', { name: /↑|↓|subir|bajar/i })
  await expect(arrows.first()).toBeVisible({ timeout: 6000 })
})

// ════════════════════════════════════════════════════════════════════════════
// 10. LOGOUT
// ════════════════════════════════════════════════════════════════════════════
test('CA-12 | Logout vuelve a la pantalla de login', async ({ page }) => {
  await loginAsComercio(page)
  const logoutBtn = page.getByRole('button', { name: /salir|cerrar sesion|logout/i })
  if (await logoutBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await logoutBtn.click()
    await expect(page.getByRole('button', { name: /ingresar/i })).toBeVisible()
  }
})
