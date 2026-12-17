import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'
const commerceKey = 'delivery_admin_comercios_cache_v2'

test('recorrer las preguntas del producto y cancelar no cambia ningún comercio', async ({ page }, testInfo) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), commerceKey)
  await page.getByTitle('Editar producto', { exact: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Editar producto' })
  const oldName = await dialog.getByPlaceholder(/Ej: Milanesa napolitana/).inputValue()
  await dialog.getByRole('button', { name: /¿Tiene tamaños o presentaciones/ }).click()
  await expect(dialog.getByText('¿Tiene tamaños o presentaciones?', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: /^1 Básico/ }).click()
  await dialog.getByRole('button', { name: /¿Querés ofrecer un combo por cantidad/ }).click()
  await expect(dialog.locator('#product-quantity-combos')).toBeInViewport()
  await dialog.getByRole('button', { name: /^1 Básico/ }).click()
  await dialog.getByText('¿Querés que el cliente elija ingredientes o agregados?', { exact: true }).click()
  await expect(dialog.getByText(/No se mezclan con los tamaños/)).toBeVisible()
  await expect(dialog.getByPlaceholder(/Ej: Milanesa napolitana/)).toHaveValue(oldName)
  await page.screenshot({ path: testInfo.outputPath('editor.png') })
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), commerceKey)).toEqual(before)
})

test('la ayuda de configuración no altera precios, horarios ni datos existentes', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), commerceKey)
  await page.getByRole('navigation', { name: 'Navegación principal del comercio' }).getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('dialog', { name: 'Más opciones' }).getByRole('button', { name: /Configuración/ }).click()
  for (const label of ['Datos de mi local', 'Horarios', 'Entregas', 'Cobros', 'Mi equipo']) {
    if (label !== 'Datos de mi local') await page.getByRole('button',{name:'← Configuración'}).click()
    await page.getByRole('navigation', { name: 'Secciones de configuración' }).getByRole('button', { name: new RegExp('^'+label) }).click()
    if (label === 'Horarios') {
      await expect(page.locator('#merchant-opening-hours')).toBeInViewport()
    }
    await page.getByText('Ayuda de esta sección', { exact: true }).click()
    if (label === 'Horarios') await expect(page.getByText(/mismo editor de horarios/)).toBeVisible()
    if (label === 'Mi equipo') {
      await expect(page.locator('.merchant-save-feedback')).toHaveCount(0)
      await expect(page.getByRole('button',{name:'Generar PIN'})).toBeVisible()
      continue
    }
    await expect(page.locator('.merchant-save-feedback')).toHaveAttribute('data-state', 'local')
    await expect(page.locator('.merchant-save-feedback')).toContainText('No se confirmó una copia en el servidor')
  }
  await page.screenshot({ path: testInfo.outputPath('configuracion-mobile.png') })
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), commerceKey)).toEqual(before)
})

test('un producto sin nombre muestra el error dentro del editor', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: /Añadir producto/ }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo producto' })
  await dialog.getByRole('button', { name: 'Agregar producto', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('Escribí un nombre')
})
