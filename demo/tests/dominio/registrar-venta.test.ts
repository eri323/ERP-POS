import { beforeEach, describe, expect, test } from 'vitest'
import { crearEstadoInicial } from '@/dominio/semillas'
import { marcarFacturada, registrarVenta } from '@/dominio/vender'
import type { EstadoDemo, FacturaEmitida } from '@/dominio/tipos'

const ahora = new Date('2026-12-20T15:00:00-05:00')
let e: EstadoDemo
beforeEach(() => { e = crearEstadoInicial(ahora) })

function equipoEnStock() {
  const u = e.negocios.celulares.seriales.find(s => s.estado === 'en_stock')!
  return { productoId: u.productoId, presentacionId: `${u.productoId}-u`, cantidad: 1, imei: u.imei }
}

describe('registrarVenta', () => {
  test('descuenta stock y marca el serial vendido', () => {
    const equipo = equipoEnStock()
    const antes = e.negocios.celulares.stock['acc-vidrio']
    const v = registrarVenta(e, 'celulares', {
      id: 'v1',
      lineas: [equipo, { productoId: 'acc-vidrio', presentacionId: 'acc-vidrio-u', cantidad: 2 }],
      pagos: [{ medio: 'efectivo', monto: 5_000_000 }],
    }, ahora)
    expect(e.negocios.celulares.stock['acc-vidrio']).toBe(antes - 2)
    const u = e.negocios.celulares.seriales.find(s => s.imei === equipo.imei)!
    expect(u.estado).toBe('vendido')
    expect(u.vendidaEn).toBe(ahora.toISOString())
    expect(v.vueltas).toBe(5_000_000 - v.total)
  })

  test('caja de 12 descuenta 12 unidades', () => {
    const antes = e.negocios.licoreria.stock['lic-ron']
    registrarVenta(e, 'licoreria', { id: 'v1', lineas: [{ productoId: 'lic-ron', presentacionId: 'lic-ron-p1', cantidad: 1 }], pagos: [{ medio: 'efectivo', monto: 888000 }] }, ahora)
    expect(e.negocios.licoreria.stock['lic-ron']).toBe(antes - 12)
  })

  test('mismo id dos veces → una sola venta', () => {
    const entrada = { id: 'v-dup', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }], pagos: [{ medio: 'efectivo' as const, monto: 4900 }] }
    const v1 = registrarVenta(e, 'minimercado', entrada, ahora)
    const v2 = registrarVenta(e, 'minimercado', entrada, ahora)
    expect(v2).toBe(v1)
    expect(e.negocios.minimercado.ventas.filter(v => v.id === 'v-dup')).toHaveLength(1)
    expect(e.negocios.minimercado.stock['min-arroz']).toBe(79)
  })

  test('pago insuficiente', () => {
    expect(() => registrarVenta(e, 'minimercado', { id: 'v1', lineas: [{ productoId: 'min-huevos', presentacionId: 'min-huevos-u', cantidad: 2 }], pagos: [{ medio: 'tarjeta', monto: 15800 }] }, ahora))
      .toThrow('Faltan $ 20.000')
  })

  test('vueltas con tarjeta no se permiten', () => {
    expect(() => registrarVenta(e, 'minimercado', { id: 'v1', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }], pagos: [{ medio: 'tarjeta', monto: 10000 }] }, ahora))
      .toThrow('Las vueltas solo pueden salir del efectivo')
  })

  test('retoma fuera de celulares falla', () => {
    expect(() => registrarVenta(e, 'minimercado', { id: 'v1', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }], pagos: [{ medio: 'retoma', monto: 4900 }] }, ahora))
      .toThrow('Este negocio no tiene prendida la retoma')
  })

  test('carrito vacío falla', () => {
    expect(() => registrarVenta(e, 'minimercado', { id: 'v1', lineas: [], pagos: [] }, ahora)).toThrow('El carrito está vacío')
  })

  test('error de cotización se lanza con su mensaje', () => {
    const vendido = e.negocios.celulares.seriales.find(s => s.estado === 'vendido')!
    expect(() => registrarVenta(e, 'celulares', { id: 'v1', lineas: [{ productoId: vendido.productoId, presentacionId: `${vendido.productoId}-u`, cantidad: 1, imei: vendido.imei }], pagos: [{ medio: 'efectivo', monto: 9_000_000 }] }, ahora))
      .toThrow(/ya se vendió/)
  })

  test('consecutivo por negocio', () => {
    const arroz = { productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }
    const a = registrarVenta(e, 'minimercado', { id: 'a', lineas: [arroz], pagos: [{ medio: 'efectivo', monto: 4900 }] }, ahora)
    const b = registrarVenta(e, 'minimercado', { id: 'b', lineas: [arroz], pagos: [{ medio: 'efectivo', monto: 4900 }] }, ahora)
    expect([a.numero, b.numero]).toEqual([1, 2])
    // celulares ya trae una venta sembrada (número 1)
    const c = registrarVenta(e, 'celulares', { id: 'c', lineas: [{ productoId: 'acc-vidrio', presentacionId: 'acc-vidrio-u', cantidad: 1 }], pagos: [{ medio: 'efectivo', monto: 25000 }] }, ahora)
    expect(c.numero).toBe(2)
  })

  test('cerrar la cuenta de una mesa la deja libre', () => {
    const mesa = e.negocios.discoteca.mesas[2]
    mesa.cuenta = [{ productoId: 'dis-cerveza', presentacionId: 'dis-cerveza-u', cantidad: 2 }]
    mesa.abiertaEn = ahora.toISOString()
    const v = registrarVenta(e, 'discoteca', { id: 'm', lineas: mesa.cuenta, pagos: [{ medio: 'tarjeta', monto: 18000 }], mesaId: mesa.id }, ahora)
    expect(v.mesaId).toBe(mesa.id)
    expect(e.negocios.discoteca.mesas[2].cuenta).toEqual([])
    expect(e.negocios.discoteca.mesas[2].abiertaEn).toBeUndefined()
  })
})

describe('marcarFacturada', () => {
  test('guarda la factura en la venta y como ultimaFactura', () => {
    registrarVenta(e, 'minimercado', { id: 'v1', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }], pagos: [{ medio: 'efectivo', monto: 4900 }] }, ahora)
    const f: FacturaEmitida = { numero: 'SETP990000001', cufe: 'abc', qrUrl: 'q', urlPublica: 'u', emitidaEn: ahora.toISOString(), simulada: false }
    marcarFacturada(e, 'minimercado', 'v1', f)
    expect(e.negocios.minimercado.ventas[0].factura).toEqual(f)
    expect(e.ultimaFactura).toEqual(f)
  })
  test('venta inexistente', () => {
    expect(() => marcarFacturada(e, 'minimercado', 'nada', { numero: '', cufe: '', qrUrl: '', urlPublica: '', emitidaEn: '', simulada: true })).toThrow('Venta no encontrada')
  })
})
