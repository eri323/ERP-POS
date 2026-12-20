import { expect, test } from '@playwright/test'

test.beforeEach(async ({ request }) => { await request.post('/api/reiniciar') })

test('elegir negocio y cambiarlo desde la barra', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '¿Qué negocio tienes?' })).toBeVisible()
  await page.getByRole('link', { name: /Licorería/ }).click()
  await expect(page).toHaveURL(/\/licoreria\/vender$/)
  await expect(page.getByText('Demo — datos de ejemplo')).toBeVisible()

  await page.getByRole('button', { name: /Cambiar de negocio/ }).click()
  await page.getByRole('menuitem', { name: /Minimercado/ }).click()
  await expect(page).toHaveURL(/\/minimercado\/vender$/)
})

test('el selector se maneja con las teclas 1 a 4', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('4')
  await expect(page).toHaveURL(/\/discoteca\/vender$/)
})

test('negocio inexistente → 404', async ({ page }) => {
  const r = await page.goto('/panaderia/vender')
  expect(r?.status()).toBe(404)
})

test('reiniciar demo pide confirmación', async ({ page }) => {
  await page.goto('/celulares/vender')
  await page.getByRole('button', { name: 'Más opciones' }).click()
  await page.getByRole('menuitem', { name: 'Reiniciar demo' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('Se borran las ventas')
  await page.getByRole('button', { name: 'Sí, reiniciar' }).click()
  await expect(page.getByRole('alertdialog')).toBeHidden()
})
