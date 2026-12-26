import { anularVenta } from '@/dominio/anular'
import { mutar } from '@/servidor/almacen'
import { cuerpoInvalido, errorDeNegocio, esNegocio, json, leerJson, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  if (!esNegocio(b.negocio)) return negocioInvalido()
  const negocio = b.negocio
  const { ventaId, motivo } = b
  if (typeof ventaId !== 'string' || typeof motivo !== 'string') return cuerpoInvalido()
  try {
    return json(mutar(e => anularVenta(e.negocios[negocio], ventaId, motivo, new Date())))
  } catch (err) {
    return errorDeNegocio(err)
  }
}
