import { cambiarModulo } from '@/dominio/modulos'
import { mutar } from '@/servidor/almacen'
import { cuerpoInvalido, errorDeNegocio, esNegocio, json, leerJson, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  if (!esNegocio(b.negocio)) return negocioInvalido()
  const negocio = b.negocio
  const { modulo, activo } = b
  if ((modulo !== 'fiado' && modulo !== 'retoma') || typeof activo !== 'boolean') return cuerpoInvalido()
  try {
    return json(mutar(e => cambiarModulo(e.negocios[negocio], negocio, modulo, activo)))
  } catch (err) {
    return errorDeNegocio(err)
  }
}
