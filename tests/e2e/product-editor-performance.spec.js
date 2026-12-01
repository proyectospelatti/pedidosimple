import { test, expect } from '@playwright/test'
import { loginAsSuperAdmin } from './helpers'

const commerceKey = 'delivery_admin_comercios_cache_v2'

test('escritura y guardado del producto conservan el borrador con un historial grande', async ({ page }, testInfo) => {
  await loginAsSuperAdmin(page)
  await page.evaluate(() => {
    const commerce = JSON.parse(localStorage.getItem('delivery_admin_comercios_cache_v2'))[0]
    const createdAt = new Date().toISOString()
    const orders = Array.from({ length: 1200 }, (_, index) => ({
      id: 900000 + index, comercioId: commerce.id, comercioNombre: commerce.nombre,
      createdAt, hora: createdAt, estado: 'entregado',
      cliente: { nombre: `Cliente ${index}`, telefono: '', direccion: '' },
      items: [{ id: `line-${index}`, itemId: commerce.menu[0].id, nombre: commerce.menu[0].nombre, qty: 1, precio: 5000 }],
      envio: { id: 1, tipo: 'Delivery propio', costo: 500 },
      pago: { id: 1, metodo: 'Efectivo' }, subtotal: 5000, total: 5500,
    }))
    localStorage.setItem('delivery_admin_pedidos_cache_v2', JSON.stringify(orders))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  await page.getByRole('button', { name: 'Menú', exact: true }).click()
  await page.getByRole('button', { name: /Añadir producto/ }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo producto' })
  const name = dialog.getByPlaceholder(/Ej: Milanesa napolitana/)
  const description = dialog.getByPlaceholder(/Ej: Con salsa de tomate/)
  const productName = 'Producto de prueba con escritura rápida y guardado inmediato'
  await page.evaluate(() => {
    window.typingLongTasks = []
    window.typingObserver = new PerformanceObserver(list => {
      window.typingLongTasks.push(...list.getEntries().map(entry => ({ duration: entry.duration })))
    })
    window.typingObserver.observe({ type: 'longtask' })
  })
  await name.pressSequentially(productName)
  await description.pressSequentially('Descripción completa con el último carácter conservado.')
  const typing = await page.evaluate(() => {
    window.typingObserver.disconnect()
    return window.typingLongTasks
  })
  await testInfo.attach('typing-long-tasks.json', { body: JSON.stringify({ historySize: 1200, tasks: typing }), contentType: 'application/json' })
  await expect(name).toHaveValue(productName)
  await dialog.getByRole('spinbutton').first().fill('12345')
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'foto.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=', 'base64'),
  })
  await expect(dialog.getByText('Imagen cargada correctamente.')).toBeVisible()
  // Resizing updates the surrounding panel while the editor keeps its own draft.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(name).toHaveValue(productName)
  await description.focus()
  await description.press('Control+End')
  await description.pressSequentially(' Final.')
  await dialog.getByRole('button', { name: 'Agregar producto', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  const savedProduct = () => page.evaluate(({ key, name }) => JSON.parse(localStorage.getItem(key)).flatMap(c => c.menu).find(item => item.nombre === name), { key: commerceKey, name: productName })
  await expect.poll(async () => (await savedProduct())?.descripcion).toBe('Descripción completa con el último carácter conservado. Final.')
  const saved = await savedProduct()
  expect(saved.precio).toBe(12345)
  expect(saved.imagen).toMatch(/^data:image\/jpeg;base64,/)

  const card = page.locator('[draggable="true"]').filter({ has: page.getByText(productName, { exact: true }) })
  await card.getByTitle('Editar producto', { exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Editar producto' })
  await edit.getByPlaceholder(/Ej: Milanesa napolitana/).focus()
  await edit.getByPlaceholder(/Ej: Milanesa napolitana/).press('End')
  await edit.getByPlaceholder(/Ej: Milanesa napolitana/).pressSequentially(' editado')
  await edit.getByRole('spinbutton').first().fill('14000')
  await edit.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await page.getByRole('button', { name: 'Seguir editando', exact: true }).click()
  await expect(edit.getByPlaceholder(/Ej: Milanesa napolitana/)).toHaveValue(`${productName} editado`)
  await edit.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  await expect(edit).toHaveCount(0)
  await expect.poll(() => page.evaluate(({ key, id }) => JSON.parse(localStorage.getItem(key)).flatMap(c => c.menu).find(item => item.id === id)?.precio, { key: commerceKey, id: saved.id })).toBe(14000)

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Reportes', exact: true }).click()
  await expect(page.getByLabel('Resumen del reporte')).toContainText('1.200')
  await page.getByLabel('Estado del pedido').selectOption('pendiente')
  await expect(page.getByText('0 pedidos encontrados', { exact: true })).toBeVisible()
})
