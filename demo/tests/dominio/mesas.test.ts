import { beforeEach, describe, expect, test } from 'vitest'
import { crearEstadoInicial } from '@/dominio/semillas'
import { agregarACuenta, quitarDeCuenta } from '@/dominio/mesas'
import { registrarVenta } from '@/dominio/vender'
import { ErrorDemo, type EstadoDemo } from '@/dominio/tipos'

const ahora = new Date('2026-12-20T23:00:00-05:00')
const luego = new Date('2026-12-21T00:30:00-05:00')
let e: EstadoDemo
beforeEach(() => { e = crearEstadoInicial(ahora) })

const tequila = (cantidad: number) => ({ productoId: 'dis-tequila', presentacionId: 'dis-tequila-u', cantidad })
const cover = (cantidad: number) => ({ productoId: 'dis-cover', presentacionId: 'dis-cover-u', cantidad })

describe('cuentas por mesa', () => {
  test('la primera línea abre la mesa; las siguientes no cambian la hora de apertura', () => {
    agregarACuenta(e, 'mesa-3', tequila(1), ahora)
    const m = agregarACuenta(e, 'mesa-3', cover(4), luego)
    expect(m.abiertaEn).toBe(ahora.toISOString())
    expect(m.cuenta).toHaveLength(2)
  })

  test('el mismo producto suma en la misma línea', () => {
    agregarACuenta(e, 'mesa-3', cover(2), ahora)
    const m = agregarACuenta(e, 'mesa-3', cover(3), luego)
    expect(m.cuenta).toEqual([cover(5)])
  })

  test('no aparta stock, pero falla si la cuenta pide más de lo que hay', () => {
    agregarACuenta(e, 'mesa-3', tequila(2), ahora)
    expect(e.negocios.discoteca.stock['dis-tequila']).toBe(3)
    expect(() => agregarACuenta(e, 'mesa-3', tequila(2), luego)).toThrow(new ErrorDemo('Solo quedan 3 unidades'))
    expect(e.negocios.discoteca.mesas.find(m => m.id === 'mesa-3')!.cuenta).toEqual([tequila(2)])
  })

  test('el Cover no valida stock', () => {
    expect(agregarACuenta(e, 'mesa-1', cover(500), ahora).cuenta).toEqual([cover(500)])
  })

  test('mesa inexistente', () => {
    expect(() => agregarACuenta(e, 'mesa-99', cover(1), ahora)).toThrow(new ErrorDemo('Mesa no encontrada'))
  })

  test('quitar la última línea libera la mesa', () => {
    agregarACuenta(e, 'mesa-2', cover(1), ahora)
    agregarACuenta(e, 'mesa-2', tequila(1), ahora)
    expect(quitarDeCuenta(e, 'mesa-2', 0).cuenta).toEqual([tequila(1)])
    const m = quitarDeCuenta(e, 'mesa-2', 0)
    expect(m.cuenta).toEqual([])
    expect(m.abiertaEn).toBeUndefined()
    expect(() => quitarDeCuenta(e, 'mesa-2', 0)).toThrow(new ErrorDemo('Esa línea no existe'))
  })

  test('cerrar la cuenta descuenta el stock y libera la mesa', () => {
    const m = agregarACuenta(e, 'mesa-3', tequila(2), ahora)
    agregarACuenta(e, 'mesa-3', cover(2), ahora)
    registrarVenta(e, 'discoteca', { id: 'c1', mesaId: 'mesa-3', lineas: m.cuenta, pagos: [{ medio: 'tarjeta', monto: 680000 }] }, luego)
    expect(e.negocios.discoteca.stock['dis-tequila']).toBe(1)
    const libre = e.negocios.discoteca.mesas.find(x => x.id === 'mesa-3')!
    expect(libre.cuenta).toEqual([])
    expect(libre.abiertaEn).toBeUndefined()
  })
})
