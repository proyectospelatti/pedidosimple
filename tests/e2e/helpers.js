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
  const modoActivado = page.getByText(/edici[oó]n activada/i)
  if (await modoActivado.isVisible().catch(() => false)) return
  const btn = page.getByRole('button', { name: /activar edici[oó]n/i })
  if (await btn.isVisible().catch(() => false)) await btn.click()
  await expect(modoActivado).toBeVisible({ timeout: 10000 })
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

  await page.getByRole('button', { name: /^Men[uú]$/i }).click()
  await activarModoEdicion(page)
  const hayProducto = await page.getByText('Pizza Mozzarella').isVisible().catch(() => false)
  if (!hayProducto) {
    await page.getByRole('button', { name: '+ Producto' }).click()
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
      await page.locator('input[placeholder="Ej: Hamburguesas"]').fill('Pizzas')
    } else {
      await select.selectOption({ label: 'Pizzas' })
    }
    await page.locator('input[type="number"]').first().fill('5000')
    await page.getByRole('button', { name: /agregar producto/i }).click()
    await expect(page.getByText('Pizza Mozzarella').first()).toBeVisible({ timeout: 6000 })
  }

  await page.getByRole('button', { name: /Delivery\/retiro/i }).click()
  await asegurarEnvio(page, 'Delivery', '500')
  await asegurarEnvio(page, 'Retiro en local')

  await page.getByRole('button', { name: /^Pagos\b/i }).click()
  const hayEfectivo = await page.getByText('Efectivo').isVisible().catch(() => false)
  if (!hayEfectivo) {
    const addBtn = page.getByRole('button', { name: /\+ m[eé]todo/i })
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click()
      await page.getByRole('button', { name: 'Agregar metodo', exact: true }).first().click()
      await expect(page.getByText('Efectivo')).toBeVisible({ timeout: 6000 })
    }
  }

  const salirVisible = page.getByRole('button', { name: /salir|cerrar sesi[oó]n/i })
  if (!await salirVisible.isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Más', exact: true }).click()
  }
  const salir = page.getByRole('button', { name: /salir|cerrar sesi[oó]n/i }).or(page.getByRole('menuitem', { name: /salir|cerrar sesi[oó]n/i }))
  await salir.click()
}
