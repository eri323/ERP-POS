import { beforeEach, describe, expect, test } from 'vitest'
import { reiniciar, leerEstado } from '@/servidor/almacen'
import { GET as getEstado } from '@/app/api/estado/route'
import { POST as postVentas } from '@/app/api/ventas/route'
import { POST as postCotizar } from '@/app/api/cotizar/route'
import { POST as postReiniciar } from '@/app/api/reiniciar/route'

const json = (url: string, body: unknown) => new Request(url, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } })
beforeEach(() => reiniciar())

describe('API', () => {
  test('GET /api/estado devuelve versión, negocio y resumen', async () => {
    const r = await getEstado(new Request('http://x/api/estado?negocio=minimercado'))
    expect(r.status).toBe(200)
    const b = await r.json()
    expect(b.version).toBe(leerEstado().version)
    expect(b.negocio.productos.length).toBeGreaterThan(0)
    expect(b.resumen.numeroVentas).toBe(0)
  })

  test('GET /api/estado con negocio inválido → 400', async () => {
    const r = await getEstado(new Request('http://x/api/estado?negocio=panaderia'))
    expect(r.status).toBe(400)
    expect(await r.json()).toEqual({ error: 'Negocio no existe' })
  })

  test('POST /api/ventas crea la venta (201)', async () => {
    const r = await postVentas(json('http://x/api/ventas', { negocio: 'minimercado', id: 'v1', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }], pagos: [{ medio: 'efectivo', monto: 5000 }] }))
    expect(r.status).toBe(201)
    expect((await r.json()).vueltas).toBe(100)
  })

  test('POST /api/ventas devuelve 422 con el mensaje', async () => {
    const r = await postVentas(json('http://x/api/ventas', { negocio: 'minimercado', id: 'v1', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }], pagos: [{ medio: 'tarjeta', monto: 100 }] }))
    expect(r.status).toBe(422)
    expect(await r.json()).toEqual({ error: 'Faltan $ 4.800' })
  })

  test('POST /api/ventas con cuerpo inválido → 400', async () => {
    const r = await postVentas(json('http://x/api/ventas', { negocio: 'minimercado' }))
    expect(r.status).toBe(400)
  })

  test('POST /api/cotizar', async () => {
    const r = await postCotizar(json('http://x/api/cotizar', { negocio: 'minimercado', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 2 }] }))
    expect((await r.json()).total).toBe(9800)
  })

  test('POST /api/reiniciar → 204 y sube la versión', async () => {
    const v = leerEstado().version
    const r = await postReiniciar()
    expect(r.status).toBe(204)
    expect(leerEstado().version).toBe(v + 1)
  })
})
