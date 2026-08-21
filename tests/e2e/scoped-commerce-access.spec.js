import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

test('cada comercio tiene accesos propios para comerciante, mozos y delivery', async ({ page }) => {
  await page.goto('/parrilla-del-sur')
  await expect(page.getByRole('heading', { name: 'Bienvenido' })).toBeVisible()
  await expect(page.getByText('La Parrilla del Sur', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Repartidor' })).toHaveAttribute('href', '/parrilla-del-sur/delivery')
  await expect(page.getByRole('link', { name: 'Mozo' })).toHaveAttribute('href', '/parrilla-del-sur/mozos')

  await page.goto('/parrilla-del-sur/delivery')
  await expect(page.getByRole('heading', { name: 'Panel Repartidor' })).toBeVisible()
  await expect(page.getByText('La Parrilla del Sur', { exact: true })).toBeVisible()

  await page.goto('/parrilla-del-sur/mozos')
  await expect(page.getByRole('heading', { name: 'Panel Mozo' })).toBeVisible()
  await expect(page.getByText('La Parrilla del Sur', { exact: true })).toBeVisible()
})

test('la ruta antigua de mozo se normaliza sin romper enlaces guardados', async ({ page }) => {
  await page.goto('/parrilla-del-sur/mozo')
  await expect(page).toHaveURL(/\/parrilla-del-sur\/mozos$/)
  await expect(page.getByRole('heading', { name: 'Panel Mozo' })).toBeVisible()
})

test('al restaurar una sesion no aparece el selector antiguo de comercios', async ({ page }) => {
  await loginAsSuperAdmin(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Comercios' })).toBeVisible()
  await expect(page.getByText('Plataforma de delivery')).toHaveCount(0)
  await expect(page.getByText('Elegí un comercio')).toHaveCount(0)
})
