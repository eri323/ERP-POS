import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ request }) => { await request.post('/api/reiniciar') })

async function escanear(page: Page, codigo: string) {
  const b = page.getByRole('combobox', { name: 'Escanea o busca un producto' })
  await b.fill(codigo)
  await b.press('Enter')
}

test('celulares: un IMEI ya vendido se frena', async ({ page, request }) => {
  const estado = await (await request.get('/api/estado?negocio=celulares')).json()
  const vendido = estado.negocio.seriales.find((s: { estado: string }) => s.estado === 'vendido')
  await page.goto('/celulares/vender')
  await escanear(page, vendido.imei)
  await expect(page.getByRole('alert').filter({ hasText: /Este IMEI ya se vendió el \d{2}\/\d{2}\/\d{4}/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Cobrar/ })).toBeDisabled()
})

test('celulares: elegir equipo por nombre pide el IMEI y muestra la garantía', async ({ page }) => {
  await page.goto('/celulares/vender')
  await escanear(page, 'galaxy s24')
  await page.getByRole('listbox', { name: 'IMEI disponibles' }).getByRole('option').first().click()
  await expect(page.getByText(/Garantía hasta \d{2}\/\d{2}\/\d{4}/)).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Escanea o busca un producto' })).toBeFocused()
})

test('minimercado: productos, peso, efectivo con vueltas y factura', async ({ page }) => {
  await page.goto('/minimercado/vender')
  await escanear(page, '7707000000011') // arroz 4.900
  await escanear(page, '7707000000011') // otra vez: suma cantidad
  await escanear(page, '7707000000073') // leche 4.800
  await escanear(page, '2000000000046') // aguacate por kg 6.900
  const kg = page.getByRole('textbox', { name: /kg de Aguacate Hass/ })
  await kg.fill('0,75')
  await kg.press('Enter')
  await expect(page.getByTestId('total')).toHaveText('$ 19.775')

  await page.keyboard.press('F2')
  const monto = page.getByRole('textbox', { name: 'Monto 1' })
  await expect(monto).toBeFocused()
  await monto.fill('50000')
  await expect(page.getByTestId('cambio')).toHaveText('Vueltas $ 30.225')
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await expect(page.getByRole('heading', { name: /Venta \d+ cobrada/ })).toBeVisible()

  await page.getByRole('button', { name: 'Emitir factura electrónica' }).click()
  await expect(page.getByText('Simulando el envío a la DIAN…')).toBeVisible()
  await expect(page.getByText('Aceptada')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/SIMULADA-/)).toBeVisible()
  await expect(page.getByText('Factura simulada: sin conexión con Factus')).toBeVisible()
})

test('minimercado: pago con tarjeta que no alcanza dice cuánto falta', async ({ page }) => {
  await page.goto('/minimercado/vender')
  await escanear(page, '7707000000080') // huevos 17.900
  await page.getByRole('button', { name: /^Cobrar/ }).click()
  await page.getByRole('radio', { name: 'Tarjeta' }).click()
  await page.getByRole('textbox', { name: 'Monto 1' }).fill('10.000')
  await expect(page.getByTestId('cambio')).toHaveText('Faltan $ 7.900')
  await expect(page.getByRole('button', { name: 'Confirmar venta' })).toBeDisabled()
})

test('licorería: una caja de 12 descuenta 12 del inventario', async ({ page, request }) => {
  await page.goto('/licoreria/vender')
  await escanear(page, '7702049000011') // aguardiente
  await page.getByRole('combobox', { name: /Presentación/ }).selectOption({ label: 'Caja x12' })
  await expect(page.getByText(/Imp\. consumo \(ilustrativo, no va en la factura\)/)).toBeVisible()
  await page.getByRole('button', { name: /^Cobrar/ }).click()
  await page.getByRole('button', { name: 'Valor exacto' }).click()
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await expect(page.getByRole('heading', { name: /cobrada/ })).toBeVisible()
  const estado = await (await request.get('/api/estado?negocio=licoreria')).json()
  expect(estado.negocio.stock['lic-aguardiente']).toBe(36)
})

test('celulares: retoma más tarjeta por lo que falta (paso del guion)', async ({ page }) => {
  await page.goto('/celulares/vender')
  await escanear(page, 'iphone 15')
  await page.getByRole('listbox', { name: 'IMEI disponibles' }).getByRole('option').first().click()
  await escanear(page, '7701234500031')
  await expect(page.getByTestId('total')).toHaveText('$ 3.924.000')
  await page.keyboard.press('F2')
  await page.getByRole('radio', { name: 'Retoma' }).click()
  await page.getByRole('textbox', { name: 'Monto 1' }).fill('800000')
  await page.getByRole('button', { name: 'Dividir pago' }).click()
  await expect(page.getByRole('textbox', { name: 'Monto 2' })).toHaveValue('3.124.000')
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await expect(page.getByRole('heading', { name: /cobrada/ })).toBeVisible()
  await expect(page.getByRole('article', { name: /Tirilla/ }).getByText(/Garantía hasta/)).toBeVisible()
})
