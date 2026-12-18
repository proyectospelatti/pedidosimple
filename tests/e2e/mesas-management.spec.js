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
      {
        id: 3,
        numero: 'S1',
        x: 500,
        y: 130,
        forma: 'silla',
        sillas: 1,
        estado: 'libre',
        sectorSalon: 'salon',
      },
    ]))
    localStorage.setItem('mesas_cuentas_1', JSON.stringify({
      2: {
        abiertaEn: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
        cliente: 'Cliente E2E',
        mozo: 'Prueba',
        items: [{ id: 1, sourceItemId: 1, nombre: 'Empanadas x6', precio: 2800, qty: 1, sector: 'cocina' }],
        pagos: { efectivo: 0, transferencia: 0, tarjeta: 0, otro: 0 },
        actividad: [],
      },
    }))
    localStorage.setItem('mesas_historial_1', JSON.stringify([]))
    localStorage.setItem('mesas_objetos_1', JSON.stringify([
      { id: 'obj-barra', tipo: 'barra', label: 'Barra 1', x: 560, y: 120, width: 64, height: 213, sectorSalon: 'salon', orientacionTexto: 'horizontal' },
    ]))
    localStorage.setItem('mesas_sectores_1', JSON.stringify([
      { id: 'salon', label: 'Salón' },
      { id: 'patio', label: 'Patio' },
    ]))
  })
}

async function openMesasFromFirstCommerce(page) {
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  const mesasButton = page.getByRole('button', { name: 'Mesas', exact: true })
  await expect(mesasButton).toBeVisible()
  const popupPromise = page.waitForEvent('popup')
  await mesasButton.click()
  const mesasPage = await popupPromise
  await expect(mesasPage).toHaveURL(/\/mesas$/)
  await mesasPage.close()
  await page.goto('/mesas')
  await expect(page).toHaveURL(/\/mesas$/)
  await expect(page.getByText('Mesas', { exact: true }).first()).toBeVisible()
}

