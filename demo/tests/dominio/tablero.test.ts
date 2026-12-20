import { describe, expect, test } from 'vitest'
import { crearEstadoInicial } from '@/dominio/semillas'
import { registrarVenta } from '@/dominio/vender'
import { resumenDelDia } from '@/dominio/tablero'

describe('resumenDelDia', () => {
  const hoy = new Date('2026-12-20T15:00:00-05:00')

  test('solo cuenta ventas de hoy (hora de Colombia)', () => {
    const e = crearEstadoInicial(hoy) // trae una venta de hace 2 días
    registrarVenta(e, 'celulares', { id: 'h', lineas: [{ productoId: 'acc-vidrio', presentacionId: 'acc-vidrio-u', cantidad: 3 }], pagos: [{ medio: 'efectivo', monto: 75000 }] }, hoy)
    const r = resumenDelDia(e.negocios.celulares, hoy)
    expect(r.totalVendido).toBe(75000)
    expect(r.numeroVentas).toBe(1)
    expect(r.top).toEqual([{ nombre: 'Vidrio templado 9H', unidades: 3 }])
  })

  test('top máximo 5, ordenado por unidades; cajas cuentan unidades base', () => {
    const e = crearEstadoInicial(hoy)
    const lineas = ['lic-hielo', 'lic-soda', 'lic-limon', 'lic-cerveza-neg', 'lic-aguardiente-ss', 'lic-vino-tinto'].map((id, i) => ({ productoId: id, presentacionId: `${id}-u`, cantidad: i + 1 }))
    lineas.push({ productoId: 'lic-cerveza', presentacionId: 'lic-cerveza-p2', cantidad: 1 })
    registrarVenta(e, 'licoreria', { id: 't', lineas, pagos: [{ medio: 'efectivo', monto: 10_000_000 }] }, hoy)
    const r = resumenDelDia(e.negocios.licoreria, hoy)
    expect(r.top).toHaveLength(5)
    expect(r.top[0]).toEqual({ nombre: 'Cerveza lager lata 330 ml', unidades: 24 })
  })

  test('bajos: stock por debajo del mínimo; seriales cuentan IMEI en stock', () => {
    const e = crearEstadoInicial(hoy)
    const r = resumenDelDia(e.negocios.licoreria, hoy)
    expect(r.bajos.map(b => b.productoId).sort()).toEqual(['lic-vodka', 'lic-whisky'])
    expect(r.bajos.find(b => b.productoId === 'lic-vodka')).toEqual({ productoId: 'lic-vodka', nombre: 'Vodka 750 ml', stock: 2, minimo: 5 })
    const c = resumenDelDia(e.negocios.celulares, hoy)
    expect(c.bajos.some(b => b.productoId === 'acc-power')).toBe(true)
    expect(c.bajos.some(b => b.productoId.startsWith('cel-'))).toBe(false)
  })
})
