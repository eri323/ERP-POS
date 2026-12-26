import { abrirCaja, cerrarCaja, moverCaja } from '@/dominio/caja'
import { mutar } from '@/servidor/almacen'
import { cuerpoInvalido, errorDeNegocio, esNegocio, json, leerJson, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  if (!esNegocio(b.negocio)) return negocioInvalido()
  const negocio = b.negocio
  const { accion, monto, tipo, motivo } = b
  if (typeof monto !== 'number') return cuerpoInvalido()
  try {
    if (accion === 'abrir') return json(mutar(e => abrirCaja(e.negocios[negocio], monto, new Date())))
    if (accion === 'cerrar') return json(mutar(e => cerrarCaja(e.negocios[negocio], monto, new Date())))
    if (accion === 'mover' && (tipo === 'entra' || tipo === 'sale') && typeof motivo === 'string') {
      mutar(e => moverCaja(e.negocios[negocio], tipo, monto, motivo, new Date()))
      return json({ ok: true })
    }
    return cuerpoInvalido()
  } catch (err) {
    return errorDeNegocio(err)
  }
}
