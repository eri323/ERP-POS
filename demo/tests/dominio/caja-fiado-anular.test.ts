import { beforeEach, describe, expect, test } from 'vitest'
import { anularVenta } from '@/dominio/anular'
import { abrirCaja, cerrarCaja, moverCaja, resumenCaja } from '@/dominio/caja'
import { abonar, debeDesde, saldoDe } from '@/dominio/fiado'
import { cambiarModulo } from '@/dominio/modulos'
import { crearEstadoInicial } from '@/dominio/semillas'
import { resumenDelDia } from '@/dominio/tablero'
import type { EstadoDemo, EstadoNegocio, Pago } from '@/dominio/tipos'
import { registrarVenta } from '@/dominio/vender'

const ahora = new Date('2026-12-20T15:00:00-05:00')
let e: EstadoDemo
let m: EstadoNegocio
beforeEach(() => { e = crearEstadoInicial(ahora); m = e.negocios.minimercado })

const arroz = (cantidad: number) => ({ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad })
const vender = (id: string, cantidad: number, pagos: Pago[], clienteId?: string) =>
  registrarVenta(e, 'minimercado', { id, lineas: [arroz(cantidad)], pagos, clienteId }, ahora)
const cliente = (id: string) => m.clientes.find(c => c.id === id)!

describe('caja', () => {
  test('lo esperado es base + efectivo sin vueltas + entradas − salidas; tarjeta no cuenta', () => {
    vender('a', 1, [{ medio: 'efectivo', monto: 50000 }]) // 4.900
    vender('b', 2, [{ medio: 'tarjeta', monto: 9800 }])
    moverCaja(m, 'entra', 20000, 'Sencillo', ahora)
    moverCaja(m, 'sale', 30000, 'Domicilio', ahora)
    const r = resumenCaja(m, m.caja.turno!)
    expect(r).toMatchObject({ ventasEfectivo: 4900, entradas: 20000, salidas: 30000, esperado: 194900, numeroVentas: 2 })
    expect(r.otrosMedios).toEqual([{ medio: 'tarjeta', monto: 9800 }])
  })

  test('no se puede sacar más de lo que hay ni mover sin motivo', () => {
    expect(() => moverCaja(m, 'sale', 200001, 'Proveedor', ahora)).toThrow('En la caja solo hay $ 200.000')
    expect(() => moverCaja(m, 'sale', 1000, '  ', ahora)).toThrow('Escribe el motivo')
  })

  test('cerrar guarda la diferencia, frena las ventas y el turno siguiente arranca limpio', () => {
    vender('a', 1, [{ medio: 'efectivo', monto: 4900 }])
    expect(cerrarCaja(m, 204000, ahora)).toMatchObject({ esperado: 204900, contado: 204000, diferencia: -900 })
    expect(() => vender('b', 1, [{ medio: 'efectivo', monto: 4900 }])).toThrow('La caja está cerrada')
    const t = abrirCaja(m, 100000, ahora)
    expect(t.numero).toBe(2)
    expect(resumenCaja(m, t).esperado).toBe(100000)
  })

  test('no se cierra con mesas abiertas', () => {
    const d = e.negocios.discoteca
    d.mesas[0].cuenta = [{ productoId: 'dis-mojito', presentacionId: 'dis-mojito-u', cantidad: 1 }]
    expect(() => cerrarCaja(d, 200000, ahora)).toThrow('Hay mesas con cuenta abierta')
  })
})

