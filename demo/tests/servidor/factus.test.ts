import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { crearEstadoInicial } from '@/dominio/semillas'
import { registrarVenta } from '@/dominio/vender'
import { construirPayload } from '@/servidor/factus/payload'
import { crearProveedorReal } from '@/servidor/factus/real'
import { crearProveedorSimulado } from '@/servidor/factus/simulado'
import { ErrorFactura } from '@/servidor/factus/proveedor'
import type { Venta } from '@/dominio/tipos'

const ahora = new Date('2026-12-20T15:00:00-05:00')

function ventaMinimercado(): Venta {
  const e = crearEstadoInicial(ahora)
  return registrarVenta(e, 'minimercado', {
    id: '3f2a9c1e-0000-4000-8000-000000000000',
    lineas: [
      { productoId: 'min-aceite', presentacionId: 'min-aceite-u', cantidad: 2 },   // 11.900 IVA 19
      { productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 },     // 4.900 IVA 0
      { productoId: 'min-aguacate', presentacionId: 'min-aguacate-u', cantidad: 0.75 },
    ],
    pagos: [{ medio: 'tarjeta', monto: 20000 }, { medio: 'efectivo', monto: 20000 }],
  }, ahora)
}

const config = { url: 'https://api-sandbox.factus.com.co', clientId: 'id', clientSecret: 'sec', usuario: 'u@x.co', clave: 'pw' }

function respuesta(status: number, cuerpo: unknown) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
}
const okToken = () => respuesta(200, { token_type: 'Bearer', expires_in: 3600, access_token: 'TOK', refresh_token: 'R' })
const okFactura = () => respuesta(201, { status: 'Created', data: { number: 'SETP990000550', cufe: 'cufe123', is_validated: true, links: { qr: 'https://catalogo-vpfe.dian.gov.co/x', public_url: 'https://factus/p' } } })

describe('construirPayload', () => {
  const v = ventaMinimercado()
  const p = construirPayload(v) as any

  test('documento, referencia corta y un item por línea', () => {
    expect(p.document).toBe('01')
    expect(p.reference_code).toBe('MIN-1-3f2a9c1e')
    expect(p.items).toHaveLength(3)
    expect(p.numbering_range_id).toBeUndefined()
    expect((construirPayload(v, 389) as any).numbering_range_id).toBe(389)
  })

  test('consumidor final', () => {
    expect(p.customer).toEqual({ identification_document_code: '13', identification: '22222222222', names: 'Consumidor Final' })
  })

  test('price por unidad sin IVA, con 2 decimales, y taxes con la tarifa', () => {
    expect(p.items[0]).toMatchObject({ code_reference: 'min-aceite', name: 'Aceite vegetal 1 L', quantity: '2.00', price: '10000.00', unit_measure_code: '94', standard_code: '999', taxes: [{ code: '01', rate: '19.00' }] })
    expect(p.items[1]).toMatchObject({ price: '4900.00', taxes: [{ code: '01', rate: '0.00' }] })
    expect(p.items[2]).toMatchObject({ quantity: '0.75', price: '6900.00' })
  })

  test('pagos con códigos DIAN; el efectivo va neto de vueltas', () => {
    expect(v.total).toBe(23800 + 4900 + 5175)
    expect(p.payment_details).toEqual([
      { payment_form: '1', payment_method_code: '48', amount: '20000.00' },
      { payment_form: '1', payment_method_code: '10', amount: String(v.total - 20000) + '.00' },
    ])
  })

  test('licorería no incluye el impuesto al consumo', () => {
    const e = crearEstadoInicial(ahora)
    const vl = registrarVenta(e, 'licoreria', { id: 'abcdef12-x', lineas: [{ productoId: 'lic-aguardiente', presentacionId: 'lic-aguardiente-u', cantidad: 1 }], pagos: [{ medio: 'efectivo', monto: 52000 }] }, ahora)
    const pl = construirPayload(vl) as any
    expect(pl.items[0].taxes).toEqual([{ code: '01', rate: '19.00' }])
    expect(JSON.stringify(pl)).not.toMatch(/"04"|consumo/i)
  })
})

