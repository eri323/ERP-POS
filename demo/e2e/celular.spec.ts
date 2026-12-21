import { devices, expect, test } from '@playwright/test'

test.beforeEach(async ({ request }) => { await request.post('/api/reiniciar') })

test('una venta en la caja aparece en el celular en menos de 3 s; reiniciar lo vuelve a cero', async ({ browser }) => {
  const caja = await browser.newContext()
  const movil = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 375, height: 812 } })
  const pc = await caja.newPage()
  const tel = await movil.newPage()

  await tel.goto('/minimercado/inventario')
  const total = tel.getByTestId('vendido-hoy')
  await expect(total).toHaveText('$ 0')

  await pc.goto('/minimercado/vender')
  const b = pc.getByRole('combobox', { name: 'Escanea o busca un producto' })
  await b.fill('7707000000011')
  await b.press('Enter')
  await pc.keyboard.press('F2')
  await pc.getByRole('button', { name: 'Valor exacto' }).click()
  await pc.getByRole('button', { name: 'Confirmar venta' }).click()
  await expect(pc.getByRole('heading', { name: /cobrada/ })).toBeVisible()

  await expect(total).toHaveText('$ 4.900', { timeout: 3000 })
  await expect(tel.getByText('1 venta')).toBeVisible()

  await pc.getByRole('button', { name: 'Más opciones' }).click()
  await pc.getByRole('menuitem', { name: 'Reiniciar demo' }).click()
  await pc.getByRole('button', { name: 'Sí, reiniciar' }).click()
  await expect(total).toHaveText('$ 0', { timeout: 3000 })

  await caja.close()
  await movil.close()
})

test('el celular muestra alertas de inventario bajo y busca existencias', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/licoreria/inventario')
  await expect(page.getByRole('region', { name: 'Por acabarse' })).toContainText('Whisky')
  await page.getByRole('searchbox', { name: 'Buscar en existencias' }).fill('sin azucar')
  await expect(page.getByRole('list', { name: 'Existencias' }).getByRole('listitem')).toHaveCount(1)
})

test('celulares cuenta equipos por IMEI disponible', async ({ page }) => {
  await page.goto('/celulares/inventario')
  await page.getByRole('searchbox', { name: 'Buscar en existencias' }).fill('galaxy s24')
  await expect(page.getByRole('list', { name: 'Existencias' })).toContainText('4 equipos')
})

test('escritorio: botón Ver en el celular muestra un QR', async ({ page }) => {
  await page.goto('/minimercado/inventario')
  await page.getByRole('button', { name: 'Ver en el celular' }).click()
  await expect(page.getByRole('img', { name: /QR para abrir el inventario/ })).toBeVisible()
})

test('lo que se le puede agregar: módulos bajo pedido en dos secciones', async ({ page }) => {
  await page.goto('/celulares/modulos')
  for (const m of ['Fiado y cartera', 'Domicilios', 'Varias sedes', 'Nómina electrónica', 'Lectura de facturas con IA', 'Tienda en línea']) {
    await expect(page.getByRole('heading', { name: m })).toBeVisible()
  }
  await expect(page.getByText('Se desarrollan bajo pedido')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Para tener el negocio en la mano' }).getByRole('listitem')).toHaveCount(6)
  await expect(page.getByRole('region', { name: 'Según tu tipo de negocio' }).getByRole('listitem')).toHaveCount(15)
})

test('computador: los módulos caben en una pantalla sin scroll', async ({ page }) => {
  for (const [width, height] of [[1280, 640], [1366, 650], [1920, 950]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/celulares/modulos')
    await expect(page.getByRole('heading', { name: 'Nómina electrónica' })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0)
  }
})
