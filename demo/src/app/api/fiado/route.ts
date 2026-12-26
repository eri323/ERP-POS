import { abonar } from '@/dominio/fiado'
import { mutar } from '@/servidor/almacen'
import { cuerpoInvalido, errorDeNegocio, esNegocio, json, leerJson, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  if (!esNegocio(b.negocio)) return negocioInvalido()
  const negocio = b.negocio
  const { clienteId, monto, medio } = b
  if (typeof clienteId !== 'string' || typeof monto !== 'number' || (medio !== 'efectivo' && medio !== 'transferencia')) return cuerpoInvalido()
  try {
    return json(mutar(e => abonar(e.negocios[negocio], clienteId, monto, medio, new Date())))
  } catch (err) {
    return errorDeNegocio(err)
  }
}
