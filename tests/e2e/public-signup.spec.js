import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('el registro exige WhatsApp y permite elegir uno de los dos planes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/crear-comercio')

  const phone = page.getByRole('textbox', { name: 'WhatsApp de contacto' })
  await expect(phone).toBeVisible()
  await expect(phone).toHaveAttribute('required', '')
  for (const fieldName of ['WhatsApp de contacto', 'Usuario administrador']) {
    const field = page.locator('label').filter({ hasText: fieldName }).first()
    const geometry = await field.evaluate(label => {
      const input = label.querySelector('input')
      const icon = label.querySelector('.auth-field-icon')
      const help = label.querySelector('.merchant-signup-field-help')
      const inputRect = input.getBoundingClientRect()
      const iconRect = icon.getBoundingClientRect()
      return {
        centerDelta: Math.abs((inputRect.top + inputRect.bottom) / 2 - (iconRect.top + iconRect.bottom) / 2),
        helpInsideInputWrap: Boolean(help && input.parentElement.contains(help)),
      }
    })
    expect(geometry.centerDelta).toBeLessThan(2)
    expect(geometry.helpInsideInputWrap).toBe(false)
  }
  await expect(page.getByRole('heading', { name: 'Datos del comercio' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Acceso al panel' })).toBeVisible()
  await expect(page.getByText(/Se mostrará como contacto en tu menú público/)).toBeVisible()
  await expect(page.getByText('1 mes gratis · luego $25.000/mes')).toBeVisible()
  await expect(page.getByText(/verificá el correo que te enviaremos/)).toBeVisible()
  await expect(page.locator('.merchant-login-intro')).toBeHidden()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  const signupPlans = page.getByRole('radiogroup', { name: 'Plan elegido' }).getByRole('radio')
  const firstPlanBox = await signupPlans.first().boundingBox()
  const secondPlanBox = await signupPlans.nth(1).boundingBox()
  expect(firstPlanBox).not.toBeNull()
  expect(secondPlanBox).not.toBeNull()
  expect(secondPlanBox.y).toBeGreaterThanOrEqual(firstPlanBox.y + firstPlanBox.height)
  await expect(signupPlans.first()).toBeChecked()
  await signupPlans.nth(1).click()
  await expect(signupPlans.nth(1)).toBeChecked()

  await page.getByRole('textbox', { name: 'Nombre del comercio' }).fill('Comercio teléfono QA')
  await page.getByRole('textbox', { name: /Correo/ }).fill('telefono@example.com')
  await phone.fill('123')
  await page.getByRole('textbox', { name: 'Usuario administrador' }).fill('telefono_qa')
  const password = page.locator('#signup-password')
  const confirmPassword = page.locator('#signup-confirm-password')
  await expect(password).toHaveAttribute('minlength', '6')
  await password.fill('prueba123')
  await confirmPassword.fill('otro123')
  await expect(page.getByText('Todavía no coinciden.')).toBeVisible()
  await confirmPassword.fill('prueba123')
  await expect(page.getByText('Las contraseñas coinciden.')).toBeVisible()
  await page.getByRole('button', { name: 'Crear mi comercio' }).click()

  await expect(page.getByRole('alert')).toContainText('WhatsApp válido')
})

test('recuperación y verificación de cuenta tienen pantallas móviles accesibles', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/recuperar-cuenta')
  await expect(page.getByRole('heading', { name: 'Recuperá tu cuenta' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Correo electrónico' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enviar enlace' })).toBeVisible()

  await page.goto('/restablecer-contrasena?token=invalido')
  await expect(page.getByRole('heading', { name: 'Creá una nueva contraseña' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cambiar contraseña' })).toBeVisible()

  await page.goto('/verificar-email')
  await expect(page.getByRole('heading', { name: 'No pudimos verificarlo' })).toBeVisible()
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
