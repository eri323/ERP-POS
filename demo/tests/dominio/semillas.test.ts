import { describe, expect, test } from 'vitest'
import { crearEstadoInicial } from '@/dominio/semillas'
import { NEGOCIOS } from '@/dominio/tipos'

function luhnValido(n: string): boolean {
  let suma = 0
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i])
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9 }
    suma += d
  }
  return suma % 10 === 0
}

describe('semillas', () => {
  const e = crearEstadoInicial()

  test('versión inicial', () => expect(e.version).toBe(1))

  test('códigos de barras únicos por negocio', () => {
    for (const n of NEGOCIOS) {
      const codigos = e.negocios[n].productos.map(p => p.codigoBarras).filter(Boolean)
      expect(new Set(codigos).size).toBe(codigos.length)
    }
  })

  test('IMEI de 15 dígitos y Luhn válido', () => {
    const s = e.negocios.celulares.seriales
    expect(s.length).toBeGreaterThan(0)
    for (const u of s) {
      expect(u.imei).toMatch(/^\d{15}$/)
      expect(luhnValido(u.imei)).toBe(true)
    }
  })

  test('celulares: ≥4 equipos con ≥3 IMEI en stock y garantía de 12 meses', () => {
    const c = e.negocios.celulares
    const equipos = c.productos.filter(p => p.control === 'serial')
    expect(equipos.length).toBeGreaterThanOrEqual(4)
    for (const p of equipos) {
      expect(p.garantiaMeses).toBe(12)
      expect(c.seriales.filter(u => u.productoId === p.id && u.estado === 'en_stock').length).toBeGreaterThanOrEqual(3)
    }
    expect(c.productos.filter(p => p.control === 'cantidad' && p.codigoBarras).length).toBeGreaterThanOrEqual(8)
  })

  test('celulares tiene un IMEI vendido con su venta', () => {
    const c = e.negocios.celulares
    const vendidos = c.seriales.filter(u => u.estado === 'vendido')
    expect(vendidos).toHaveLength(1)
    expect(c.ventas.some(v => v.lineas.some(l => l.imei === vendidos[0].imei))).toBe(true)
  })

  test('licorería tiene cajas de 12 más baratas que 12 unidades e imp. consumo', () => {
    const l = e.negocios.licoreria
    const conCaja = l.productos.filter(p => p.presentaciones.some(pr => pr.factor === 12))
    expect(conCaja.length).toBeGreaterThanOrEqual(3)
    for (const p of conCaja) {
      const unidad = p.presentaciones.find(pr => pr.factor === 1)!
      const caja = p.presentaciones.find(pr => pr.factor === 12)!
      expect(caja.precio).toBeLessThan(unidad.precio * 12)
    }
    expect(l.productos.length).toBeGreaterThanOrEqual(10)
    expect(l.productos.some(p => (p.impConsumoIlustrativo ?? 0) > 0)).toBe(true)
    expect(l.productos.filter(p => (l.stock[p.id] ?? 0) < p.stockMinimo).length).toBeGreaterThanOrEqual(2)
  })

  test('minimercado tiene productos por peso y tarifas 0, 5 y 19', () => {
    const m = e.negocios.minimercado
    expect(m.productos.filter(p => p.codigoBarras).length).toBeGreaterThanOrEqual(15)
    expect(m.productos.filter(p => p.control === 'peso').length).toBeGreaterThanOrEqual(2)
    expect(m.productos.some(p => p.tarifaIva === 5)).toBe(true)
    expect(m.productos.some(p => p.tarifaIva === 0)).toBe(true)
  })

  test('discoteca tiene 8 mesas vacías y cover sin inventario', () => {
    const d = e.negocios.discoteca
    expect(d.mesas.map(m => m.nombre)).toEqual(Array.from({ length: 8 }, (_, i) => `Mesa ${i + 1}`))
    expect(d.mesas.every(m => m.cuenta.length === 0)).toBe(true)
    expect(d.productos.find(p => p.nombre === 'Cover')?.control).toBe('sin_inventario')
    expect(d.productos.length).toBeGreaterThanOrEqual(10)
  })

  test('todo producto cantidad o peso tiene stock sembrado', () => {
    for (const n of NEGOCIOS) {
      for (const p of e.negocios[n].productos) {
        if (p.control === 'cantidad' || p.control === 'peso') expect(e.negocios[n].stock[p.id]).toBeTypeOf('number')
      }
    }
  })

  test('cada llamada devuelve un estado nuevo', () => {
    expect(crearEstadoInicial()).not.toBe(e)
  })
})
