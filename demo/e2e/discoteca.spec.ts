import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ request }) => { await request.post('/api/reiniciar') })

async function pedir(page: Page, codigo: string) {
  const b = page.getByRole('combobox', { name: 'Escanea o busca un producto' })
  await b.fill(codigo)
  await b.press('Enter')
}

test('Mesa 3: dos rondas, cerrar la cuenta con tarjeta y la mesa queda libre', async ({ page }) => {
  await page.goto('/discoteca/vender')
  const mesa3 = page.getByRole('button', { name: /^Mesa 3/ })
  await expect(mesa3).toContainText('Libre')

  await mesa3.click()
  await pedir(page, 'K001') // mojito 28.000
  await pedir(page, 'K001')
  await expect(page.getByTestId('total')).toHaveText('$ 56.000')
  await page.getByRole('button', { name: 'Volver a las mesas' }).click()
  await expect(mesa3).toContainText('$ 56.000')

  await mesa3.click() // segunda ronda, más tarde
  await pedir(page, 'B004') // tequila 320.000
  await expect(page.getByTestId('total')).toHaveText('$ 376.000')

  await page.getByRole('button', { name: /Cerrar cuenta/ }).click()
  await page.getByRole('radio', { name: 'Tarjeta' }).click()
  await page.getByRole('button', { name: 'Valor exacto' }).click()
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await expect(page.getByRole('heading', { name: /cobrada/ })).toBeVisible()

  await page.getByRole('button', { name: 'Volver a las mesas' }).click()
  await expect(mesa3).toContainText('Libre')
})

test('pedir más botellas de las que hay se frena en la mesa', async ({ page }) => {
  await page.goto('/discoteca/vender')
  await page.getByRole('button', { name: /^Mesa 1/ }).click()
  for (let i = 0; i < 4; i++) await pedir(page, 'B004')
  await expect(page.getByRole('alert').filter({ hasText: 'Solo quedan' })).toHaveText('Solo quedan 3 unidades')
  await expect(page.getByTestId('total')).toHaveText('$ 960.000')
})
