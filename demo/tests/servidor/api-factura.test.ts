import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { FacturaEmitida } from '@/dominio/tipos'

const emitir = vi.fn<(v: unknown) => Promise<FacturaEmitida>>()
vi.mock('@/servidor/factus/proveedor', async (original) => ({
  ...(await original<typeof import('@/servidor/factus/proveedor')>()),
  obtenerProveedor: () => ({ emitir }),
}))

const { POST } = await import('@/app/api/factura/route')
const { POST: vender } = await import('@/app/api/ventas/route')
const { leerEstado, reiniciar, mutar } = await import('@/servidor/almacen')
const { ErrorFactura } = await import('@/servidor/factus/proveedor')

const req = (body: unknown) => new Request('http://x/api/factura', { method: 'POST', body: JSON.stringify(body) })
const factura: FacturaEmitida = { numero: 'SETP1', cufe: 'c', qrUrl: 'q', urlPublica: 'u', emitidaEn: '2026-12-20T20:00:00.000Z', simulada: false }

beforeEach(async () => {
  reiniciar()
  emitir.mockReset()
  await vender(new Request('http://x', { method: 'POST', body: JSON.stringify({ negocio: 'minimercado', id: 'v1', lineas: [{ productoId: 'min-arroz', presentacionId: 'min-arroz-u', cantidad: 1 }], pagos: [{ medio: 'efectivo', monto: 4900 }] }) }))
})

describe('POST /api/factura', () => {
  test('emite y marca la venta facturada', async () => {
    emitir.mockResolvedValue(factura)
    const r = await POST(req({ negocio: 'minimercado', ventaId: 'v1' }))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual(factura)
    expect(leerEstado().negocios.minimercado.ventas[0].factura).toEqual(factura)
  })

  test('si falla, la venta no queda facturada y responde 502 con ultimaFactura', async () => {
    mutar(e => { e.ultimaFactura = factura })
    emitir.mockRejectedValue(new ErrorFactura('Factus no respondió a tiempo'))
    const r = await POST(req({ negocio: 'minimercado', ventaId: 'v1' }))
    expect(r.status).toBe(502)
    expect(await r.json()).toEqual({ error: 'Factus no respondió a tiempo', ultimaFactura: factura })
    expect(leerEstado().negocios.minimercado.ventas[0].factura).toBeUndefined()
  })

  test('error inesperado → 502 con mensaje genérico', async () => {
    emitir.mockRejectedValue(new TypeError('fetch failed'))
    const r = await POST(req({ negocio: 'minimercado', ventaId: 'v1' }))
    expect(r.status).toBe(502)
    expect((await r.json()).error).toBe('No se pudo conectar con Factus')
  })

  test('venta ya facturada → misma factura sin volver a llamar a Factus', async () => {
    emitir.mockResolvedValue(factura)
    await POST(req({ negocio: 'minimercado', ventaId: 'v1' }))
    const r = await POST(req({ negocio: 'minimercado', ventaId: 'v1' }))
    expect(await r.json()).toEqual(factura)
    expect(emitir).toHaveBeenCalledTimes(1)
  })

  test('dos clics seguidos → una sola emisión', async () => {
    let soltar!: (f: FacturaEmitida) => void
    emitir.mockReturnValue(new Promise(r => { soltar = r }))
    const a = POST(req({ negocio: 'minimercado', ventaId: 'v1' }))
    const b = POST(req({ negocio: 'minimercado', ventaId: 'v1' }))
    soltar(factura)
    const [ra, rb] = await Promise.all([a, b])
    expect(ra.status).toBe(200)
    expect(rb.status).toBe(200)
    expect(emitir).toHaveBeenCalledTimes(1)
  })

  test('venta inexistente → 404', async () => {
    const r = await POST(req({ negocio: 'minimercado', ventaId: 'nada' }))
    expect(r.status).toBe(404)
  })
})
