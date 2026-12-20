import { cotizar } from '@/dominio/vender'
import { leerEstado } from '@/servidor/almacen'
import { cuerpoInvalido, esNegocio, json, leerJson, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  if (!esNegocio(b.negocio)) return negocioInvalido()
  if (!Array.isArray(b.lineas)) return cuerpoInvalido()
  return json(cotizar(leerEstado().negocios[b.negocio], b.lineas, new Date()))
}
