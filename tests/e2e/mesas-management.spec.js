import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

async function seedMesas(page) {
  await page.addInitScript(() => {
    const now = new Date()
    const fecha = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    localStorage.setItem('mesas_layout_1', JSON.stringify([
      {
        id: 1,
        numero: '1',
        x: 130,
        y: 130,
        forma: 'cuadrada',
        sillas: 4,
        estado: 'reservada',
        sectorSalon: 'salon',
        reserva: { nombre: 'Ana Reserva', telefono: '1155551234', fecha, hora: '21:00', personas: 4, notas: 'Cumpleaños', estado: 'pendiente' },
      },
      {
        id: 2,
        numero: '2',
        x: 360,
        y: 130,
        forma: 'redonda',
        sillas: 2,
        estado: 'ocupada',
        sectorSalon: 'patio',
      },
    ]))
    localStorage.setItem('mesas_cuentas_1', JSON.stringify({
      2: {
        abiertaEn: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
        cliente: 'Cliente E2E',
        mozo: 'Prueba',
        items: [{ id: 1, sourceItemId: 1, nombre: 'Empanadas x6', precio: 2800, qty: 1, estadoCocina: 'pendiente', sector: 'cocina' }],
        pagos: { efectivo: 0, transferencia: 0, tarjeta: 0, otro: 0 },
        actividad: [],
      },
    }))
    localStorage.setItem('mesas_historial_1', JSON.stringify([]))
    localStorage.setItem('mesas_objetos_1', JSON.stringify([]))
  })
}

async function openMesasFromFirstCommerce(page) {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await expect(page.getByRole('button', { name: 'Mesas', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mesas', exact: true }).click()
  await expect(page).toHaveURL(/\/mesas$/)
  await expect(page.getByText('Mesas', { exact: true }).first()).toBeVisible()
}

test('gestión de mesas cubre ayuda, reservas y cocina de punta a punta', async ({ page }) => {
  await seedMesas(page)
  await openMesasFromFirstCommerce(page)

  await page.getByRole('button', { name: 'Ayuda', exact: true }).click()
  const ayuda = page.getByRole('dialog', { name: 'Ayuda del sistema de mesas' })
  await expect(ayuda).toBeVisible()
  await expect(ayuda.getByText('Modo offline', { exact: true })).toBeVisible()
  await expect(ayuda.getByText('Productos y cocina', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar ayuda' }).click()

  await page.getByRole('button', { name: /Reservadas \(1\)/ }).click()
  const reservas = page.getByRole('dialog', { name: 'Mesas reservadas' })
  await expect(reservas.getByText(/Mesa 1 · Ana Reserva/)).toBeVisible()
  await reservas.getByRole('button', { name: 'Confirmar' }).click()
  await expect(reservas.getByRole('article').getByText('Confirmada', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar reservas' }).click()

  await page.getByRole('button', { name: /Mesa 2, Ocupada/ }).click()
  await expect(page.getByText('Empanadas x6', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: /Sin enviar/ }).click()
  await expect(page.getByRole('button', { name: /En preparación/ })).toBeVisible()
})

test('mesas y ayuda son accesibles desde celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seedMesas(page)
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Acciones' }).click()
  await page.getByRole('button', { name: 'Mesas', exact: true }).click()

  await expect(page).toHaveURL(/\/mesas$/)
  await expect(page.getByRole('button', { name: /Mesa 1, Reservada/ })).toBeVisible()
  await page.getByRole('button', { name: 'Ayuda', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Ayuda del sistema de mesas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cerrar ayuda' })).toBeVisible()
})
