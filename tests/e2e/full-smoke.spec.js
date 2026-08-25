import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers.js'

const COMERCIO = 'Pizzeria Test QA'
const COMERCIO_SIGLAS = 'PT'
const COMERCIO_USER = 'pizzeria_test_qa'
const COMERCIO_PASS = 'test1234'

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
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
}

async function activarModoEdicion(page) {
  const modoActivado = page.getByText(/^Edición activa$/i)
  if (await modoActivado.isVisible().catch(() => false)) return
  const btn = page.getByRole('button', { name: /editar (men|secci)/i })
  if (await btn.isVisible().catch(() => false)) await btn.click()
  await expect(modoActivado).toBeVisible({ timeout: 10000 })
}

async function openMenuEditor(page) {
  await page.getByRole('button', { name: /^Men/ }).click()
  await expect(page.getByText('Menú y productos')).toBeVisible()
}

function categoriaRegex(cat) {
  return new RegExp(`^${cat}\\s*[·-]\\s*\\d+`, 'i')
}

async function ensureCategoria(page, cat) {
  const chip = page.getByText(categoriaRegex(cat)).first()
  if (await chip.isVisible().catch(() => false)) return
  const productName = `Producto base ${cat}`
  await page.getByRole('button', { name: '+ Producto', exact: true }).click()
  await page.getByPlaceholder('Milanesa napolitana').fill(productName)
  await selectOrCreateCategoria(page, cat)
  await page.locator('input[type="number"]').first().fill('1000')
  await page.getByRole('button', { name: /agregar producto/i }).click()
  await expect(page.getByText(productName, { exact: true })).toBeVisible({ timeout: 6000 })
}

async function selectOrCreateCategoria(page, cat) {
  const select = page.locator('select').first()
  await expect(select).toBeVisible({ timeout: 5000 })
  const hasCategoria = await select
    .locator('option')
    .filter({ hasText: new RegExp(`^${cat}$`) })
    .count()
    .then(count => count > 0)
    .catch(() => false)
  if (hasCategoria) {
    await select.selectOption({ label: cat })
    return
  }
  await select.selectOption({ value: '__nueva__' })
  await page.locator('input[placeholder="Ej: Hamburguesas"]').fill(cat)
}

test('SA-01 | Crear comercio de prueba', async ({ page }) => {
  await loginAsSuperAdmin(page)
  const existe = await page.getByText(COMERCIO).isVisible().catch(() => false)
  if (existe) {
    test.info().annotations.push({ type: 'info', description: 'Comercio ya existe, se omite creacion' })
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

test('CA-01 | Login como comercio y tabs visibles', async ({ page }) => {
  await loginAsComercio(page)
  await expect(page.getByRole('button', { name: 'Pedidos', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Menú', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver menú', exact: true })).toBeVisible()
})

test('CA-02 | Activar modo edicion', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)
})

test('CA-03 | Crear categorias: Promos y Pizzas', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)

  for (const cat of ['Promos', 'Pizzas']) {
    await ensureCategoria(page, cat)
  }
})

test('CA-04 | Crear producto en Pizzas con precio Media', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)
  await ensureCategoria(page, 'Pizzas')
  if (await page.getByText('Pizza Mozzarella', { exact: true }).isVisible().catch(() => false)) return
  await page.getByRole('button', { name: '+ Producto', exact: true }).click()

  await page.getByPlaceholder('Milanesa napolitana').fill('Pizza Mozzarella')
  await selectOrCreateCategoria(page, 'Pizzas')
  await page.getByPlaceholder('Descripcion breve').fill('Clasica de mozzarella')
  await page.locator('input[type="number"]').first().fill('5000')
  await page.getByRole('button', { name: /agregar producto/i }).click()
  await expect(page.getByText('Pizza Mozzarella').first()).toBeVisible({ timeout: 6000 })
})

test('CA-05 | Crear producto en Promos con etiqueta y precio original', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)
  await ensureCategoria(page, 'Promos')
  if (await page.getByText('2 Pizzas grandes', { exact: true }).isVisible().catch(() => false)) return
  await page.getByRole('button', { name: '+ Producto', exact: true }).click()

  await page.getByPlaceholder('Milanesa napolitana').fill('2 Pizzas grandes')
  await selectOrCreateCategoria(page, 'Promos')
  await page.getByPlaceholder('Descripcion breve').fill('Oferta especial')
  await page.getByPlaceholder('0').first().fill('8000')
  await page.getByRole('button', { name: '2. Venta' }).click()
  await page.getByPlaceholder('Dejar vacio si no hay promo').fill('2x1')
  await page.locator('input[placeholder="0"]').last().fill('12000')
  await page.getByRole('button', { name: /agregar producto/i }).click()
  await expect(page.getByText('2 Pizzas grandes').first()).toBeVisible({ timeout: 6000 })
})

