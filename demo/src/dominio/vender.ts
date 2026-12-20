import { desglosarIva, totalLinea } from './plata'
import type { EstadoNegocio, LineaCarrito, LineaVenta } from './tipos'

export interface ResultadoBusqueda {
  productoId: string
  presentacionId: string
  imei?: string
  etiqueta: string
}

export interface Cotizacion {
  lineas: LineaVenta[]
  total: number
  errores: { indice: number; mensaje: string }[]
}

const ZONA = 'America/Bogota'
const fechaCorta = new Intl.DateTimeFormat('es-CO', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' })
const numeroCorto = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })

export function formatearFecha(iso: string): string {
  return fechaCorta.format(new Date(iso))
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export function parsearCantidad(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(limpio)) return null
  const n = Number(limpio)
  return n > 0 ? n : null
}

export function buscarParaVender(n: EstadoNegocio, texto: string): ResultadoBusqueda[] {
  const t = texto.trim()
  if (!t) return []

  const porCodigo = n.productos.find(p => p.codigoBarras && p.codigoBarras.toLowerCase() === t.toLowerCase())
  if (porCodigo) return [{ productoId: porCodigo.id, presentacionId: porCodigo.presentaciones[0].id, etiqueta: porCodigo.nombre }]

  const soloDigitos = t.replace(/\s/g, '')
  if (/^\d{15}$/.test(soloDigitos)) {
    const unidad = n.seriales.find(u => u.imei === soloDigitos)
    const p = unidad && n.productos.find(x => x.id === unidad.productoId)
    if (unidad && p) return [{ productoId: p.id, presentacionId: p.presentaciones[0].id, imei: unidad.imei, etiqueta: p.nombre }]
  }

  const buscado = normalizar(t)
  return n.productos
    .filter(p => normalizar(p.nombre).includes(buscado))
    .slice(0, 8)
    .map(p => ({ productoId: p.id, presentacionId: p.presentaciones[0].id, etiqueta: p.nombre }))
}

export function cotizar(n: EstadoNegocio, lineas: LineaCarrito[], hoy: Date): Cotizacion {
  const resultado: LineaVenta[] = []
  const errores: Cotizacion['errores'] = []
  const usado: Record<string, number> = {}
  const imeisEnCarrito = new Set<string>()

  lineas.forEach((l, indice) => {
    const error = (mensaje: string) => errores.push({ indice, mensaje })
    const p = n.productos.find(x => x.id === l.productoId)
    const pr = p?.presentaciones.find(x => x.id === l.presentacionId)
    if (!p || !pr) return error('Producto no encontrado')
    if (!(l.cantidad > 0)) return error('La cantidad debe ser mayor que cero')

    const total = totalLinea(pr.precio, l.cantidad)
    const linea: LineaVenta = {
      ...l,
      nombre: pr.factor === 1 ? p.nombre : `${p.nombre} (${pr.nombre})`,
      precioUnitario: pr.precio,
      total,
      ...desglosarIva(total, p.tarifaIva),
      tarifaIva: p.tarifaIva,
    }

    if (p.control === 'serial') {
      if (!l.imei) return error('Escanea el IMEI del equipo')
      const u = n.seriales.find(s => s.imei === l.imei && s.productoId === p.id)
      if (!u) return error('Ese IMEI no está registrado')
      if (u.estado === 'vendido') return error(`Este IMEI ya se vendió el ${formatearFecha(u.vendidaEn!)}`)
      if (imeisEnCarrito.has(l.imei)) return error('Este IMEI ya está en el carrito')
      imeisEnCarrito.add(l.imei)
      linea.cantidad = 1
      linea.total = pr.precio
      Object.assign(linea, desglosarIva(pr.precio, p.tarifaIva))
      if (p.garantiaMeses) {
        const hasta = new Date(hoy)
        hasta.setMonth(hasta.getMonth() + p.garantiaMeses)
        linea.garantiaHasta = hasta.toISOString()
      }
    }

    if (p.control === 'cantidad' || p.control === 'peso') {
      const disponible = n.stock[p.id] ?? 0
      const pide = (usado[p.id] ?? 0) + l.cantidad * pr.factor
      if (pide > disponible + 1e-9) {
        const cuanto = numeroCorto.format(disponible)
        return error(p.control === 'peso' ? `Solo quedan ${cuanto} kg` : `Solo quedan ${cuanto} ${disponible === 1 ? 'unidad' : 'unidades'}`)
      }
      usado[p.id] = pide
    }

    resultado.push(linea)
  })

  return { lineas: resultado, total: resultado.reduce((s, l) => s + l.total, 0), errores }
}
