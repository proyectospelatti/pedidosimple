import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('el registro exige WhatsApp y permite elegir uno de los dos planes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/crear-comercio')

  const phone = page.getByRole('textbox', { name: 'WhatsApp de contacto' })
  await expect(phone).toBeVisible()
  await expect(phone).toHaveAttribute('required', '')
  const signupPlans = page.getByRole('radiogroup', { name: 'Plan elegido' }).getByRole('radio')
  await expect(signupPlans.first()).toBeChecked()
  await signupPlans.nth(1).click()
  await expect(signupPlans.nth(1)).toBeChecked()

  await page.getByRole('textbox', { name: 'Nombre del comercio' }).fill('Comercio teléfono QA')
  await page.getByRole('textbox', { name: 'Correo electronico' }).fill('telefono@example.com')
  await phone.fill('123')
  await page.getByRole('textbox', { name: 'Usuario administrador' }).fill('telefono_qa')
  await page.getByPlaceholder('Tu contrasena', { exact: true }).fill('prueba123')
  await page.getByPlaceholder('Repeti tu contrasena', { exact: true }).fill('prueba123')
  await page.getByRole('button', { name: 'Crear mi comercio' }).click()

  await expect(page.getByRole('alert')).toContainText('WhatsApp válido')
})

test('administración muestra los planes como opciones claras', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Suscripcion' }).first().click()

  const plans = page.getByRole('radiogroup', { name: 'Plan de suscripción' })
  await expect(plans).toBeVisible()
  await expect(plans.getByRole('radio').first()).toContainText('Menú online')
  const mesasPlan = plans.getByRole('radio').nth(1)
  await mesasPlan.click()
  await expect(mesasPlan).toBeChecked()
  await expect(page.getByText('tendrá habilitados el menú online y la gestión de mesas')).toBeVisible()
})