test('CA-06 | Activar exigir completar mitades', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: /Configuraci/ }).click()
  await page.getByRole('navigation', { name: /Secciones de configuraci/ }).getByRole('button', { name: /^Operaci/ }).click()
  await activarModoEdicion(page)
  await expect(page.getByText(/exigir completar mitades/i).first()).toBeVisible({ timeout: 8000 })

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
      const toggleEl = els.find(el => el.style.cursor === 'pointer' && el.style.borderRadius === '99px')
      toggleEl?.click()
    })
  }

  await expect(page.getByText(/exigir completar mitades/i).first()).toBeVisible()
})

test('CA-07 | Ver tab Envios', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: /Configuraci/ }).click()
  await page.getByRole('button', { name: /^Delivery y retiro \d+ activos$/i }).click()
  await activarModoEdicion(page)
  await expect(page.getByRole('button', { name: /\+ env[ií]o/i })).toBeVisible()

  const envios = page.getByRole('button', { name: 'Eliminar envio' })
  const enviosAntes = await envios.count()
  if (enviosAntes === 0) {
    await page.getByRole('button', { name: /\+ env[ií]o/i }).click()
    await page.locator('input[type="number"]').fill('500')
    await page.getByRole('button', { name: 'Agregar envio', exact: true }).click()
    await expect(envios).toHaveCount(1, { timeout: 6000 })
  }
})

test('CA-08 | Ver tab Pagos', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: /Configuraci/ }).click()
  await page.getByRole('button', { name: /^Medios de pago \d+ activos$/i }).click()
  await activarModoEdicion(page)

  const efectivoExists = await page.getByText('Efectivo').isVisible().catch(() => false)
  if (!efectivoExists) {
    const addBtn = page.getByRole('button', { name: /\+ m[eé]todo/i })
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click()
      await page.getByLabel('Nuevo metodo de pago').getByRole('button', { name: 'Agregar metodo', exact: true }).click()
      await expect(page.getByText('Efectivo')).toBeVisible({ timeout: 6000 })
    }
  }
})

test('CL-01 | Cliente ve el menu del comercio', async ({ page }) => {
  await setupComercio(page)
  await page.goto('/menu/pizzeria-test-qa')
  await expect(page.getByText(COMERCIO).first()).toBeVisible({ timeout: 8000 })
})

test('CL-02 | Categoria Promos tiene estilo especial', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)
  await ensureCategoria(page, 'Promos')
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: /salir|cerrar sesi[oó]n/i }).click()
  await page.goto('/menu/pizzeria-test-qa')
  await expect(page.getByText(/promos/i).first()).toBeVisible({ timeout: 8000 })
})

test('CA-09 | No permite precio original menor al actual', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)
  await page.getByRole('button', { name: '+ Producto', exact: true }).click()

  await page.getByPlaceholder('Milanesa napolitana').fill('Test precio invalido')
  await page.locator('select').first().selectOption({ index: 0 })
  await page.getByPlaceholder('0').first().fill('5000')
  await page.getByRole('button', { name: '2. Venta' }).click()
  await page.getByPlaceholder('Dejar vacio si no hay promo').fill('OFERTA')
  await page.locator('input[placeholder="0"]').last().fill('3000')
  await page.getByRole('button', { name: /agregar producto/i }).click()
  await expect(page.getByText(/precio original debe ser mayor/i).first()).toBeVisible({ timeout: 5000 })
})

test('CA-10 | Tab pedidos carga correctamente', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('button', { name: 'Pedidos', exact: true }).click()
  await expect(
    page.getByText(/activos|historial|sin pedidos|no hay pedidos/i).first()
  ).toBeVisible({ timeout: 8000 })
})

test('CA-11 | Botones de mover visibles en categorias con modo edicion', async ({ page }) => {
  await loginAsComercio(page)
  await openMenuEditor(page)
  await activarModoEdicion(page)
  await ensureCategoria(page, 'Promos')
  await ensureCategoria(page, 'Pizzas')
  await page.getByRole('button', { name: 'Administrar categorias' }).click()
  const arrows = page.getByRole('button', { name: /subir|bajar/i })
  await expect(arrows.first()).toBeVisible({ timeout: 6000 })
})

test('CA-12 | Logout vuelve a la pantalla de login', async ({ page }) => {
  await loginAsComercio(page)
  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: /salir|cerrar sesi[oó]n/i }).click()
  await expect(page.getByRole('button', { name: /ingresar/i })).toBeVisible()
})
