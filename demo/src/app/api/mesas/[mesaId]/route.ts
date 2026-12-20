import { agregarACuenta, quitarDeCuenta } from '@/dominio/mesas'
import type { LineaCarrito } from '@/dominio/tipos'
import { mutar } from '@/servidor/almacen'
import { cuerpoInvalido, errorDeNegocio, json, leerJson } from '@/servidor/http'

export const dynamic = 'force-dynamic'

function esLinea(x: unknown): x is LineaCarrito {
  if (!x || typeof x !== 'object') return false
  const l = x as Record<string, unknown>
  return typeof l.productoId === 'string' && typeof l.presentacionId === 'string' && typeof l.cantidad === 'number'
}

export async function POST(req: Request, { params }: { params: Promise<{ mesaId: string }> }) {
  const { mesaId } = await params
  const b = await leerJson(req)
  if (!b) return cuerpoInvalido()
  try {
    if (b.accion === 'agregar' && esLinea(b.linea)) {
      const linea = { productoId: b.linea.productoId, presentacionId: b.linea.presentacionId, cantidad: b.linea.cantidad }
      return json(mutar(e => agregarACuenta(e, mesaId, linea, new Date())))
    }
    if (b.accion === 'quitar' && typeof b.indice === 'number') {
      const indice = b.indice
      return json(mutar(e => quitarDeCuenta(e, mesaId, indice)))
    }
    return cuerpoInvalido()
  } catch (err) {
    return errorDeNegocio(err)
  }
}
