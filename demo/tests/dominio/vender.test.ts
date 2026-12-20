import { beforeEach, describe, expect, test } from 'vitest'
import { crearEstadoInicial } from '@/dominio/semillas'
import { buscarParaVender, cotizar, parsearCantidad } from '@/dominio/vender'
import type { EstadoDemo } from '@/dominio/tipos'

const hoy = new Date('2026-12-20T15:00:00-05:00')
let e: EstadoDemo
beforeEach(() => { e = crearEstadoInicial(hoy) })

describe('cotizar', () => {
  test('IMEI vendido se frena con fecha', () => {
    const c = e.negocios.celulares
    const vendido = c.seriales.find(u => u.estado === 'vendido')!
    const r = cotizar(c, [{ productoId: vendido.productoId, presentacionId: `${vendido.productoId}-u`, cantidad: 1, imei: vendido.imei }], hoy)
    expect(r.errores[0].mensaje).toMatch(/^Este IMEI ya se vendió el \d{2}\/\d{2}\/\d{4}$/)
    expect(r.errores[0].mensaje).toBe('Este IMEI ya se vendió el 18/12/2026')
  })

  test('mismo IMEI dos veces en el carrito', () => {
    const c = e.negocios.celulares
    const u = c.seriales.find(s => s.estado === 'en_stock')!
    const linea = { productoId: u.productoId, presentacionId: `${u.productoId}-u`, cantidad: 1, imei: u.imei }
    const r = cotizar(c, [linea, linea], hoy)
    expect(r.errores).toEqual([{ indice: 1, mensaje: 'Este IMEI ya está en el carrito' }])
  })

  test('serial sin IMEI no se puede vender', () => {
    const r = cotizar(e.negocios.celulares, [{ productoId: 'cel-ip15', presentacionId: 'cel-ip15-u', cantidad: 1 }], hoy)
    expect(r.errores[0].mensaje).toBe('Escanea el IMEI del equipo')
  })

  test('caja de 12 descuenta 12 del stock disponible', () => {
    const l = e.negocios.licoreria
    l.stock['lic-ron'] = 20
    const caja = l.productos.find(p => p.id === 'lic-ron')!.presentaciones.find(p => p.factor === 12)!
    expect(cotizar(l, [{ productoId: 'lic-ron', presentacionId: caja.id, cantidad: 1 }], hoy).errores).toEqual([])
    expect(cotizar(l, [{ productoId: 'lic-ron', presentacionId: caja.id, cantidad: 2 }], hoy).errores)
      .toEqual([{ indice: 0, mensaje: 'Solo quedan 20 unidades' }])
  })

  test('stock se suma entre líneas del mismo producto', () => {
    const l = e.negocios.licoreria
    l.stock['lic-ron'] = 13
    const r = cotizar(l, [
      { productoId: 'lic-ron', presentacionId: 'lic-ron-p1', cantidad: 1 },
      { productoId: 'lic-ron', presentacionId: 'lic-ron-u', cantidad: 2 },
    ], hoy)
    expect(r.errores).toEqual([{ indice: 1, mensaje: 'Solo quedan 13 unidades' }])
  })

  test('producto por peso', () => {
    const m = e.negocios.minimercado
    const p = m.productos.find(x => x.id === 'min-aguacate')!
    const r = cotizar(m, [{ productoId: p.id, presentacionId: p.presentaciones[0].id, cantidad: 0.75 }], hoy)
    expect(r.lineas[0].total).toBe(5175)
    expect(r.total).toBe(5175)
  })

  test('peso sin stock suficiente habla en kg', () => {
    const m = e.negocios.minimercado
    m.stock['min-aguacate'] = 0.5
    const r = cotizar(m, [{ productoId: 'min-aguacate', presentacionId: 'min-aguacate-u', cantidad: 0.75 }], hoy)
    expect(r.errores[0].mensaje).toBe('Solo quedan 0,5 kg')
  })

  test('sin_inventario no valida stock', () => {
    const r = cotizar(e.negocios.discoteca, [{ productoId: 'dis-cover', presentacionId: 'dis-cover-u', cantidad: 500 }], hoy)
    expect(r.errores).toEqual([])
    expect(r.total).toBe(10000000)
  })

  test('serial agrega garantiaHasta = hoy + garantiaMeses', () => {
    const c = e.negocios.celulares
    const u = c.seriales.find(s => s.estado === 'en_stock')!
    const r = cotizar(c, [{ productoId: u.productoId, presentacionId: `${u.productoId}-u`, cantidad: 1, imei: u.imei }], hoy)
    expect(r.lineas[0].garantiaHasta!.slice(0, 10)).toBe('2027-12-20')
  })

  test('cada línea trae base e IVA', () => {
    const c = e.negocios.celulares
    const r = cotizar(c, [{ productoId: 'acc-cargador20', presentacionId: 'acc-cargador20-u', cantidad: 2 }], hoy)
    expect(r.lineas[0]).toMatchObject({ precioUnitario: 69000, total: 138000, base: 115966, iva: 22034, tarifaIva: 19, nombre: 'Cargador USB-C 20 W' })
  })

  test('producto inexistente', () => {
    const r = cotizar(e.negocios.celulares, [{ productoId: 'nada', presentacionId: 'nada-u', cantidad: 1 }], hoy)
    expect(r.errores[0].mensaje).toBe('Producto no encontrado')
  })

  test('cantidad cero o negativa', () => {
    const r = cotizar(e.negocios.minimercado, [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 0 }], hoy)
    expect(r.errores[0].mensaje).toBe('La cantidad debe ser mayor que cero')
  })
})

