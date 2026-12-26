import type { Cotizacion } from '@/dominio/vender'
import type { Control, LineaCarrito, LineaVenta, Negocio, Pago, Venta } from '@/dominio/tipos'

/** Línea del carrito con una clave estable para React y para resaltar la recién agregada. */
export interface LineaUI extends LineaCarrito {
  clave: string
}

let contador = 0
const nuevaClave = () => `l${Date.now().toString(36)}${(contador++).toString(36)}`

export function agregarLinea(lineas: LineaUI[], nueva: LineaCarrito, control: Control): LineaUI[] {
  if (control === 'cantidad' || control === 'sin_inventario') {
    const i = lineas.findIndex(l => l.productoId === nueva.productoId && l.presentacionId === nueva.presentacionId)
    if (i >= 0) return lineas.map((l, j) => (j === i ? { ...l, cantidad: l.cantidad + nueva.cantidad } : l))
  }
  return [...lineas, { ...nueva, clave: nuevaClave() }]
}

export interface FilaCarrito {
  linea: LineaUI
  venta?: LineaVenta
  error?: string
}

/** cotizar() devuelve solo las líneas válidas, en orden; esto las vuelve a emparejar con las del carrito. */
export function alinearCotizacion(lineas: LineaUI[], c: Cotizacion): FilaCarrito[] {
  let k = 0
  return lineas.map((linea, i) => {
    const err = c.errores.find(e => e.indice === i)
    if (err) return { linea, error: err.mensaje }
    return { linea, venta: c.lineas[k++] }
  })
}

export function agruparImei(imei: string): string {
  return `${imei.slice(0, 2)} ${imei.slice(2, 8)} ${imei.slice(8, 14)} ${imei.slice(14)}`
}

/** Un campo de plata acepta 85000, 85.000 o $ 85.000. */
export function parsearPesos(texto: string): number {
  const n = Number(texto.replace(/[^\d]/g, ''))
  return Number.isFinite(n) ? n : 0
}

export interface PedidoVenta { negocio: Negocio; id: string; lineas: LineaCarrito[]; pagos: Pago[]; mesaId?: string; clienteId?: string }

/** Registra la venta en el servidor. El id lo genera quien abre el cobro: reintentar no la duplica. */
export async function enviarVenta(pedido: PedidoVenta): Promise<{ venta: Venta } | { error: string }> {
  try {
    const r = await fetch('/api/ventas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pedido) })
    const b = await r.json()
    return r.ok ? { venta: b } : { error: b.error ?? 'No se pudo registrar la venta' }
  } catch {
    return { error: 'Sin conexión con el servidor de la demo. Intenta de nuevo: la venta no se duplica.' }
  }
}
