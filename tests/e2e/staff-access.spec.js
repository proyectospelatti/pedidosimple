import { test, expect } from '@playwright/test'

for (const role of ['delivery','mozo']) {
  test('ingreso con PIN personal de ' + role + ' desde el enlace del comercio', async ({page}) => {
    const store = {id:800,slug:'local-qa',nombre:'Local QA',activo:true,planId:'pedidos_mesas',mesasHabilitadas:true,subscriptionStatus:'active',contacto:{},menu:[]}
    const token = 'f'.repeat(64)
    const calls = []
    await page.addInitScript(() => { window.__E2E_API__ = location.origin })
    await page.route('**/api/**', async route => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      let data = []
      if (path.endsWith('/acceso')) data = store
      if (path === '/api/auth/staff') {
        calls.push(req.postDataJSON())
        data = {id:'pin:abc',usuario:'pin:abc',nombre:'Luz Díaz',role,comercioId:store.id,token}
      }
      if (path === '/api/comercios') {
        calls.push(req.headers()['x-panel-password'])
        data = [store]
      }
      if (path === '/api/mesas/800') data = {layout:[],cuentas:{},historial:[]}
      await route.fulfill({ json: {ok:true,data} })
    })
    await page.goto('/local-qa/' + (role === 'delivery' ? 'delivery' : 'mozos'))
    await expect(page.getByText('Local QA', {exact:true})).toBeVisible()
    await expect(page.locator('input')).toHaveCount(1)
    await page.getByLabel('PIN personal').fill('98765432')
    await page.getByRole('button',{name:'Ingresar como '+role}).click()
    await expect.poll(() => calls).toContainEqual({role,comercioSlug:store.slug,pin:'98765432'})
    await expect.poll(() => calls).toContain(token)
    if (role === 'delivery') await expect(page.getByText(/Vista repartidor.*Luz Díaz/)).toBeVisible()
    else await expect(page.locator('.merchant-table-app, .merchant-table-app--mobile').first().or(page.getByText(/Salón/).first()).first()).toBeVisible()
    expect(await page.evaluate(() => JSON.stringify([localStorage,sessionStorage]))).not.toContain('98765432')
  })
}
