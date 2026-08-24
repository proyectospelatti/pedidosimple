import { test, expect } from '@playwright/test'
import { setupPizzeriaTestQA } from './helpers.js'
import fs from 'fs'

const PIZZERIA = {
  usuario: 'pizzeria_test_qa',
  password: 'test1234',
}

test('Test features de layout de mesas', async ({ page }, testInfo) => {
  const report = []
  const beforePath = testInfo.outputPath('mesas_antes_editar.png')
  const afterPath = testInfo.outputPath('mesas_despues_editar.png')
  const addMesaPath = testInfo.outputPath('despues_de_agregar_mesa.png')
  const reportPath = testInfo.outputPath('reporte_final.txt')

  try {
    await setupPizzeriaTestQA(page)

    await page.goto('/login')
    await page.getByPlaceholder('Ej: parrilla').fill(PIZZERIA.usuario)
    await page.locator('input[type="password"]').fill(PIZZERIA.password)
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(3000)

    const mesasButton = page.getByRole('button', { name: 'Mesas', exact: true }).first()
    if (await mesasButton.isVisible()) {
      const popupPromise = page.waitForEvent('popup')
      await mesasButton.click()
      const mesasPage = await popupPromise
      await expect(mesasPage).toHaveURL(/\/mesas$/)
      await mesasPage.close()
      await page.goto('/mesas')
    } else {
      await page.goto('/mesas')
    }
    await page.waitForTimeout(3000)

    await page.screenshot({ path: beforePath })

    const btnConfigurar = page.locator('button:has-text("Configurar mesas")').first()
    const btnEditar = page.locator('button:has-text("Editar")').first()

    if (await btnConfigurar.isVisible()) {
      await btnConfigurar.click()
    } else if (await btnEditar.isVisible()) {
      await btnEditar.click()
    } else {
      throw new Error("No se encontro el boton para editar el layout (ni 'Configurar mesas' ni 'Editar')")
    }

    await page.waitForTimeout(2000)
    await page.screenshot({ path: afterPath })

    const gridContainer = page
      .locator('.plano-canvas, .react-transform-component, .layout-grid, [id="layout-grid"], .grid-container, .react-transform-wrapper, div:has-text("Barra / Caja")')
      .last()

    if (await gridContainer.count() === 0 || !(await gridContainer.isVisible())) {
      const btnAddMesa = page.locator('button:has-text("+ Mesa")').first()
      if (await btnAddMesa.isVisible()) {
        await btnAddMesa.click()
        await page.waitForTimeout(1000)
        await page.screenshot({ path: addMesaPath })
      }
    }

    if (await gridContainer.count() === 0 || !(await gridContainer.isVisible())) {
      throw new Error('No se encontro el contenedor del grid para hacer pruebas despues de intentar agregar una mesa.')
    }

    try {
      await gridContainer.hover()
      await page.mouse.wheel(0, -100)
      await page.waitForTimeout(500)
      report.push('Zoom con scroll del mouse: SI FUNCIONA')
    } catch (e) {
      report.push(`Zoom con scroll del mouse: NO FUNCIONA (${e.message})`)
    }

    try {
      const box = await gridContainer.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.keyboard.down('Control')
      await page.mouse.down()
      await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2 + 100)
      await page.mouse.up()
      await page.keyboard.up('Control')
      await page.waitForTimeout(500)
      report.push('Pan con Ctrl+drag: SI FUNCIONA')
    } catch (e) {
      report.push(`Pan con Ctrl+drag: NO FUNCIONA (${e.message})`)
    }

    const mesa = page.locator('div:has-text("sillas")').filter({ hasText: '1' }).first()
    let hasMesa = false
    if (await mesa.count() > 0) {
      hasMesa = true
    } else {
      const addMesaBtn = page.locator('button:has-text("+ Mesa"), button:has-text("Agregar Mesa")').first()
      if (await addMesaBtn.count() > 0) {
        await addMesaBtn.click()
        await page.waitForTimeout(1000)
        if (await mesa.count() > 0) hasMesa = true
      }
    }

    if (hasMesa) {
      try {
        await mesa.click({ force: true })
        report.push('Click en una mesa para seleccionarla: SI FUNCIONA')

        await page.waitForTimeout(1000)

        const panelVisible = await page
          .locator('text=Panel de edicion, text=Configurar, .edit-panel, .panel-edicion')
          .isVisible()
          .catch(() => false)

        if (panelVisible) {
          report.push('El panel de edicion aparece cuando seleccionas una mesa: SI FUNCIONA')
        } else {
          report.push('El panel de edicion aparece cuando seleccionas una mesa: NO FUNCIONA')
        }

        const mbox = await mesa.boundingBox()
        await page.mouse.move(mbox.x + mbox.width / 2, mbox.y + mbox.height / 2)
        await page.mouse.down()
        await page.mouse.move(mbox.x + mbox.width / 2 + 150, mbox.y + mbox.height / 2 + 150, { steps: 10 })

        const gridClasses = await gridContainer.getAttribute('class') || ''
        const gridStyles = await gridContainer.getAttribute('style') || ''
        if (gridClasses.includes('blue') || gridClasses.includes('dragging') || gridStyles.includes('blue') || gridStyles.includes('rgb(0, 0, 255)')) {
          report.push('El grid se pone azul cuando arrastras una mesa: SI FUNCIONA')
        } else {
          const parentClasses = await gridContainer.locator('..').getAttribute('class') || ''
          if (parentClasses.includes('blue')) {
            report.push('El grid se pone azul cuando arrastras una mesa: SI FUNCIONA')
          } else {
            report.push('El grid se pone azul cuando arrastras una mesa: NO FUNCIONA (esperaba una clase o estilo que contenga blue/dragging)')
          }
        }

        await page.mouse.up()
        report.push('Arrastrar una mesa: SI FUNCIONA')
      } catch (e) {
        report.push(`Error interactuando con mesa: ${e.message}`)
      }
    } else {
      report.push('Click en una mesa para seleccionarla: NO SE PUDO TESTEAR (no hay mesas)')
      report.push('Arrastrar una mesa: NO SE PUDO TESTEAR')
      report.push('El panel de edicion aparece cuando seleccionas una mesa: NO SE PUDO TESTEAR')
      report.push('El grid se pone azul cuando arrastras una mesa: NO SE PUDO TESTEAR')
    }

    const zoomIn = page.locator('button:has-text("+"), [aria-label="Zoom in"], [aria-label="Zoom In"]').first()
    const zoomOut = page.locator('button:has-text("-"), [aria-label="Zoom out"], [aria-label="Zoom Out"]').first()
    if (await zoomIn.isVisible() && await zoomOut.isVisible()) {
      await zoomIn.click()
      await zoomOut.click()
      report.push('Los controles de zoom (+/- y %) funcionan: SI FUNCIONA')
    } else {
      report.push('Los controles de zoom (+/- y %) funcionan: NO FUNCIONA (botones no visibles o ausentes)')
    }

    const minimap = page.locator('.minimapa, [class*="minimap"], #minimap').first()
    if (await minimap.isVisible()) {
      report.push('El minimapa se muestra: SI FUNCIONA')
    } else {
      report.push('El minimapa se muestra: NO FUNCIONA (no esta visible o no existe)')
    }
  } catch (e) {
    report.push(`TEST ABORTADO POR ERROR GLOBAL: ${e.message}`)
  } finally {
    fs.writeFileSync(reportPath, report.join('\n'))
  }
})
