import { ErrorDemo, type EstadoDemo, type LineaCarrito, type Mesa } from './tipos'
import { cotizar } from './vender'

function buscarMesa(e: EstadoDemo, mesaId: string): Mesa {
  const m = e.negocios.discoteca.mesas.find(x => x.id === mesaId)
  if (!m) throw new ErrorDemo('Mesa no encontrada')
  return m
}

/**
 * Suma una línea a la cuenta abierta de la mesa. No aparta inventario: solo comprueba que la
 * cuenta completa todavía se podría vender. El stock se descuenta al cerrar (registrarVenta).
 */
export function agregarACuenta(e: EstadoDemo, mesaId: string, linea: LineaCarrito, ahora: Date): Mesa {
  const n = e.negocios.discoteca
  const mesa = buscarMesa(e, mesaId)
  const i = mesa.cuenta.findIndex(l => l.productoId === linea.productoId && l.presentacionId === linea.presentacionId && !l.imei)
  const cuenta = i >= 0
    ? mesa.cuenta.map((l, j) => (j === i ? { ...l, cantidad: l.cantidad + linea.cantidad } : l))
    : [...mesa.cuenta, linea]
  const c = cotizar(n, cuenta, ahora)
  if (c.errores.length) throw new ErrorDemo(c.errores[0].mensaje)
  mesa.cuenta = cuenta
  mesa.abiertaEn ??= ahora.toISOString()
  return mesa
}

export function quitarDeCuenta(e: EstadoDemo, mesaId: string, indice: number): Mesa {
  const mesa = buscarMesa(e, mesaId)
  if (!Number.isInteger(indice) || indice < 0 || indice >= mesa.cuenta.length) throw new ErrorDemo('Esa línea no existe')
  mesa.cuenta = mesa.cuenta.filter((_, j) => j !== indice)
  if (mesa.cuenta.length === 0) delete mesa.abiertaEn
  return mesa
}
