import { expect, test } from '@playwright/test'

const COMERCIOS_KEY = 'delivery_admin_comercios_cache_v2'

async function configureHighRiskCustomTheme(page, themeOverrides = {}) {
  await page.goto('/menu/parrilla-del-sur')
  await expect(page.getByText('La Parrilla del Sur')).toBeVisible()
  await page.evaluate(({ storageKey, themeOverrides: overrides }) => {
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    const comercio = comercios.find((item) => item.slug === 'parrilla-del-sur')
    if (!comercio) throw new Error('No se encontro el comercio de prueba')
    Object.assign(comercio, {
      forzarApertura: true,
      forzarCierre: false,
      menuTema: 'moderno',
      colorFondo: '#101418',
      colorCard: '#171C22',
      colorPrimario: '#F9C74F',
      colorTexto: '#FFFFFF',
      colorTextoGeneral: '#121212',
      colorBordeBtn: '#F9C74F',
      subscriptionStatus: 'active',
      subscriptionActiveUntil: '2099-12-31T23:59:59.000Z',
      ...overrides,
    })
    comercio.envios = (comercio.envios || []).map((envio) => ({ ...envio, on: true, horarios: [] }))
    comercio.pagos = (comercio.pagos || []).map((pago) => ({ ...pago, on: pago.metodo === 'Efectivo' }))
    comercio.contacto = { ...(comercio.contacto || {}), cuponesHabilitados: true, cupones: [{ id: 99001, codigo: 'PROMO10', tipo: 'porcentaje', valor: 10, minimo: 0, activo: true }] }
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))
  }, { storageKey: COMERCIOS_KEY, themeOverrides })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Agregar Empanadas x6' })).toBeEnabled()
}

test('menu, personalizacion y checkout conservan contraste con una paleta personalizada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await configureHighRiskCustomTheme(page)

  const itemName = page.getByText('Empanadas x6', { exact: true }).first()
  await expect(itemName).toHaveCSS('color', 'rgb(248, 250, 252)')
  await expect(page.getByRole('button', { name: 'Todo', exact: true })).toHaveCSS('color', 'rgb(23, 35, 61)')

  await page.getByRole('button', { name: 'Agregar Empanadas x6' }).click()
  const productDialog = page.getByRole('dialog', { name: 'Personalizar Empanadas x6' })
  await expect(productDialog).toBeVisible()
  await expect(productDialog).toHaveCSS('background-color', 'rgb(23, 28, 34)')
  await expect(productDialog.getByText('Empanadas x6', { exact: true })).toHaveCSS('color', 'rgb(248, 250, 252)')
  await productDialog.getByRole('button', { name: /^Agregar / }).click()

  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await expect(page.getByText('Revisa tu pedido')).toHaveCSS('color', 'rgb(248, 250, 252)')
  const couponInput = page.getByRole('textbox', { name: 'Código de descuento' })
  await expect(couponInput).toBeVisible()
  await couponInput.fill('PROMO10')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText(/PROMO10.*aplicado/i)).toBeVisible()
  await page.getByRole('button', { name: 'Continuar con mis datos' }).click()
  await expect(page.getByText('Tus datos')).toHaveCSS('color', 'rgb(248, 250, 252)')

  await page.getByPlaceholder('Maria Garcia').fill('Cliente prueba')
  await page.getByPlaceholder('11 4567-8901').fill('1123456789')
  await page.getByPlaceholder('Av. Corrientes 1234, CABA').fill('Calle 123')
  await page.getByRole('button', { name: 'Elegir entrega' }).click()
  await expect(page.getByText('Tipo de envio')).toHaveCSS('color', 'rgb(248, 250, 252)')
  await page.getByText('Retiro en local', { exact: true }).click()
  await page.getByRole('button', { name: 'Elegir pago' }).click()
  await expect(page.getByText('Metodo de pago')).toHaveCSS('color', 'rgb(248, 250, 252)')
  await page.getByText('Efectivo', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Confirmar pedido' })).toHaveCSS('color', 'rgb(203, 213, 225)')
})

test('fondo oscuro y tarjetas claras usan colores legibles por superficie', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await configureHighRiskCustomTheme(page, {
    colorCard: '#FFFFFF',
    colorTextoGeneral: '#FFFFFF',
  })

  await expect(page.getByText('Entradas', { exact: true }).last()).toHaveCSS('color', 'rgb(203, 213, 225)')
  await expect(page.getByText('Empanadas x6', { exact: true }).first()).toHaveCSS('color', 'rgb(23, 35, 61)')

  await page.getByRole('button', { name: 'Agregar Empanadas x6' }).click()
  const productDialog = page.getByRole('dialog', { name: 'Personalizar Empanadas x6' })
  await expect(productDialog).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(productDialog.getByText('Empanadas x6', { exact: true })).toHaveCSS('color', 'rgb(23, 35, 61)')
})

test('los combos se destacan en menu, personalizacion y carrito', async ({ page }) => {
  await configureHighRiskCustomTheme(page)
  await page.evaluate((storageKey) => {
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    const comercio = comercios.find((item) => item.slug === 'parrilla-del-sur')
    const empanadas = comercio?.menu?.find((item) => item.nombre === 'Empanadas x6')
    if (!empanadas) throw new Error('No se encontro el producto de prueba')
    empanadas.grupoVolumen = 'empanadas'
    empanadas.escalaVolumen = [
      { desde: 6, precioTotal: 2500 },
      { desde: 12, precioTotal: 4600 },
    ]
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))
  }, COMERCIOS_KEY)
  await page.reload()

  await expect(page.getByText('Combo', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Combiná y ahorrá', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Agregar Empanadas x6' }).click()
  const productDialog = page.getByRole('dialog', { name: 'Personalizar Empanadas x6' })
  await expect(productDialog.getByText('Combiná variedades y ahorrá')).toBeVisible()
  await productDialog.getByRole('button', { name: /^Agregar / }).click()
  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await expect(page.getByText('Combo aplicado')).toBeVisible()
  await expect(page.getByText(/Ahorrás \$ 300/)).toBeVisible()
})
