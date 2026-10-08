import { expect, test } from '@playwright/test'

const COMERCIOS_KEY = 'delivery_admin_comercios_cache_v2'

async function configureHighRiskCustomTheme(page, themeOverrides = {}) {
  await page.goto('/menu/parrilla-del-sur')
  await expect(page.getByText('La Parrilla del Sur')).toBeVisible()
  const itemName = await page.evaluate(({ storageKey, themeOverrides: overrides }) => {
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
    comercio.menu = [{
      id: 99001,
      cat: 'Entradas',
      nombre: 'Empanada QA',
      descripcion: 'Producto de prueba para validar colores y personalizacion.',
      precio: 1800,
      on: true,
      ingredientes: [{ id: 99001, nombre: 'Carne', on: true, removable: false, extra: 0, grupo: 'base' }],
    }]
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))
    return comercio.menu[0].nombre
  }, { storageKey: COMERCIOS_KEY, themeOverrides })
  await page.reload()
  await expect(page.getByRole('button', { name: `Agregar ${itemName}` })).toBeEnabled()
  return itemName
}

test('el carrito conserva el pie legible y el precio visible en escritorio y celular', async ({ page }) => {
  const itemName = await configureHighRiskCustomTheme(page)
  await page.getByRole('button', { name: `Agregar ${itemName}` }).click()
  const productDialog = page.getByRole('dialog', { name: `Personalizar ${itemName}` })
  await productDialog.getByRole('button', { name: /^Agregar / }).click()
  await page.getByRole('button', { name: /Ver pedido/ }).click()

  const shell = page.locator('.public-checkout-shell--cart')
  const footer = page.locator('.public-checkout-footer')
  await expect(shell).toBeVisible()
  await expect(page.locator('.public-checkout-cart-item__price')).toBeVisible()
  await expect(footer.getByRole('button', { name: /Continuar con mis datos/ })).toBeVisible()
  await expect(footer.getByRole('button', { name: /Seguir eligiendo/ })).toBeVisible()
  await expect(shell).toHaveJSProperty('scrollWidth', 780)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(shell).toHaveJSProperty('scrollWidth', 390)
  await expect(footer.locator('.public-checkout-footer__total-amount')).toHaveCSS('color', 'rgb(248, 250, 252)')
})

test('el encabezado del menú muestra accesos sociales solo cuando hay datos válidos', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await configureHighRiskCustomTheme(page)
  await page.evaluate((storageKey) => {
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    const comercio = comercios.find((item) => item.slug === 'parrilla-del-sur')
    comercio.contacto.instagram = '@parrilla_sur'
    comercio.contacto.telefono = '5491123456789'
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))
  }, COMERCIOS_KEY)
  await page.reload()

  const instagram = page.getByRole('link', { name: /Ver Instagram de/ })
  const whatsapp = page.getByRole('link', { name: /Contactar a .* por WhatsApp/ })
  await expect(instagram).toHaveAttribute('href', 'https://www.instagram.com/parrilla_sur/')
  await expect(whatsapp).toHaveAttribute('href', /https:\/\/wa\.me\/5491123456789/)
  await expect(instagram.locator('svg')).toHaveAttribute('width', '22')
  await expect(whatsapp.locator('svg')).toHaveAttribute('width', '22')
  const shareButton = page.getByRole('button', { name: 'Compartir menú' })
  await expect(shareButton).toBeVisible()
  await expect(shareButton.locator('svg')).toHaveAttribute('width', '21')
  await expect(shareButton.getByText('Compartir', { exact: true })).toHaveCount(0)
  await expect(instagram).toHaveCSS('width', '44px')
  await expect(whatsapp).toHaveCSS('height', '44px')

  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(instagram).toHaveCSS('width', '44px')
  await expect(whatsapp).toHaveCSS('height', '44px')
  await expect(shareButton.locator('svg')).toBeVisible()
})

