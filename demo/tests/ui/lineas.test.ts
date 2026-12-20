import { describe, expect, test } from 'vitest'
import { agregarLinea, alinearCotizacion, agruparImei, parsearPesos } from '@/ui/vender/lineas'
import { crearEstadoInicial } from '@/dominio/semillas'
import { cotizar } from '@/dominio/vender'

const hoy = new Date('2026-12-20T15:00:00-05:00')
const e = crearEstadoInicial(hoy)

describe('carrito', () => {
  test('el mismo producto por cantidad suma en la misma línea', () => {
    const l1 = agregarLinea([], { productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }, 'cantidad')
    const l2 = agregarLinea(l1, { productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }, 'cantidad')
    expect(l2).toHaveLength(1)
    expect(l2[0].cantidad).toBe(2)
    expect(l2[0].clave).toBe(l1[0].clave)
  })

  test('seriales y pesos siempre van en línea nueva', () => {
    const a = agregarLinea([], { productoId: 'cel-s24', presentacionId: 'cel-s24-u', cantidad: 1, imei: '1' }, 'serial')
    expect(agregarLinea(a, { productoId: 'cel-s24', presentacionId: 'cel-s24-u', cantidad: 1, imei: '2' }, 'serial')).toHaveLength(2)
    const p = agregarLinea([], { productoId: 'min-tomate', presentacionId: 'min-tomate-u', cantidad: 0.5 }, 'peso')
    expect(agregarLinea(p, { productoId: 'min-tomate', presentacionId: 'min-tomate-u', cantidad: 0.3 }, 'peso')).toHaveLength(2)
  })

  test('alinearCotizacion empareja cada línea con su resultado o su error', () => {
    const vendido = e.negocios.celulares.seriales.find(s => s.estado === 'vendido')!
    const lineas = [
      { clave: 'a', productoId: 'acc-vidrio', presentacionId: 'acc-vidrio-u', cantidad: 1 },
      { clave: 'b', productoId: vendido.productoId, presentacionId: `${vendido.productoId}-u`, cantidad: 1, imei: vendido.imei },
      { clave: 'c', productoId: 'acc-cable1m', presentacionId: 'acc-cable1m-u', cantidad: 1 },
    ]
    const filas = alinearCotizacion(lineas, cotizar(e.negocios.celulares, lineas, hoy))
    expect(filas.map(f => [f.linea.clave, f.venta?.total ?? null, f.error ?? null])).toEqual([
      ['a', 25000, null],
      ['b', null, expect.stringMatching(/ya se vendió/)],
      ['c', 39000, null],
    ])
  })

  test('agruparImei 2-6-6-1', () => {
    expect(agruparImei('352099001761481')).toBe('35 209900 176148 1')
  })

  test('parsearPesos acepta 50000, 50.000 y $ 50.000', () => {
    expect(parsearPesos('50000')).toBe(50000)
    expect(parsearPesos('50.000')).toBe(50000)
    expect(parsearPesos('$ 50.000')).toBe(50000)
    expect(parsearPesos('')).toBe(0)
    expect(parsearPesos('abc')).toBe(0)
  })
})
