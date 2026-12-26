import type { Pago } from '@/dominio/tipos'
import { registrarVenta } from '@/dominio/vender'
import { mutar } from '@/servidor/almacen'
import { cuerpoInvalido, errorDeNegocio, esNegocio, json, leerJson, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

const textoOpcional = (x: unknown) => (typeof x === 'string' ? x : undefined)

function esPago(x: unknown): x is Pago {
  const p = x as Pago | null
  return !!p && typeof p.medio === 'string' && Number.isInteger(p.monto) && p.monto >= 0
}

export async function POST(req: Request) {
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  if (!esNegocio(b.negocio)) return negocioInvalido()
  if (typeof b.id !== 'string' || !b.id || !Array.isArray(b.lineas) || !Array.isArray(b.pagos) || !b.pagos.every(esPago)) return cuerpoInvalido()
  const negocio = b.negocio
  const entrada = { id: b.id, lineas: b.lineas, pagos: b.pagos, mesaId: textoOpcional(b.mesaId), clienteId: textoOpcional(b.clienteId) }
  try {
    const venta = mutar(e => registrarVenta(e, negocio, entrada, new Date()))
    return json(venta, 201)
  } catch (err) {
    return errorDeNegocio(err)
  }
}
