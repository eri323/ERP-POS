import { formatearFecha } from './vender'
import type { EstadoNegocio } from './tipos'

export interface Resumen {
  totalVendido: number
  numeroVentas: number
  top: { nombre: string; unidades: number }[]
  bajos: { productoId: string; nombre: string; stock: number; minimo: number }[]
}

export function resumenDelDia(n: EstadoNegocio, hoy: Date): Resumen {
  const dia = formatearFecha(hoy.toISOString())
  const deHoy = n.ventas.filter(v => !v.anulada && formatearFecha(v.fecha) === dia)

  const unidades = new Map<string, number>()
  for (const v of deHoy) {
    for (const l of v.lineas) {
      const p = n.productos.find(x => x.id === l.productoId)
      const factor = p?.presentaciones.find(x => x.id === l.presentacionId)?.factor ?? 1
      unidades.set(l.productoId, (unidades.get(l.productoId) ?? 0) + l.cantidad * factor)
    }
  }
  const top = [...unidades.entries()]
    .map(([id, u]) => ({ nombre: n.productos.find(p => p.id === id)?.nombre ?? id, unidades: Math.round(u * 1000) / 1000 }))
    .sort((a, b) => b.unidades - a.unidades)
    .slice(0, 5)

  const bajos = n.productos
    .filter(p => p.control === 'cantidad' || p.control === 'peso')
    .map(p => ({ productoId: p.id, nombre: p.nombre, stock: n.stock[p.id] ?? 0, minimo: p.stockMinimo }))
    .filter(b => b.stock < b.minimo)

  return {
    totalVendido: deHoy.reduce((s, v) => s + v.total, 0),
    numeroVentas: deHoy.length,
    top,
    bajos,
  }
}
