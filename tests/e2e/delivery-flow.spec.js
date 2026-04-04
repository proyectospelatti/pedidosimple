import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('flujo delivery: crear delivery en cualquier comercio', async ({ page }) => {
  await loginAsSuperAdmin(page)
  
  // Ir a la lista de comercios
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible({ timeout: 10000 })
  
  // Click en el primer botón "Gestionar" que encuentre
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  
  // Ir a Edicion > Opciones
  await page.getByRole('tab', { name: 'Edicion' }).click()
  await page.getByRole('tab', { name: 'Opciones' }).click()
  
  // Esperar que cargue la sección
  await expect(page.getByText(/Usuarios repartidores/)).toBeVisible({ timeout: 5000 })
  
  // Click en agregar
  await page.getByRole('button', { name: '+ Agregar' }).click()
  
  // Llenar formulario
  const timestamp = Date.now()
  await page.getByPlaceholder('juan.delivery').fill('test-del-' + timestamp)
  await page.getByPlaceholder('Ej: Juan Pérez').fill('Delivery QA ' + timestamp)
  await page.getByPlaceholder('mínimo 6 caracteres').fill('test123456')
  await page.getByPlaceholder('repetir').fill('test123456')
  
  // Click en guardar
  await page.getByRole('button', { name: 'Guardar repartidor' }).click()
  
  // Esperar respuesta
  await page.waitForTimeout(3000)
  
  // Debug: tomar screenshot
  await page.screenshot({ path: 'test-results/debug-delivery-save.png' })
  
  // Debug: verificar en qué página estamos
  const url = page.url()
  console.log('URL actual:', url)
  
  // Buscar si se mostró algún toast/notify
  const toastLocator = page.locator('[class*="toast"], [role="alert"]')
  if (await toastLocator.first().isVisible().catch(() => false)) {
    console.log('Toast encontrado:', await toastLocator.first().textContent())
  }
  
  // Verificar que se muestra el nombre del delivery
  const deliveryName = 'Delivery QA ' + timestamp
  await expect(page.getByText(deliveryName)).toBeVisible({ timeout: 5000 })
  
  console.log('✓ Delivery creado correctamente')
})
