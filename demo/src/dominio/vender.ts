import { calcularCambio, desglosarIva, formatearPesos, totalLinea } from './plata'
import { turnoAbierto } from './caja'
import { validarFiado } from './fiado'
import { ErrorDemo } from './tipos'
import type { EstadoDemo, EstadoNegocio, FacturaEmitida, LineaCarrito, LineaVenta, Negocio, Pago, Venta } from './tipos'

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

export interface EntradaVenta {
  id: string
  lineas: LineaCarrito[]
  pagos: Pago[]
  mesaId?: string
  clienteId?: string
}

/**
 * Registra la venta modificando `e` en el lugar. Quien la llama le pasa un clon
 * (ver `mutar` en el servidor) para que un error no deje el estado a medias.
 * Si ya existe una venta con ese id, la devuelve sin hacer nada más.
 */
export function registrarVenta(e: EstadoDemo, negocio: Negocio, entrada: EntradaVenta, ahora: Date): Venta {
  const n = e.negocios[negocio]
  const existente = n.ventas.find(v => v.id === entrada.id)
  if (existente) return existente

  // Una mesa se cobra con la cuenta que tiene el servidor, no con la copia de la pantalla:
  // si otro equipo la cambió o ya la cerró, se frena en vez de cobrar de menos o dos veces.
  let lineas = entrada.lineas
  if (entrada.mesaId) {
    const mesa = n.mesas.find(m => m.id === entrada.mesaId)
    if (!mesa) throw new ErrorDemo('Mesa no encontrada')
    if (mesa.cuenta.length === 0) throw new ErrorDemo('Esta mesa ya se cerró')
    if (!mismasLineas(mesa.cuenta, entrada.lineas)) throw new ErrorDemo('La cuenta cambió, revísala')
    lineas = mesa.cuenta
  }

  const turno = turnoAbierto(n)
  if (lineas.length === 0) throw new ErrorDemo('El carrito está vacío')
  const c = cotizar(n, lineas, ahora)
  if (c.errores.length) throw new ErrorDemo(c.errores[0].mensaje)

  const pagos = entrada.pagos.filter(p => p.monto > 0)
  if (!n.modulos.includes('retoma') && pagos.some(p => p.medio === 'retoma')) throw new ErrorDemo('Este negocio no tiene prendida la retoma')
  const { faltan, vueltas } = calcularCambio(c.total, pagos)
  if (faltan > 0) throw new ErrorDemo(`Faltan ${formatearPesos(faltan)}`)
  const efectivo = pagos.filter(p => p.medio === 'efectivo').reduce((s, p) => s + p.monto, 0)
  if (vueltas > efectivo) throw new ErrorDemo('Las vueltas solo pueden salir del efectivo')

  const fiado = pagos.filter(p => p.medio === 'fiado').reduce((s, p) => s + p.monto, 0)
  const cliente = fiado > 0 ? validarFiado(n, entrada.clienteId, fiado) : undefined

  for (const l of c.lineas) {
    const p = n.productos.find(x => x.id === l.productoId)!
    const pr = p.presentaciones.find(x => x.id === l.presentacionId)!
    if (p.control === 'cantidad' || p.control === 'peso') {
      n.stock[p.id] = Math.round(((n.stock[p.id] ?? 0) - l.cantidad * pr.factor) * 1000) / 1000
    }
    if (l.imei) {
      const u = n.seriales.find(s => s.imei === l.imei)!
      u.estado = 'vendido'
      u.vendidaEn = ahora.toISOString()
    }
  }

  if (entrada.mesaId) {
    const mesa = n.mesas.find(m => m.id === entrada.mesaId)
    if (mesa) { mesa.cuenta = []; delete mesa.abiertaEn }
  }

  const venta: Venta = {
    id: entrada.id,
    negocio,
    numero: n.ventas.reduce((max, v) => Math.max(max, v.numero), 0) + 1,
    fecha: ahora.toISOString(),
    lineas: c.lineas,
    pagos,
    total: c.total,
    vueltas,
    turno: turno.numero,
    ...(cliente ? { clienteId: cliente.id } : {}),
    ...(entrada.mesaId ? { mesaId: entrada.mesaId } : {}),
  }
  n.ventas.push(venta)
  cliente?.movimientos.push({ tipo: 'compra', monto: fiado, en: venta.fecha, ventaNumero: venta.numero })
  return venta
}

function mismasLineas(a: LineaCarrito[], b: LineaCarrito[]): boolean {
  const clave = (l: LineaCarrito) => `${l.productoId}|${l.presentacionId}|${l.cantidad}|${l.imei ?? ''}`
  return a.length === b.length && a.every((l, i) => clave(l) === clave(b[i]))
}

export function marcarFacturada(e: EstadoDemo, negocio: Negocio, ventaId: string, f: FacturaEmitida): void {
  const venta = e.negocios[negocio].ventas.find(v => v.id === ventaId)
  if (!venta) throw new ErrorDemo('Venta no encontrada')
  if (venta.anulada) throw new ErrorDemo('Esta venta está anulada')
  venta.factura = f
  e.ultimaFactura = f
}
