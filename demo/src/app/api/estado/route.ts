import { resumenDelDia } from '@/dominio/tablero'
import { leerEstado } from '@/servidor/almacen'
import { facturaSimulada } from '@/servidor/factus/proveedor'
import { esNegocio, json, negocioInvalido } from '@/servidor/http'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const negocio = new URL(req.url).searchParams.get('negocio')
  if (!esNegocio(negocio)) return negocioInvalido()
  const e = leerEstado()
  const n = e.negocios[negocio]
  return json({ version: e.version, negocio: n, resumen: resumenDelDia(n, new Date()), ultimaFactura: e.ultimaFactura ?? null, facturaSimulada: facturaSimulada() })
}