describe('proveedor real', () => {
  beforeEach(() => vi.useRealTimers())

  test('pide token una vez y lo reutiliza hasta que vence', async () => {
    const llamadas: string[] = []
    let reloj = 0
    const f = vi.fn(async (url: string) => { llamadas.push(url); return url.endsWith('/oauth/token') ? okToken() : okFactura() })
    const prov = crearProveedorReal(config, f as any, () => reloj)
    await prov.emitir(ventaMinimercado())
    await prov.emitir(ventaMinimercado())
    expect(llamadas.filter(u => u.endsWith('/oauth/token'))).toHaveLength(1)
    reloj = 3600_000
    await prov.emitir(ventaMinimercado())
    expect(llamadas.filter(u => u.endsWith('/oauth/token'))).toHaveLength(2)
    expect(llamadas.filter(u => u.endsWith('/v2/bills/validate'))).toHaveLength(3)
  })

  test('token en form-data y factura con Bearer', async () => {
    const f = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/oauth/token')) {
        const form = init.body as FormData
        expect(form.get('grant_type')).toBe('password')
        expect(form.get('username')).toBe('u@x.co')
        return okToken()
      }
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer TOK')
      return okFactura()
    })
    await crearProveedorReal(config, f as any).emitir(ventaMinimercado())
    expect(f).toHaveBeenCalledTimes(2)
  })

  test('mapea number, cufe, links.qr y links.public_url', async () => {
    const f = async (url: string) => url.endsWith('/oauth/token') ? okToken() : okFactura()
    const r = await crearProveedorReal(config, f as any, () => 0).emitir(ventaMinimercado())
    expect(r).toMatchObject({ numero: 'SETP990000550', cufe: 'cufe123', qrUrl: 'https://catalogo-vpfe.dian.gov.co/x', urlPublica: 'https://factus/p', simulada: false })
    expect(r.emitidaEn).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  test('respuesta que llega pero cuyo cuerpo nunca termina → corta a los 15 s', async () => {
    vi.useFakeTimers()
    const colgada = { ok: true, status: 201, json: () => new Promise(() => {}) } as unknown as Response
    const f = (url: string) => Promise.resolve(url.endsWith('/oauth/token') ? okToken() : colgada)
    const promesa = crearProveedorReal(config, f as any).emitir(ventaMinimercado())
    const esperado = expect(promesa).rejects.toThrow(new ErrorFactura('Factus no respondió a tiempo'))
    await vi.advanceTimersByTimeAsync(15_001)
    await esperado
    vi.useRealTimers()
  })

  test('los 15 s son para toda la factura, token incluido', async () => {
    vi.useFakeTimers()
    const f = (url: string, init: RequestInit) => url.endsWith('/oauth/token')
      ? new Promise<Response>(ok => setTimeout(() => ok(okToken()), 10_000))
      : new Promise<Response>((_, rechazar) => init.signal!.addEventListener('abort', () => rechazar(new DOMException('abort', 'AbortError'))))
    const promesa = crearProveedorReal(config, f as any).emitir(ventaMinimercado())
    const esperado = expect(promesa).rejects.toThrow(new ErrorFactura('Factus no respondió a tiempo'))
    await vi.advanceTimersByTimeAsync(15_001)
    await esperado
    vi.useRealTimers()
  })

  test('más de 15 s → ErrorFactura("Factus no respondió a tiempo")', async () => {
    vi.useFakeTimers()
    const f = (url: string, init: RequestInit) => url.endsWith('/oauth/token')
      ? Promise.resolve(okToken())
      : new Promise<Response>((_, rechazar) => init.signal!.addEventListener('abort', () => rechazar(new DOMException('abort', 'AbortError'))))
    const promesa = crearProveedorReal(config, f as any).emitir(ventaMinimercado())
    const esperado = expect(promesa).rejects.toThrow(new ErrorFactura('Factus no respondió a tiempo'))
    await vi.advanceTimersByTimeAsync(15_001)
    await esperado
    vi.useRealTimers()
  })

  test('4xx → ErrorFactura con el mensaje que devuelve Factus', async () => {
    const f = async (url: string) => url.endsWith('/oauth/token') ? okToken() : respuesta(422, { message: 'El rango de numeración no existe' })
    await expect(crearProveedorReal(config, f as any).emitir(ventaMinimercado())).rejects.toThrow('El rango de numeración no existe')
  })

  test('error sin message usa data.errors o el código', async () => {
    const f1 = async (url: string) => url.endsWith('/oauth/token') ? okToken() : respuesta(422, { data: { errors: { 'items.0.price': ['El precio es obligatorio'] } } })
    await expect(crearProveedorReal(config, f1 as any).emitir(ventaMinimercado())).rejects.toThrow('El precio es obligatorio')
    const f2 = async (url: string) => url.endsWith('/oauth/token') ? okToken() : new Response('oops', { status: 500 })
    await expect(crearProveedorReal(config, f2 as any).emitir(ventaMinimercado())).rejects.toThrow('Factus respondió 500')
  })

  test('credenciales malas → mensaje claro', async () => {
    const f = async () => respuesta(401, { error: 'invalid_grant' })
    await expect(crearProveedorReal(config, f as any).emitir(ventaMinimercado())).rejects.toThrow('Factus rechazó las credenciales')
  })
})

describe('proveedor simulado', () => {
  afterEach(() => vi.useRealTimers())
  test('simulada=true, cufe empieza por "SIMULADA-" y tarda la demora indicada', async () => {
    vi.useFakeTimers()
    const p = crearProveedorSimulado(1200).emitir(ventaMinimercado())
    let listo = false
    p.then(() => { listo = true })
    await vi.advanceTimersByTimeAsync(1000)
    expect(listo).toBe(false)
    await vi.advanceTimersByTimeAsync(300)
    const f = await p
    expect(f.simulada).toBe(true)
    expect(f.cufe.startsWith('SIMULADA-')).toBe(true)
    expect(f.numero).toBe('SIM-MIN-1')
  })
})