describe('fiado', () => {
  test('vender fiado sube la deuda y no toca la caja', () => {
    vender('f', 2, [{ medio: 'fiado', monto: 9800 }], 'cli-hector')
    expect(saldoDe(cliente('cli-hector'))).toBe(37700)
    expect(resumenCaja(m, m.caja.turno!).esperado).toBe(200000)
  })

  test('pide cliente, respeta el cupo y exige el módulo prendido', () => {
    expect(() => vender('f', 1, [{ medio: 'fiado', monto: 4900 }])).toThrow('Elige a quién')
    expect(() => vender('f', 5, [{ medio: 'fiado', monto: 24500 }], 'cli-jairo')).toThrow('A Jairo Pinto solo le quedan $ 20.000 de cupo')
    cambiarModulo(m, 'minimercado', 'fiado', false)
    expect(() => vender('f', 1, [{ medio: 'fiado', monto: 4900 }], 'cli-luz')).toThrow('no tiene prendido el fiado')
    expect(m.ventas).toHaveLength(0)
  })

  test('el abono en efectivo entra a la caja; no puede pasar de la deuda', () => {
    abonar(m, 'cli-jairo', 88400, 'efectivo', ahora)
    expect(saldoDe(cliente('cli-jairo'))).toBe(41600)
    expect(resumenCaja(m, m.caja.turno!).entradas).toBe(88400)
    abonar(m, 'cli-jairo', 1600, 'transferencia', ahora)
    expect(resumenCaja(m, m.caja.turno!).entradas).toBe(88400)
    expect(() => abonar(m, 'cli-jairo', 40001, 'efectivo', ahora)).toThrow('Jairo Pinto debe $ 40.000')
  })

  test('debeDesde salta las compras ya cubiertas por abonos', () => {
    const j = cliente('cli-jairo')
    const segunda = j.movimientos[1].en
    expect(debeDesde(j)).toBe(j.movimientos[0].en)
    abonar(m, 'cli-jairo', 88400, 'efectivo', ahora)
    expect(debeDesde(j)).toBe(segunda)
    expect(debeDesde(cliente('cli-luz'))).toBeNull()
  })
})

describe('anular', () => {
  test('devuelve inventario, caja, resumen y fiado, y la venta queda con motivo', () => {
    vender('a', 3, [{ medio: 'efectivo', monto: 4700 }, { medio: 'fiado', monto: 10000 }], 'cli-luz')
    const v = anularVenta(m, 'a', 'Se equivocó de producto', ahora)
    expect(v.anulada?.motivo).toBe('Se equivocó de producto')
    expect(m.stock['min-arroz']).toBe(80)
    expect(resumenCaja(m, m.caja.turno!).esperado).toBe(200000)
    expect(resumenDelDia(m, ahora)).toMatchObject({ totalVendido: 0, numeroVentas: 0 })
    expect(saldoDe(cliente('cli-luz'))).toBe(0)
    expect(m.ventas).toHaveLength(1)
    expect(() => anularVenta(m, 'a', 'otra vez', ahora)).toThrow('ya está anulada')
  })

  test('un IMEI anulado se puede volver a vender', () => {
    const c = e.negocios.celulares
    const u = c.seriales.find(s => s.estado === 'en_stock')!
    const entrada = { lineas: [{ productoId: u.productoId, presentacionId: `${u.productoId}-u`, cantidad: 1, imei: u.imei }], pagos: [{ medio: 'efectivo' as const, monto: 9_000_000 }] }
    registrarVenta(e, 'celulares', { id: 'x', ...entrada }, ahora)
    anularVenta(c, 'x', 'Cliente se arrepintió', ahora)
    expect(registrarVenta(e, 'celulares', { id: 'y', ...entrada }, ahora).numero).toBe(3)
  })

  test('frena sin motivo, con factura o de un turno cerrado', () => {
    const v = vender('a', 1, [{ medio: 'efectivo', monto: 4900 }])
    expect(() => anularVenta(m, 'a', ' ', ahora)).toThrow('Escribe por qué')
    v.factura = { numero: 'SIM', cufe: '', qrUrl: '', urlPublica: '', emitidaEn: '', simulada: true }
    expect(() => anularVenta(m, 'a', 'x', ahora)).toThrow('nota crédito')
    delete v.factura
    cerrarCaja(m, 204900, ahora)
    abrirCaja(m, 0, ahora)
    expect(() => anularVenta(m, 'a', 'x', ahora)).toThrow('turno de caja que ya se cerró')
  })
})

test('un módulo que no aplica al negocio no se prende', () => {
  expect(() => cambiarModulo(e.negocios.discoteca, 'discoteca', 'retoma', true)).toThrow('no aplica')
})
