import { expect } from '@playwright/test'

export async function loginAsSuperAdmin(page) {
  await page.goto('/')
  await page.getByPlaceholder('Ej: parrilla').fill('admin')
  await page.locator('input[type="password"]').fill('admin123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible()
  // Wait for Supabase initial sync to settle before interacting with elements
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
}
