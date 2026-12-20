import { beforeEach, describe, expect, test } from 'vitest'
import { leerEstado, reiniciar } from '@/servidor/almacen'
import { POST } from '@/app/api/mesas/[mesaId]/route'

const pedir = (mesaId: string, body: unknown) =>
  POST(new Request(`http://x/api/mesas/${mesaId}`, { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ mesaId }) })
const tequila = (cantidad: number) => ({ productoId: 'dis-tequila', presentacionId: 'dis-tequila-u', cantidad })
beforeEach(() => reiniciar())

describe('POST /api/mesas/[mesaId]', () => {
  test('agregar → 200 con la mesa y sube la versión', async () => {
    const v = leerEstado().version
    const r = await pedir('mesa-3', { accion: 'agregar', linea: tequila(1) })
    expect(r.status).toBe(200)
    expect((await r.json()).cuenta).toEqual([tequila(1)])
    expect(leerEstado().version).toBe(v + 1)
  })

  test('sin stock → 422 y la mesa no cambia', async () => {
    const r = await pedir('mesa-3', { accion: 'agregar', linea: tequila(9) })
    expect(r.status).toBe(422)
    expect(await r.json()).toEqual({ error: 'Solo quedan 3 unidades' })
    expect(leerEstado().negocios.discoteca.mesas[2].cuenta).toEqual([])
  })

  test('quitar', async () => {
    await pedir('mesa-1', { accion: 'agregar', linea: tequila(1) })
    const r = await pedir('mesa-1', { accion: 'quitar', indice: 0 })
    expect((await r.json()).cuenta).toEqual([])
  })

  test('acción o cuerpo inválido → 400', async () => {
    expect((await pedir('mesa-1', { accion: 'borrar' })).status).toBe(400)
    expect((await pedir('mesa-1', { accion: 'agregar' })).status).toBe(400)
    expect((await pedir('mesa-1', { accion: 'agregar', linea: { productoId: 'dis-tequila', presentacionId: 'dis-tequila-u', cantidad: '1' } })).status).toBe(400)
  })
})
