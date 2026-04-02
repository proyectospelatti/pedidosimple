import { test, expect } from '@playwright/test'

test('cliente puede abrir seguimiento en vivo desde pedido confirmado', async ({ page }) => {
  await page.goto('/menu/el-carrito-food-truck')

  await page.getByRole('button', { name: '+' }).first().click()
  await page.getByRole('button', { name: /Agregar \$/ }).click()
  await page.getByRole('button', { name: /Ver pedido/ }).click()

  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByPlaceholder('Maria Garcia').fill('QA Seguimiento')
  await page.getByPlaceholder('11 4567-8901').fill('1122334455')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle QA 123')
  await page.getByRole('button', { name: 'Continuar' }).click()

  await page.getByText('Delivery propio').first().click()
  await page.getByRole('button', { name: 'Elegir pago' }).click()
  await page.getByText('Efectivo').first().click()
  await page.locator('input[type="number"]').fill('1000')
  await page.getByRole('button', { name: 'Confirmar pedido' }).click()

  await expect(page.getByRole('button', { name: 'Ver seguimiento en vivo' })).toBeVisible()
  await page.getByRole('button', { name: 'Ver seguimiento en vivo' }).click()

  await expect(page.getByText('Tiempo real')).toBeVisible()
  await expect(page.getByText('Pendiente', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copiar enlace de seguimiento' })).toBeVisible()

  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByRole('button', { name: 'Seguir ultimo pedido' })).toBeVisible()
  await page.getByRole('button', { name: 'Seguir ultimo pedido' }).click()
  await expect(page.getByText('Tiempo real')).toBeVisible()
})
