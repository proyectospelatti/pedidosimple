import { expect } from '@playwright/test'

export async function loginAsSuperAdmin(page) {
  await page.goto('/login')
  await page.getByPlaceholder('Ej: parrilla').fill('admin')
  await page.locator('input[type="password"]').fill('admin123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible()
  // Wait for initial data sync to settle before interacting with elements
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
}

const PIZZERIA = {
  nombre: 'Pizzeria Test QA',
  siglas: 'PT',
  usuario: 'pizzeria_test_qa',
  password: 'test1234',
}

async function activarModoEdicion(page) {
  const modoActivado = page.getByText(/modo edicion activado/i)
  if (await modoActivado.isVisible().catch(() => false)) return
  const btn = page.getByRole('button', { name: /activar modo edicion/i })
  if (await btn.isVisible().catch(() => false)) await btn.click()
  await expect(modoActivado).toBeVisible({ timeout: 10000 })
}

/** Garantiza que el comercio Pizzeria Test QA exista con menú, envío y pago listos. */
export async function setupPizzeriaTestQA(page) {
  // 1. Crear comercio si no existe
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
  await page.getByRole('button', { name: /cerrar sesion/i }).click()

  // 2. Login como comercio
  await page.goto('/login')
  await page.getByPlaceholder('Ej: parrilla').fill(PIZZERIA.usuario)
  await page.locator('input[type="password"]').fill(PIZZERIA.password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText(PIZZERIA.nombre).first()).toBeVisible({ timeout: 8000 })
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})

  // 3. Asegurar al menos un producto activo
  await page.getByRole('tab', { name: /edicion/i }).click()
  await activarModoEdicion(page)
  const hayProducto = await page.getByText('Pizza Mozzarella').isVisible().catch(() => false)
  if (!hayProducto) {
    await page.getByRole('button', { name: '+ Producto' }).click()
    await page.getByPlaceholder('Milanesa napolitana').fill('Pizza Mozzarella')
    const select = page.locator('select').first()
    await expect(select).toBeVisible({ timeout: 5000 })
    const hasPizzas = await select.locator('option').filter({ hasText: /^Pizzas$/ }).count().then(c => c > 0).catch(() => false)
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

  // 4. Asegurar método de envío
  await page.getByRole('tab', { name: /env[ií]os/i }).click()
  const hayDelivery = await page.getByText('Delivery propio').isVisible().catch(() => false)
  if (!hayDelivery) {
    await page.getByRole('button', { name: /\+ env[ií]o/i }).click()
    await page.locator('input[type="number"]').fill('500')
    await page.getByRole('button', { name: /agregar envio/i }).click()
    await expect(page.getByText('Delivery propio')).toBeVisible({ timeout: 6000 })
  }

  // 5. Asegurar método de pago Efectivo
  await page.getByRole('tab', { name: /pagos/i }).click()
  const hayEfectivo = await page.getByText('Efectivo').isVisible().catch(() => false)
  if (!hayEfectivo) {
    const addBtn = page.getByRole('button', { name: /\+ m[eé]todo/i })
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click()
      await page.getByRole('button', { name: /agregar metodo/i }).click()
      await expect(page.getByText('Efectivo')).toBeVisible({ timeout: 6000 })
    }
  }

  // 6. Volver al inicio para dejar la sesión limpia (la descarta)
  await page.getByRole('button', { name: /cerrar sesion/i }).click()
}
