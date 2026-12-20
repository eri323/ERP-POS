import { beforeEach, describe, expect, test } from 'vitest'
import { leerEstado, mutar, reiniciar } from '@/servidor/almacen'
import { registrarVenta } from '@/dominio/vender'
import { ErrorDemo } from '@/dominio/tipos'

const ahora = new Date('2026-12-20T15:00:00-05:00')
beforeEach(() => reiniciar())

describe('almacen', () => {
  test('mutar exitoso sube la versión', () => {
    const v = leerEstado().version
    mutar(e => { e.negocios.minimercado.stock['min-arroz'] = 1 })
    expect(leerEstado().version).toBe(v + 1)
    expect(leerEstado().negocios.minimercado.stock['min-arroz']).toBe(1)
  })

  test('mutar que lanza no cambia nada', () => {
    const antes = leerEstado()
    expect(() => mutar(e => { e.negocios.minimercado.stock['min-arroz'] = 0; throw new ErrorDemo('x') })).toThrow('x')
    expect(leerEstado().version).toBe(antes.version)
    expect(leerEstado().negocios.minimercado.stock['min-arroz']).toBe(80)
  })

  test('mismo IMEI desde dos ventas distintas', () => {
    const u = leerEstado().negocios.celulares.seriales.find(s => s.estado === 'en_stock')!
    const linea = { productoId: u.productoId, presentacionId: `${u.productoId}-u`, cantidad: 1, imei: u.imei }
    const pago = [{ medio: 'efectivo' as const, monto: 9_000_000 }]
    mutar(e => registrarVenta(e, 'celulares', { id: 'A', lineas: [linea], pagos: pago }, ahora))
    expect(() => mutar(e => registrarVenta(e, 'celulares', { id: 'B', lineas: [linea], pagos: pago }, ahora))).toThrow(/ya se vendió/)
    expect(leerEstado().negocios.celulares.ventas.filter(v => v.id === 'B')).toHaveLength(0)
  })

  test('reiniciar sube la versión y vuelve al estado sembrado', () => {
    mutar(e => { e.negocios.minimercado.stock['min-arroz'] = 1 })
    const antes = leerEstado().version
    reiniciar()
    expect(leerEstado().version).toBe(antes + 1)
    expect(leerEstado().negocios.minimercado.stock['min-arroz']).toBe(80)
  })
})