describe('parsearCantidad', () => {
  test('acepta coma y punto', () => {
    expect(parsearCantidad('0,75')).toBe(0.75)
    expect(parsearCantidad('0.75')).toBe(0.75)
    expect(parsearCantidad(' 2 ')).toBe(2)
  })
  test('rechaza lo que no es número positivo', () => {
    expect(parsearCantidad('abc')).toBeNull()
    expect(parsearCantidad('-1')).toBeNull()
    expect(parsearCantidad('0')).toBeNull()
    expect(parsearCantidad('')).toBeNull()
  })
})

describe('buscarParaVender', () => {
  test('código de barras exacto', () => {
    const r = buscarParaVender(e.negocios.minimercado, '7707000000011')
    expect(r).toEqual([{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', etiqueta: 'Arroz blanco 1 kg' }])
  })
  test('IMEI con espacios devuelve el equipo con su IMEI', () => {
    const c = e.negocios.celulares
    const u = c.seriales.find(s => s.estado === 'en_stock')!
    const conEspacios = `${u.imei.slice(0, 2)} ${u.imei.slice(2, 8)} ${u.imei.slice(8, 14)} ${u.imei.slice(14)}`
    const r = buscarParaVender(c, conEspacios)
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ productoId: u.productoId, imei: u.imei })
  })
  test('IMEI vendido también se encuentra (el error lo da cotizar)', () => {
    const c = e.negocios.celulares
    const v = c.seriales.find(s => s.estado === 'vendido')!
    expect(buscarParaVender(c, v.imei)[0].imei).toBe(v.imei)
  })
  test('buscar ignora tildes y mayúsculas', () => {
    const r = buscarParaVender(e.negocios.minimercado, 'cafe')
    expect(r.map(x => x.etiqueta)).toContain('Café molido 250 g')
    expect(buscarParaVender(e.negocios.minimercado, 'FRIJOL')[0].etiqueta).toBe('Fríjol rojo 500 g')
  })
  test('máximo 8 resultados y vacío con texto vacío', () => {
    expect(buscarParaVender(e.negocios.minimercado, 'a').length).toBeLessThanOrEqual(8)
    expect(buscarParaVender(e.negocios.minimercado, '  ')).toEqual([])
  })
})
