import {test,expect} from '@playwright/test'
import {loginAsSuperAdmin} from './helpers'
test('los textos de gestión, configuración y menú caben en 320 px',async({page})=>{
 test.setTimeout(170000)
 const check = async name=>{
  await page.waitForTimeout(220)
  const issues = await page.evaluate(()=>{
    const over = [...document.querySelectorAll('button, a, label, strong, h1,h2,h3,small,span,p,div,summary')].filter(el=>{
      const r=el.getBoundingClientRect()
      if(!el.clientWidth || !r.height || !el.innerText?.trim() || el.closest('.MuiTabs-scroller,.merchant-menu-filters__row') || getComputedStyle(el).visibility==='hidden') return false
      const style=getComputedStyle(el)
      if(style.overflowX==='auto'||style.overflowY==='auto'||style.overflowX==='scroll'||style.overflowY==='scroll')return false
      const row=el.scrollWidth > el.clientWidth+2 && (style.overflowX==='hidden'||el.matches('button,a,h1,h2,label')||!el.children.length)
      const col=el.scrollHeight>el.clientHeight+2 && (style.overflowY==='hidden'||el.matches('button,a,h1,h2,label'))
      return row || col
    })
    return [document.documentElement.scrollWidth,innerWidth,...over.map(el=>[el.tagName,el.className.slice?.(0,30),el.innerText.slice(0,38),el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]).slice(0,6)]
  })
  expect(issues, name).toEqual([320,320])
 }
 await loginAsSuperAdmin(page)
 await page.setViewportSize({width:320,height:780})
 await check('admin')
 await page.getByRole('button',{name:'Gestionar'}).first().click()
 await page.locator('.orders-screen').waitFor()
 await check('pedidos')
 await page.getByRole('button',{name:'Pedido manual',exact:true}).click()
 await check('manual')
 await page.getByRole('button',{name:'Cerrar',exact:true}).first().click()
 await page.getByRole('button',{name:'Menú',exact:true}).click()
 await check('menu')
 await page.getByRole('button',{name:/Añadir producto/}).first().click()
 await page.locator('.pg-start').waitFor()
 await check('producto')
 await page.getByText('Armar paso a paso').click()
 await check('guia')
 await page.getByText('Combo',{exact:true}).first().click()
 await page.locator('.pg').getByLabel('Precio').fill('3250')
 await page.locator('.pg').getByText('Continuar').click()
 await check('opciones')
 await page.goto('/panel')
 await page.getByRole('button',{name:'Gestionar'}).first().click()
 await page.getByRole('navigation',{name:'Navegación principal del comercio'}).getByRole('button',{name:'Más'}).click()
 await page.getByRole('dialog',{name:'Más opciones'}).getByRole('button',{name:/Configuración/}).click()
 await check('ajustes')
 for (const name of ['Mi equipo','Datos de mi local','Horarios','Abrir o cerrar','Mesas','Apariencia','Entregas','Cobros','Cupones','Opciones del menú','Demoras','Tickets']){
  await page.locator('.ps-directory').getByRole('button',{name:new RegExp('^'+name)}).click()
  await check(name)
  await page.getByRole('button',{name:'← Configuración'}).click()
 }
 await page.goto('/menu/demo-pedidosimple')
 await page.locator('.public-menu-search').waitFor()
 await check('cliente')
})
