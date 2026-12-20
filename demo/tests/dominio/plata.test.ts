import { describe, expect, test } from 'vitest'
import { calcularCambio, desglosarIva, formatearPesos, totalLinea } from '@/dominio/plata'

describe('plata', () => {
  test('formatearPesos', () => {
    expect(formatearPesos(1250000)).toBe('$ 1.250.000')
    expect(formatearPesos(0)).toBe('$ 0')
  })
  test('desglosarIva redondea la base y el IVA completa el precio', () => {
    expect(desglosarIva(119000, 19)).toEqual({ base: 100000, iva: 19000 })
    expect(desglosarIva(10000, 19)).toEqual({ base: 8403, iva: 1597 })
    expect(desglosarIva(5000, 0)).toEqual({ base: 5000, iva: 0 })
  })
  test('totalLinea redondea al peso', () => {
    expect(totalLinea(6900, 0.75)).toBe(5175)
    expect(totalLinea(3333, 3)).toBe(9999)
  })
  test('calcularCambio', () => {
    expect(calcularCambio(50000, [{ medio: 'efectivo', monto: 100000 }])).toEqual({ faltan: 0, vueltas: 50000 })
    expect(calcularCambio(50000, [{ medio: 'tarjeta', monto: 30000 }])).toEqual({ faltan: 20000, vueltas: 0 })
  })
})
