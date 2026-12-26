import type { FacturaEmitida } from '@/dominio/tipos'
import { marcarFacturada } from '@/dominio/vender'
import { leerEstado, mutar } from '@/servidor/almacen'
import { ErrorFactura, obtenerProveedor } from '@/servidor/factus/proveedor'
import { cuerpoInvalido, esNegocio, json, leerJson, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

// Si llegan dos clics seguidos para la misma venta, el segundo espera al primero.
const enCurso = new Map<string, Promise<FacturaEmitida>>()

export async function POST(req: Request) {
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  if (!esNegocio(b.negocio)) return negocioInvalido()
  if (typeof b.ventaId !== 'string') return cuerpoInvalido()
  const negocio = b.negocio
  const ventaId = b.ventaId

  const venta = leerEstado().negocios[negocio].ventas.find(v => v.id === ventaId)
  if (!venta) return json({ error: 'Venta no encontrada' }, 404)
  if (venta.anulada) return json({ error: 'Esta venta está anulada' }, 422)
  if (venta.factura) return json(venta.factura)

  const clave = `${negocio}:${ventaId}`
  let promesa = enCurso.get(clave)
  if (!promesa) {
    // Se llama a Factus fuera de mutar: el estado no se bloquea esperando la red.
    promesa = obtenerProveedor().emitir(venta)
      .then(f => { mutar(e => marcarFacturada(e, negocio, ventaId, f)); return f })
      .finally(() => enCurso.delete(clave))
    enCurso.set(clave, promesa)
  }

  try {
    return json(await promesa)
  } catch (err) {
    const error = err instanceof ErrorFactura ? err.message : 'No se pudo conectar con Factus'
    return json({ error, ultimaFactura: leerEstado().ultimaFactura ?? null }, 502)
  }
}
