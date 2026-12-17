import { test, expect } from '@playwright/test'
import { completeMerchantSetupIfVisible, loginAsSuperAdmin } from './helpers'

const COMERCIO = {
  nombre: 'Pizzeria Ticket QA',
  siglas: 'TQ',
  usuario: 'pizzeria_ticket_qa',
  password: 'ticket1234',
}

async function loginAsCommerceQa(page) {
  await loginAsSuperAdmin(page)
  const exists = await page.getByText(COMERCIO.nombre).isVisible().catch(() => false)
  if (!exists) {
    await page.getByRole('button', { name: /nuevo comercio/i }).click()
    await page.getByPlaceholder('La Parrilla del Sur').fill(COMERCIO.nombre)
    await page.getByPlaceholder('PS').fill(COMERCIO.siglas)
    await page.getByPlaceholder('parrilla_centro').fill(COMERCIO.usuario)
    await page.locator('input[placeholder="Contrasena inicial"]').fill(COMERCIO.password)
    await page.locator('input[placeholder="Repetir contrasena"]').fill(COMERCIO.password)
    await page.getByRole('button', { name: /crear comercio/i }).click()
    await expect(page.getByText(COMERCIO.nombre).first()).toBeVisible()
  }
  await page.getByRole('button', { name: /cerrar sesion/i }).click()
  await page.goto('/login')
  await page.getByPlaceholder('Ej: parrilla').fill(COMERCIO.usuario)
  await page.locator('input[type="password"]').fill(COMERCIO.password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText(COMERCIO.nombre).first()).toBeVisible()
  await completeMerchantSetupIfVisible(page)
}

test('el comercio puede consultar su cuenta y personalizar el ticket', async ({ page }) => {
  await loginAsCommerceQa(page)
  await expect(page.getByRole('button', { name: 'Mesas', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByRole('menuitem', { name: /Mi plan/ }).click()
  await expect(page.getByText('Mi cuenta')).toBeVisible()
  await expect(page.getByText('Historial de pagos')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Abrir soporte directo' })).toBeVisible()

  await page.getByRole('button',{name:'← Configuración'}).click()
  await page.getByRole('button', { name: /^Mesas / }).click()
  await expect(page.getByRole('button', { name: /Guardado automáticamente|Guardado en este dispositivo/ })).toBeVisible()
  const mesasToggle = page.getByRole('button', { name: 'Activar o desactivar sistema de mesas' })
  await expect(page.getByText('Sistema de mesas', { exact: true })).toBeVisible()
  await expect(mesasToggle).toBeVisible()
  await expect(mesasToggle).toBeDisabled()
  await expect(page.getByText(/El acceso a Mesas está incluido en el plan Menú online \+ mesas/)).toBeVisible()
  await page.getByRole('button',{name:'← Configuración'}).click()
  await page.getByRole('button',{name:/^Tickets /}).click()
  await expect(page.getByText('Personalizá tu ticket')).toBeVisible()
  await expect(page.getByLabel('Vista previa del ticket')).toBeVisible()
  await expect(page.getByText('Cargar imagen')).toBeVisible()
})

test('el onboarding conserva accesos tactiles en celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loginAsCommerceQa(page)

  const mobileNav = page.locator('.merchant-mobile-nav')
  await expect(mobileNav).toBeVisible()
  await expect(mobileNav.getByRole('button', { name: 'Mesas', exact: true })).toHaveCount(0)

  await mobileNav.getByRole('button', { name: 'Más', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Mesas', exact: true })).toHaveCount(0)
  await expect(page.getByText('Soporte por WhatsApp', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Configuración' }).click()
  await expect(page.getByRole('button', { name: /^Mi equipo/ })).toBeVisible()
})