test('menu, personalizacion y checkout conservan contraste con una paleta personalizada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const itemName = await configureHighRiskCustomTheme(page)

  await expect(page.getByText(itemName, { exact: true }).first()).toHaveCSS('color', 'rgb(248, 250, 252)')
  await expect(page.getByRole('button', { name: 'Todo', exact: true })).toHaveCSS('color', 'rgb(23, 35, 61)')

  await page.getByRole('button', { name: `Agregar ${itemName}` }).click()
  const productDialog = page.getByRole('dialog', { name: `Personalizar ${itemName}` })
  await expect(productDialog).toBeVisible()
  await expect(productDialog).toHaveCSS('background-color', 'rgb(23, 28, 34)')
  await expect(productDialog.getByText(itemName, { exact: true })).toHaveCSS('color', 'rgb(248, 250, 252)')
  await productDialog.getByRole('button', { name: /^Agregar / }).click()

  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await expect(page.getByText('Revisa tu pedido')).toHaveCSS('color', 'rgb(248, 250, 252)')
  const couponInput = page.getByRole('textbox', { name: 'Código de descuento' })
  await expect(couponInput).toBeVisible()
  await couponInput.fill('PROMO10')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText(/PROMO10.*aplicado/i)).toBeVisible()
  await expect(page.locator('.public-checkout-coupon__success')).toHaveAttribute('role', 'status')
  await expect(page.getByText('Cupón aplicado.', { exact: true })).toHaveCount(0)
  await expect(page.locator('.public-checkout-footer')).toHaveCSS('background-color', 'rgb(16, 20, 24)')
  await expect(page.locator('.public-checkout-footer__total-amount')).toHaveCSS('color', 'rgb(248, 250, 252)')
  await page.getByRole('button', { name: 'Continuar con mis datos' }).click()
  await expect(page.getByText('Tus datos')).toHaveCSS('color', 'rgb(248, 250, 252)')

  const datos = page.getByRole('textbox')
  await datos.nth(0).fill('Cliente prueba')
  await datos.nth(1).fill('1123456789')
  await datos.nth(2).fill('Calle 123')
  await page.getByRole('button', { name: /Elegir entrega/ }).click()
  await expect(page.getByText('Tipo de entrega')).toHaveCSS('color', 'rgb(248, 250, 252)')
  await page.getByText('Retiro en local', { exact: true }).click()
  await page.getByRole('button', { name: /Elegir forma de pago/ }).click()
  await expect(page.getByText('Método de pago')).toHaveCSS('color', 'rgb(248, 250, 252)')
  await page.getByText('Efectivo', { exact: true }).click()
  await expect(page.getByRole('button', { name: /Confirmar pedido/ })).toHaveCSS('color', 'rgb(203, 213, 225)')
})

test('fondo oscuro y tarjetas claras usan colores legibles por superficie', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const itemName = await configureHighRiskCustomTheme(page, {
    colorCard: '#FFFFFF',
    colorTextoGeneral: '#FFFFFF',
  })

  await expect(page.getByText('Entradas', { exact: true }).last()).toHaveCSS('color', 'rgb(203, 213, 225)')
  await expect(page.getByText(itemName, { exact: true }).first()).toHaveCSS('color', 'rgb(23, 35, 61)')

  await page.getByRole('button', { name: `Agregar ${itemName}` }).click()
  const productDialog = page.getByRole('dialog', { name: `Personalizar ${itemName}` })
  await expect(productDialog).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(productDialog.getByText(itemName, { exact: true })).toHaveCSS('color', 'rgb(23, 35, 61)')
})

test('los combos se destacan en menu, personalizacion y carrito', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const itemName = await configureHighRiskCustomTheme(page)
  await page.evaluate((storageKey) => {
    const comercios = JSON.parse(window.localStorage.getItem(storageKey) || '[]')
    const comercio = comercios.find((item) => item.slug === 'parrilla-del-sur')
    const empanadas = comercio?.menu?.find((item) => item.nombre === 'Empanada QA')
    if (!empanadas) throw new Error('No se encontro el producto de prueba')
    empanadas.grupoVolumen = 'empanadas'
    empanadas.escalaVolumen = [{ desde: 1, precioTotal: 1500 }]
    window.localStorage.setItem(storageKey, JSON.stringify(comercios))
  }, COMERCIOS_KEY)
  await page.reload()

  await expect(page.getByText('Combo', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: `Agregar ${itemName}` }).click()
  const productDialog = page.getByRole('dialog', { name: `Personalizar ${itemName}` })
  await expect(productDialog.getByText('Combiná variedades y ahorrá')).toBeVisible()
  await productDialog.getByRole('button', { name: /^Agregar / }).click()
  await page.getByRole('button', { name: /Ver pedido/ }).click()
  await expect(page.getByText('Combo aplicado')).toBeVisible()
  await expect(page.getByText(/Ahorrás \$ 300/)).toBeVisible()
})
