import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ request }) => { await request.post('/api/reiniciar') })

async function vender(page: Page, codigo: string) {
  const b = page.getByRole('combobox', { name: 'Escanea o busca un producto' })
  await b.fill(codigo)
  await b.press('Enter')
  await page.keyboard.press('F2')
}

test('solo teclado: escanear, F2, Enter paga exacto y Enter confirma', async ({ page }) => {
  await page.goto('/minimercado/vender')
  await vender(page, '7707000000011')
  await expect(page.getByRole('textbox', { name: 'Monto 1' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Monto 1' })).toHaveValue('4.900')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Venta 1 cobrada' })).toBeVisible()
  await page.keyboard.press('F2')
  await expect(page.getByRole('combobox', { name: 'Escanea o busca un producto' })).toBeFocused()
  await expect(page.getByTestId('total')).toHaveText('$ 0')
})

test('el carrito sigue ahí después de mirar el inventario', async ({ page }) => {
  await page.goto('/minimercado/vender')
  await page.getByRole('button', { name: /Arroz blanco/ }).click()
  await expect(page.getByTestId('total')).toHaveText('$ 4.900')
  await page.getByRole('link', { name: 'Inventario' }).click()
  await expect(page.getByRole('heading', { name: 'Inventario' })).toBeVisible()
  await page.getByRole('link', { name: 'Vender' }).click()
  await expect(page.getByTestId('total')).toHaveText('$ 4.900')
})

test('fiar una venta sube la deuda y el abono en efectivo entra a la caja', async ({ page }) => {
  await page.goto('/minimercado/vender')
  await vender(page, '7707000000080') // huevos 17.900
  await page.getByRole('radio', { name: 'Fiado' }).click()
  await expect(page.getByRole('button', { name: 'Confirmar venta' })).toBeDisabled()
  await page.getByLabel('¿A quién le fías?').selectOption('cli-hector')
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await expect(page.getByText('Héctor Silva queda debiendo $ 45.800')).toBeVisible()

  await page.getByRole('link', { name: 'Fiado' }).click()
  await page.getByRole('button', { name: /Héctor Silva/ }).click()
  await expect(page.getByTestId('saldo')).toHaveText('$ 45.800')
  await page.getByRole('button', { name: 'Paga todo' }).click()
  await page.getByRole('button', { name: 'Guardar abono' }).click()
  await expect(page.getByTestId('saldo')).toHaveText('$ 0')

  await page.getByRole('link', { name: 'Caja' }).click()
  await expect(page.getByTestId('esperado')).toHaveText('$ 245.800')
})

test('caja: gasto, conteo con faltante, cierre que frena el cobro y nueva apertura', async ({ page }) => {
  await page.goto('/licoreria/caja')
  await page.getByLabel('¿Cuánto?').fill('30000')
  await page.getByLabel('¿Para qué?').fill('Hielo')
  await page.getByRole('button', { name: 'Anotar la salida' }).click()
  await expect(page.getByTestId('esperado')).toHaveText('$ 170.000')
  await page.getByLabel('Cuántos de $ 50.000').fill('3')
  await expect(page.getByTestId('cuadre')).toHaveText('Faltan $ 20.000')
  await page.getByRole('button', { name: 'Cerrar caja' }).click()
  await expect(page.getByRole('heading', { name: 'La caja está cerrada' })).toBeVisible()

  await page.getByRole('link', { name: 'Vender' }).click()
  await page.getByRole('button', { name: /Vodka/ }).click()
  await expect(page.getByRole('button', { name: /^Cobrar/ })).toBeDisabled()
  await page.getByRole('link', { name: 'Abrir la caja' }).click()
  await page.getByLabel('¿Con cuánto efectivo empiezas?').fill('100000')
  await page.getByRole('button', { name: 'Abrir caja' }).click()
  await expect(page.getByTestId('esperado')).toHaveText('$ 100.000')
})

test('anular una venta pide motivo y devuelve el inventario', async ({ page, request }) => {
  await page.goto('/minimercado/vender')
  await vender(page, '7707000000011')
  await page.getByRole('button', { name: 'Valor exacto' }).click()
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await expect(page.getByRole('heading', { name: /cobrada/ })).toBeVisible()
  await page.getByRole('link', { name: 'Ventas' }).click()
  await page.getByRole('button', { name: 'Anular esta venta' }).click()
  await expect(page.getByRole('button', { name: 'Anular venta 1' })).toBeDisabled()
  await page.getByLabel('¿Por qué la anulas?').fill('Cobré el arroz equivocado')
  await page.getByRole('button', { name: 'Anular venta 1' }).click()
  await expect(page.getByText('Motivo: Cobré el arroz equivocado')).toBeVisible()
  const { negocio } = await (await request.get('/api/estado?negocio=minimercado')).json()
  expect(negocio.stock['min-arroz']).toBe(80)
})

test('prender el fiado lo agrega a la barra y al cobro de ese negocio', async ({ page }) => {
  await page.goto('/licoreria/modulos')
  await expect(page.getByRole('region', { name: 'Es simulado' })).toContainText('Factura electrónica')
  await expect(page.getByRole('link', { name: 'Fiado' })).toHaveCount(0)
  await page.getByRole('switch', { name: 'Fiado' }).click()
  await expect(page.getByRole('link', { name: 'Fiado' })).toBeVisible()
  await page.getByRole('link', { name: 'Vender', exact: true }).click()
  await vender(page, '7702049000066')
  await expect(page.getByRole('radio', { name: 'Fiado' })).toBeVisible()
})
