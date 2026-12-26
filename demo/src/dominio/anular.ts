import { turnoAbierto } from './caja'
import { ErrorDemo, type EstadoNegocio, type Venta } from './tipos'

/**
 * Anula una venta completa: devuelve el inventario, libera los IMEI y descuenta el fiado.
 * Solo dentro del turno en que se cobró; después ya se contó esa plata y sería una devolución.
 */
export function anularVenta(n: EstadoNegocio, ventaId: string, motivo: string, ahora: Date): Venta {
  const v = n.ventas.find(x => x.id === ventaId)
  if (!v) throw new ErrorDemo('Venta no encontrada')
  if (v.anulada) throw new ErrorDemo('Esta venta ya está anulada')
  if (!motivo.trim()) throw new ErrorDemo('Escribe por qué la anulas')
  if (v.factura) throw new ErrorDemo('Ya tiene factura electrónica: se corrige con una nota crédito, que esta demo no hace')
  if (v.turno !== turnoAbierto(n).numero) throw new ErrorDemo('Esa venta es de un turno de caja que ya se cerró')

  for (const l of v.lineas) {
    const p = n.productos.find(x => x.id === l.productoId)
    if (!p) continue
    if (p.control === 'cantidad' || p.control === 'peso') {
      const factor = p.presentaciones.find(x => x.id === l.presentacionId)?.factor ?? 1
      n.stock[p.id] = Math.round(((n.stock[p.id] ?? 0) + l.cantidad * factor) * 1000) / 1000
    }
    const u = l.imei && n.seriales.find(s => s.imei === l.imei)
    if (u) { u.estado = 'en_stock'; delete u.vendidaEn }
  }

  const fiado = v.pagos.filter(p => p.medio === 'fiado').reduce((s, p) => s + p.monto, 0)
  if (fiado > 0) {
    n.clientes.find(c => c.id === v.clienteId)?.movimientos
      .push({ tipo: 'anulacion', monto: fiado, en: ahora.toISOString(), ventaNumero: v.numero })
  }
  v.anulada = { motivo: motivo.trim(), en: ahora.toISOString() }
  return v
}
