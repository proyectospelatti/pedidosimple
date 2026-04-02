import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('flujo de pedidos: detalle e intercambio de estado', async ({ page }) => {
  // Crear un pedido nuevo para que exista al menos una accion pendiente.
  await page.goto('/menu/el-carrito-food-truck')
  await page.getByRole('button', { name: '+' }).first().click()
  await page.getByRole('button', { name: /Agregar \$/ }).click()
  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByPlaceholder('Maria Garcia').fill('QA Flujo Pedidos')
  await page.getByPlaceholder('11 4567-8901').fill('1122334455')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle QA 456')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByText('Delivery propio').first().click()
  await page.getByRole('button', { name: 'Elegir pago' }).click()
  await page.getByText('Transferencia').first().click()
  await page.getByRole('button', { name: 'Confirmar pedido' }).click()

  await page.goto('/')
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()

  await expect(page.getByRole('button', { name: 'Tomar pedido' }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Ver detalle' }).first().click()
  await expect(page.getByRole('button', { name: 'Imprimir ticket' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

  await page.getByRole('button', { name: 'Tomar pedido' }).first().click()
  await expect(page.getByRole('button', { name: 'Marcar listo' }).first()).toBeVisible()
})
