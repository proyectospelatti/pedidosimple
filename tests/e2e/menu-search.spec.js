import { test, expect } from '@playwright/test'
import { completeMerchantSetupIfVisible, loginAsSuperAdmin } from './helpers.js'

const COMERCIO = 'Busqueda Menu QA'
const COMERCIO_SIGLAS = 'BQ'
const COMERCIO_USER = 'busqueda_menu_qa'
const COMERCIO_PASS = 'test1234'

async function loginAsComercio(page) {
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

  await page.goto('/login')
  await page.getByPlaceholder('Ej: parrilla').fill(COMERCIO_USER)
  await page.locator('input[type="password"]').fill(COMERCIO_PASS)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText(COMERCIO).first()).toBeVisible({ timeout: 8000 })
  await completeMerchantSetupIfVisible(page)
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await expect(page.getByRole('button', { name: /Guardado automáticamente|Guardando|Guardado en este dispositivo/ })).toBeVisible()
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
  await page.getByPlaceholder('Ej: Hamburguesas, Pizzas...', { exact: true }).fill(cat)
}

async function ensureProducto(page, { nombre, categoria, descripcion, precio }) {
  if (await page.getByText(nombre).isVisible().catch(() => false)) return
  await page.getByRole('button', { name: /Añadir producto/i }).first().click()
  await page.getByPlaceholder('Milanesa napolitana').fill(nombre)
  await selectOrCreateCategoria(page, categoria)
  await page.getByPlaceholder(/Ej: Con salsa de tomate/).fill(descripcion)
  await page.locator('input[type="number"]').first().fill(precio)
  await page.getByRole('button', { name: /agregar producto/i }).click()
  await expect(page.getByText(nombre).first()).toBeVisible({ timeout: 6000 })
}

test('edicion de menu permite buscar productos creados', async ({ page }) => {
  await loginAsComercio(page)
  await ensureProducto(page, {
    nombre: 'Pizza Fugazzeta QA',
    categoria: 'Pizzas QA',
    descripcion: 'Cebolla y queso',
    precio: '6000',
  })
  await ensureProducto(page, {
    nombre: 'Hamburguesa Doble QA',
    categoria: 'Hamburguesas QA',
    descripcion: 'Doble carne',
    precio: '7500',
  })

  await page.getByPlaceholder('Buscar productos...').fill('fugazzeta')
  await expect(page.getByText('Pizza Fugazzeta QA').first()).toBeVisible()
  await expect(page.getByText('Hamburguesa Doble QA').first()).toBeHidden()
  await expect(page.locator('[draggable="true"]').filter({ has: page.getByText('Pizza Fugazzeta QA', { exact: true }) })).toHaveCount(1)

  await page.getByLabel('Limpiar busqueda de productos').click()
  await expect(page.getByText('Hamburguesa Doble QA').first()).toBeVisible()
})
