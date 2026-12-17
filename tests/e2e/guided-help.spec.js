import {test, expect} from '@playwright/test'
import {loginAsSuperAdmin} from './helpers'

async function checkFit(page, selector) {
  await expect.poll(() => page.evaluate(selector => [...document.querySelectorAll(selector)]
    .filter(el => el.getClientRects().length && el.clientWidth && (el.scrollWidth > el.clientWidth+2 ||
      el.scrollHeight > el.clientHeight+2 || el.getBoundingClientRect().right > innerWidth+1 || el.getBoundingClientRect().left < -1))
    .map(el => [el.className,el.textContent.slice(0,35),el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]), selector),{timeout:2000}).toEqual([])
}

test('ayuda guiada permite navegar, buscar y salir sin alterar un borrador',async ({page},info)=>{
  await loginAsSuperAdmin(page)
  await page.getByRole('button',{name:'Gestionar'}).first().click()
  await page.getByRole('button',{name:'Ajustes',exact:true}).click()
  const help = page.getByRole('button',{name:'Ayuda guiada',exact:true})
  const tour = page.getByRole('dialog',{name:'Ayuda guiada'})
  for (const width of [1440,1024,768,390,320]) {
    await page.setViewportSize({width,height:850})
    await expect(page.locator('.ps-directory')).toBeVisible()
    await checkFit(page,'.ps-directory button,.ps-directory strong,.ps-directory small,.ps-directory h1,.ps-topbar button,.merchant-mobile-nav button')
  }
  await page.getByRole('button',{name:/^Mi equipo/}).click()
  await page.getByLabel('Apellido').fill('Gómez')
  await help.click()
  await expect(tour.getByText('Identificá a la persona')).toBeVisible()
  await checkFit(page,'.tour-card button,.tour-card h2,.tour-card p,.tour-card strong')
  await page.screenshot({path:info.outputPath('ayuda.png')})
  await tour.getByText('Siguiente').click()
  await expect(tour.getByText(/Paso 2 de/)).toBeVisible()
  await tour.getByText('Atrás').click()
  await tour.getByText('Temas').click()
  await tour.getByRole('searchbox').fill('mitades')
  await tour.getByRole('button',{name:/Opciones del menú/}).click()
  await tour.getByText('Siguiente').click()
  await tour.getByText('Finalizar').click()
  await expect(page.getByLabel('Apellido')).toHaveValue('Gómez')
  await expect(help).toBeFocused()
  await help.click()
  await page.keyboard.press('Escape')
  await expect(tour).toHaveCount(0)
  await expect(page.getByLabel('Apellido')).toHaveValue('Gómez')
})

test('el recorrido del editor no cierra el diálogo ni tapa sus acciones', async ({page})=>{
  await loginAsSuperAdmin(page)
  await page.getByRole('button',{name:'Gestionar'}).first().click()
  await page.getByRole('button',{name:'Menú',exact:true}).click()
  await page.getByRole('button',{name:/Añadir producto/}).first().click()
  const editor = page.getByRole('dialog',{name:'Nuevo producto'})
  await page.getByPlaceholder('Milanesa napolitana').fill('Pizza familiar')
  await editor.getByRole('button',{name:'Ayuda guiada'}).click()
  await page.keyboard.press('Escape')
  await expect(editor).toBeVisible()
  await expect(page.getByPlaceholder('Milanesa napolitana')).toHaveValue('Pizza familiar')
  await editor.getByText('Armar paso a paso').click()
  await page.setViewportSize({width:320,height:740})
  await checkFit(page,'.pg button,.pg h2,.pg p,.pg small')
})