test('gestión de mesas cubre ayuda, reservas y productos de punta a punta', async ({ page }) => {
  await seedMesas(page)
  await openMesasFromFirstCommerce(page)

  const planoViewport = page.getByTestId('mesas-plano-viewport')
  await expect(planoViewport).toBeVisible()
  await expect.poll(async () => planoViewport.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return Math.ceil(rect.bottom) <= window.innerHeight && window.scrollY === 0
  })).toBe(true)

  await page.getByRole('button', { name: 'Acercar plano' }).click()
  await expect(page.getByText('125%', { exact: true })).toBeVisible()
  const viewportBox = await planoViewport.boundingBox()
  expect(viewportBox).not.toBeNull()
  await page.keyboard.down('Control')
  await page.mouse.move(viewportBox.x + viewportBox.width / 2, viewportBox.y + viewportBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(viewportBox.x + viewportBox.width / 2 + 46, viewportBox.y + viewportBox.height / 2 + 28)
  await page.mouse.up()
  await page.keyboard.up('Control')

  const salonViewport = await page.evaluate(() => JSON.parse(localStorage.getItem('mesas_viewports_1') || '{}')?.mapa?.salon)
  expect(salonViewport?.zoom).toBe(1.25)
  expect(Math.abs(salonViewport?.pan?.x || 0)).toBeGreaterThan(20)

  const sectoresVisibles = page.getByLabel('Sector visible')
  await sectoresVisibles.getByRole('button', { name: 'Patio', exact: true }).click()
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
  await sectoresVisibles.getByRole('button').first().click()
  await expect(page.getByText('125%', { exact: true })).toBeVisible()
  await expect.poll(async () => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('mesas_viewports_1') || '{}')?.mapa?.salon
    return saved?.pan || null
  })).toEqual(salonViewport.pan)

  const planoTransformBeforeModeChange = await planoViewport.locator(':scope > div').evaluate((element) => element.style.transform)
  await page.getByRole('button', { name: 'Compacta', exact: true }).click()
  await expect(page.getByTestId('mesas-vista-compacta')).toBeVisible()
  await page.getByRole('button', { name: 'Plano', exact: true }).click()
  await expect(planoViewport).toBeVisible()
  await expect(page.getByText('125%', { exact: true })).toBeVisible()
  await expect.poll(async () => planoViewport.locator(':scope > div').evaluate((element) => element.style.transform)).toBe(planoTransformBeforeModeChange)
  await planoViewport.dispatchEvent('wheel', { deltaY: -100 })
  await expect(page.getByText('135%', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Ayuda', exact: true }).click()
  const ayuda = page.getByRole('dialog', { name: 'Ayuda del sistema de mesas' })
  await expect(ayuda).toBeVisible()
  await expect(ayuda.getByText('Modo offline', { exact: true })).toBeVisible()
  await expect(ayuda.getByText('Productos', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar ayuda' }).click()

  await page.getByRole('button', { name: /Reservadas \(1\)/ }).click()
  const reservas = page.getByRole('dialog', { name: 'Mesas reservadas' })
  await expect(reservas.getByText(/Mesa 1 · Ana Reserva/)).toBeVisible()
  await reservas.getByRole('button', { name: 'Confirmar' }).click()
  await expect(reservas.getByRole('article').getByText('Confirmada', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar reservas' }).click()

  await page.getByRole('button', { name: 'Patio', exact: true }).click()
  await page.getByRole('button', { name: /Mesa 2, Ocupada/ }).click()
  await expect(page.getByText('Empanadas x6', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Sin enviar/ })).toHaveCount(0)
})

test('un conflicto de sincronización conserva el respaldo al recargar y permite descargarlo', async ({ page }) => {
  await seedMesas(page)
  await page.addInitScript(() => {
    if (localStorage.getItem('audit_conflict_seeded')) return
    localStorage.setItem('audit_conflict_seeded', '1')
    localStorage.setItem('mesas_conflict_unresolved_1', JSON.stringify({
      state: { mesas: JSON.parse(localStorage.getItem('mesas_layout_1')), cuentas: { 2: { cliente: 'Borrador protegido', items: [{ nombre: 'Producto pendiente', qty: 2, precio: 100 }] } }, historial: [], objetos: [], sectores: [{ id: 'salon', label: 'Salón' }, { id: 'patio', label: 'Patio' }] },
      baseState: { mesas: [], cuentas: {}, historial: [] },
    }))
  })
  await openMesasFromFirstCommerce(page)
  const warning = page.getByRole('alert').filter({ hasText: 'No se sobrescribieron' })
  await expect(warning).toBeVisible()
  await page.reload()
  await expect(warning).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mesas_conflict_unresolved_1')).state.cuentas[2].items[0].qty)).toBe(2)
  const download = page.waitForEvent('download')
  await warning.getByRole('button', { name: 'Respaldar mis cambios y cargar la versión del servidor' }).click()
  expect((await download).suggestedFilename()).toBe('mesas-cambios-pendientes-1.json')
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some(key => key.startsWith('mesas_conflict_backup_1_')))).toBe(true)
})

test('cada sector conserva un layout independiente y los números son únicos', async ({ page }) => {
  await seedMesas(page)
  await openMesasFromFirstCommerce(page)

  await page.getByRole('button', { name: 'Editar layout', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Layout a editar' })).toHaveValue('salon')
  await expect(page.getByRole('button', { name: /Editar mesa 1 del sector Salón/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Editar mesa 2 del sector/ })).toHaveCount(0)
  await page.getByText('Barra 1', { exact: true }).click()
  const textOrientation = page.getByRole('combobox', { name: 'Orientación del texto del objeto' })
  await expect(textOrientation).toHaveValue('horizontal')
  await textOrientation.selectOption('vertical')
  await expect(textOrientation).toHaveValue('vertical')

  await page.getByRole('button', { name: 'Administrar sectores' }).click()
  const sectores = page.getByRole('dialog', { name: 'Administrar sectores' })
  await sectores.getByRole('textbox', { name: 'Nombre del nuevo sector' }).fill('Terraza')
  await sectores.getByRole('button', { name: 'Crear sector' }).click()
  await sectores.getByRole('button', { name: 'Listo' }).click()

  await expect(page.getByRole('combobox', { name: 'Layout a editar' })).toHaveValue('terraza')
  await expect(page.getByText('Este sector todavía está vacío', { exact: true })).toBeVisible()
  const editorZoomLabel = page.locator('span').filter({ hasText: /^\d+%$/ }).first()
  await page.getByRole('button', { name: 'Acercar plano' }).click()
  const terrazaZoom = await editorZoomLabel.textContent()
  await page.getByRole('combobox', { name: 'Layout a editar' }).selectOption('salon')
  await page.getByRole('button', { name: 'Acercar plano' }).click()
  await page.getByRole('button', { name: 'Acercar plano' }).click()
  const salonZoom = await editorZoomLabel.textContent()
  expect(salonZoom).not.toBe(terrazaZoom)
  await page.getByRole('combobox', { name: 'Layout a editar' }).selectOption('terraza')
  await expect(editorZoomLabel).toHaveText(terrazaZoom)
  await page.getByRole('button', { name: 'Tamaño', exact: true }).click()
  await page.getByRole('button', { name: 'Compacto', exact: true }).click()
  await expect(page.getByText('720 × 420', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '+ Mesa', exact: true }).click()
  await expect(page.getByText('Editar mesa 3', { exact: true })).toBeVisible()

  const numberInput = page.getByRole('textbox', { name: 'Número de mesa' })
  await numberInput.fill('1')
  await numberInput.press('Enter')
  await expect(numberInput).toHaveValue('3')

  await page.getByRole('combobox', { name: 'Layout a editar' }).selectOption('salon')
  await expect(page.getByText('1080 × 640', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Editar mesa 1 del sector Salón/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Editar mesa 3 del sector/ })).toHaveCount(0)

  await page.getByRole('combobox', { name: 'Layout a editar' }).selectOption('terraza')
  await expect(page.getByText('720 × 420', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect.poll(async () => page.evaluate(() => {
    const sectors = JSON.parse(localStorage.getItem('mesas_sectores_1') || '[]')
    return sectors.find((sector) => sector.id === 'terraza')?.plano || null
  })).toEqual({ width: 720, height: 420 })
})

test('la vista compacta permite buscar, filtrar y recuerda la preferencia', async ({ page }) => {
  await seedMesas(page)
  await openMesasFromFirstCommerce(page)

  await page.getByRole('button', { name: 'Compacta', exact: true }).click()
  await expect(page.getByTestId('mesas-vista-compacta')).toBeVisible()
  await expect.poll(async () => page.evaluate(() => localStorage.getItem('mesas_display_mode_1'))).toBe('compacta')

  await page.getByLabel('Sector visible').getByRole('button', { name: 'Todos', exact: true }).click()
  const search = page.getByRole('textbox', { name: 'Buscar mesas' })
  await search.fill('Ana Reserva')
  await expect(page.getByRole('button', { name: /Mesa 1, Reservada/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Mesa 2, Ocupada/ })).toHaveCount(0)

  await search.clear()
  await expect(page.getByRole('button', { name: /Silla S1, Libre/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Mesa S1/ })).toHaveCount(0)
  await page.getByLabel('Filtrar mesas por estado').getByRole('button', { name: /Ocupadas \(1\)/ }).click()
  await expect(page.getByRole('button', { name: /Mesa 2, Ocupada/ })).toBeVisible()
  await page.getByRole('button', { name: 'Ver pedido', exact: true }).click()
  await expect(page.getByText('Empanadas x6', { exact: true }).first()).toBeVisible()
  await page.keyboard.press('Escape')

  await page.reload()
  await expect(page.getByTestId('mesas-vista-compacta')).toBeVisible()
  await page.getByRole('button', { name: 'Plano', exact: true }).click()
  await expect(page.getByTestId('mesas-plano-viewport')).toBeVisible()
  await expect.poll(async () => page.evaluate(() => localStorage.getItem('mesas_display_mode_1'))).toBe('plano')
})

test('mesas y ayuda son accesibles desde celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seedMesas(page)
  await loginAsSuperAdmin(page)
  await page.getByRole('button', { name: 'Gestionar' }).first().click()
  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Mesas', exact: true }).first().click()
  const mesasPage = await popupPromise
  await expect(mesasPage).toHaveURL(/\/mesas$/)
  await mesasPage.close()
  await page.goto('/mesas')

  await expect(page).toHaveURL(/\/mesas$/)
  await expect(page.getByRole('button', { name: 'Plano', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Compacta', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Plano', exact: true }).click()
  await expect(page.getByTestId('mesas-plano-viewport')).toBeVisible()
  await expect(page.getByRole('button', { name: /Mesa 1, Reservada/ })).toBeVisible()
  await page.getByRole('button', { name: 'Acercar plano' }).click()
  await expect(page.getByText('125%', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Compacta', exact: true }).click()
  await expect(page.getByTestId('mesas-vista-compacta')).toBeVisible()
  await expect(page.getByRole('button', { name: /Mesa 1, Reservada/ })).toBeVisible()
  await page.getByRole('button', { name: 'Ayuda', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Ayuda del sistema de mesas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cerrar ayuda' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar ayuda' }).click()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Layout a editar' })).toBeVisible()
  await expect(page.getByText('MINIMAPA', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: /Editar mesa 1 del sector/ }).click()
  await expect(page.getByRole('button', { name: 'Cerrar edición de mesa' })).toBeVisible()
})

test('servicio conserva la ronda y el abono al cobrar el saldo', async ({page},info)=>{
  await seedMesas(page)
  await openMesasFromFirstCommerce(page)
  const {comercios, users, layout, cuentas, sectores}=await page.evaluate(()=>{
    const load=k=>JSON.parse(localStorage.getItem(k))
    return {comercios:load('delivery_admin_comercios_cache_v2'),users:load('delivery_admin_users_v1'),
      layout:load('mesas_layout_1'),cuentas:load('mesas_cuentas_1'),sectores:load('mesas_sectores_1')}
  })
  let state={mesas:layout,cuentas,sectores,historial:[],objetos:[]}
  await page.addInitScript(()=>{window.__E2E_API__=location.origin})
  await page.route('**/api/**',async route=>{
    const req=route.request()
    const path=new URL(req.url()).pathname
    let data=[]
    if(path==='/api/comercios') data=comercios
    if(path==='/api/users') data=users
    if(path==='/api/mesas/1'){
      if(req.method()==='PUT'){
        const {_baseState,...next}=req.postDataJSON()
        state=next
      }
      data=state
    }
    await route.fulfill({json:{ok:true,data}})
  })
  await page.reload()
  const btn=name=>page.getByRole('button',{name,exact:true})
  await btn('Todo el salón').click()
  await expect(page.getByText('Sincronizada').first()).toBeVisible()
  await page.screenshot({path:info.outputPath('salon.png')})
  await page.getByRole('button',{name:/Mesa 2, Ocupada/}).click()
  await btn('Comanda · Enviar').click()
  await btn('Enviar a cocina y sectores').click()
  await expect(btn('Enviar a cocina y sectores')).toHaveCount(0)
  await expect.poll(()=>state.cuentas[2].servicio?.rondas?.length).toBe(1)
  await btn('Marcar listo').click()
  await btn('Marcar entregada').click()
  await btn('Generar QR').click()
  await expect(page.getByAltText('QR de esta cuenta')).toBeVisible()
  await page.getByRole('dialog').getByText('Volver',{exact:true}).click()
  await btn('Más acciones').click()
  await btn('Dividir').click()
  page.on('dialog',d=>d.accept())
  await page.getByLabel('Nombre',{exact:true}).last().fill('Juana')
  await page.getByRole('button',{name:/^Registrar /}).click()
  await expect.poll(()=>state.cuentas[2].servicio?.pagos?.[0]?.centavos).toBe(140000)
  await page.screenshot({path:info.outputPath('dividir.png')})
  await btn('Cobrar saldo y cerrar').click()
  await btn('Cobrar y cerrar').click()
  await expect.poll(()=>state.historial[0]?.pagos?.efectivo).toBe(2800)
  expect(state.historial).toHaveLength(1)
  expect(state.cuentas[2]).toBeUndefined()
})

test('el QR abre la cuenta desde el celular sin iniciar sesión',async({page})=>{
  const token='a'.repeat(32)
  const actions=[]
  await page.setViewportSize({width:320,height:780})
  await page.addInitScript(()=>{window.__E2E_API__=location.origin})
  await page.route('**/api/public/mesa/1/2',async route=>{
    const body=route.request().postDataJSON()
    expect(body.token).toBe(token)
    actions.push(body.action)
    await route.fulfill({json:{ok:true,data:{comercio:'La Parrilla del Sur',numero:2,
      items:[{nombre:'Agua',qty:1,precio:300}],menu:[{id:1,nombre:'Agua',precio:300}],
      saldo:300,pedidos:true,llamada:actions.includes('llamar'),pideCuenta:actions.includes('cuenta')}}})
  })
  await page.goto('/mesas#mesa=1-2-'+token)
  await page.getByText('Llamar al mozo').click()
  await expect(page.getByText('Mozo avisado')).toBeDisabled()
  await page.getByText('Enviar al mozo').click()
  await expect(page.getByRole('status')).toContainText('Solicitud recibida')
  await page.getByText('Pedir cuenta').click()
  await expect(page.getByText('Cuenta solicitada')).toBeDisabled()
  expect(actions).toContain('pedir')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
})
