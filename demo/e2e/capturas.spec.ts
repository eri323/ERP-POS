import { test } from '@playwright/test'

// Capturas para revisión visual; no corre en la suite normal (CAPTURAS=1 la activa).
test.skip(!process.env.CAPTURAS, 'solo con CAPTURAS=1')

test('capturas', async ({ page, request }) => {
  await request.post('/api/reiniciar')
  await page.goto('/')
  await page.screenshot({ path: 'e2e/_capturas/selector.png' })
  await page.goto('/celulares/vender')
  await page.getByRole('combobox').waitFor()
  await page.screenshot({ path: 'e2e/_capturas/vacio.png' })
  await page.getByRole('button', { name: 'Un iPhone que ya se vendió' }).click()
  const b = page.getByRole('combobox', { name: 'Escanea o busca un producto' })
  await b.fill('vidrio'); await b.press('Enter')
  await b.fill('galaxy s24'); await b.press('Enter')
  await page.getByRole('listbox', { name: 'IMEI disponibles' }).getByRole('option').first().click()
  await page.screenshot({ path: 'e2e/_capturas/celulares.png' })
  await page.goto('/minimercado/vender')
  for (const c of ['7707000000011', '7707000000073']) { await b.fill(c); await b.press('Enter') }
  await page.keyboard.press('F2')
  await page.getByRole('textbox', { name: 'Monto 1' }).fill('50000')
  await page.screenshot({ path: 'e2e/_capturas/cobro.png' })
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await page.getByRole('button', { name: 'Emitir factura electrónica' }).click()
  await page.getByText('Aceptada').waitFor({ timeout: 10000 })
  await page.screenshot({ path: 'e2e/_capturas/factura.png' })
})

test('capturas celular', async ({ browser, request }) => {
  await request.post('/api/reiniciar')
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto('/licoreria/inventario')
  await p.getByTestId('vendido-hoy').waitFor()
  await p.screenshot({ path: 'e2e/_capturas/movil.png', fullPage: true })
  await ctx.close()
})

test('capturas modulos', async ({ page }) => {
  await page.goto('/discoteca/modulos')
  await page.screenshot({ path: 'e2e/_capturas/modulos.png' })
})

test('capturas discoteca', async ({ page, request }) => {
  await request.post('/api/reiniciar')
  for (const [mesa, codigo] of [['mesa-2', 'dis-mojito'], ['mesa-2', 'dis-cover'], ['mesa-5', 'dis-whisky']]) {
    await request.post(`/api/mesas/${mesa}`, { data: { accion: 'agregar', linea: { productoId: codigo, presentacionId: `${codigo}-u`, cantidad: 2 } } })
  }
  await page.goto('/discoteca/vender')
  await page.getByRole('button', { name: /^Mesa 2/ }).waitFor()
  await page.screenshot({ path: 'e2e/_capturas/mesas.png' })
  await page.getByRole('button', { name: /^Mesa 2/ }).click()
  await page.screenshot({ path: 'e2e/_capturas/mesa2.png' })
})
