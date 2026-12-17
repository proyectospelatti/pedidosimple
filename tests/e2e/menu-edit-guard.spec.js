import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('el menu siempre es editable y conserva deshacer al borrar', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()

  await expect(page.getByRole('button', { name: /Añadir producto/i }).first()).toBeEnabled()
  await expect(page.getByRole('button', { name: /Guardado automáticamente|Guardando|Guardado en este dispositivo/ })).toBeVisible()

  const deleteButtons = page.getByTitle('Eliminar producto')
  await expect(deleteButtons.first()).toBeVisible()
  const countBefore = await deleteButtons.count()

  await deleteButtons.first().click()
  await expect(page.getByRole('button', { name: 'Deshacer' })).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()

  await expect(deleteButtons).toHaveCount(countBefore)
})

test('editor de producto conserva acciones accesibles en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: /Añadir producto/i }).first().click()

  await expect(page.getByRole('button', { name: '1 Básico', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '2 Variantes', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '3 Promos y opciones', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible()
  await expect(page.getByText('Vista previa para tus clientes', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agregar producto' })).toBeVisible()
})

test('composición en móvil permite elegir una guarnición sin extras preseleccionados', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: 'Composición', exact: true }).first().click()
  await page.getByRole('button', { name: /Agregar grupo de opciones/ }).click()
  await page.getByRole('button', { name: 'Elegir una', exact: true }).last().click()
  await expect(page.getByText(/Agregá más opciones/).last()).toBeVisible()
  const input = page.getByPlaceholder(/Nueva opción para/).last()
  await input.fill('Guarnición QA')
  await expect(page.getByLabel(/Cómo aparece esta opción/).last()).toHaveValue('optional')
  await input.press('Enter')
  await expect(page.getByText('Guarnición QA', { exact: true })).toBeVisible()
  await expect(page.getByText('Elegí una opción', { exact: true }).last()).toBeVisible()
  await page.getByTitle('Editar ingrediente', { exact: true }).last().click()
  await page.getByPlaceholder('Precio extra ($)').locator('xpath=../..').getByRole('combobox').selectOption('included')
  await page.getByRole('button', { name: 'Guardar', exact: true }).last().click()
  await expect(page.getByText('Guarnición QA', { exact: true }).locator('..')).toContainText('Incluida')
})

test('armado guiado de un combo con dos elecciones', async ({page}) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', {name:'Gestionar'}).first().click()
  await page.getByRole('button', {name:'Menú', exact:true}).click()
  await page.getByRole('button', {name:/Añadir producto/}).first().click()
  await page.getByText('Armar paso a paso').click()
  const guide = page.locator('.pg')
  await guide.getByText('Combo', {exact:true}).click()
  await guide.getByLabel('Nombre del producto').fill('Combo de prueba')
  await guide.getByLabel('Precio').fill('3500')
  await guide.getByText('Continuar').click()
  await guide.getByText('Continuar').click()
  await expect(guide).toContainText('Papas fritas')
  await expect(guide).toContainText('Gaseosa')
  await guide.getByText('Guardar producto').click()
  await expect(guide).toHaveCount(0)
  await expect(page.getByText('Combo de prueba',{exact:true}).first()).toBeVisible()
})
