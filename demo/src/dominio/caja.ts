import { formatearPesos } from './plata'
import { ErrorDemo, type CierreCaja, type EstadoNegocio, type Turno, type Venta } from './tipos'

export const BASE_INICIAL = 200_000

export interface ResumenCaja {
  base: number
  /** Efectivo de las ventas del turno, ya sin las vueltas. */
  ventasEfectivo: number
  entradas: number
  salidas: number
  /** Lo que debería haber en el cajón. */
  esperado: number
  numeroVentas: number
  otrosMedios: { medio: string; monto: number }[]
}

/** El efectivo que de verdad se quedó en el cajón por una venta. */
export function efectivoNeto(v: Venta): number {
  return v.pagos.filter(p => p.medio === 'efectivo').reduce((s, p) => s + p.monto, 0) - v.vueltas
}

export function turnoAbierto(n: EstadoNegocio): Turno {
  if (!n.caja.turno) throw new ErrorDemo('La caja está cerrada. Ábrela para seguir.')
  return n.caja.turno
}

export function resumenCaja(n: EstadoNegocio, turno: Turno): ResumenCaja {
  const ventas = n.ventas.filter(v => v.turno === turno.numero && !v.anulada)
  const suma = (tipo: 'entra' | 'sale') => turno.movimientos.filter(m => m.tipo === tipo).reduce((s, m) => s + m.monto, 0)
  const ventasEfectivo = ventas.reduce((s, v) => s + efectivoNeto(v), 0)
  const entradas = suma('entra')
  const salidas = suma('sale')
  const otros = new Map<string, number>()
  for (const p of ventas.flatMap(v => v.pagos)) {
    if (p.medio !== 'efectivo') otros.set(p.medio, (otros.get(p.medio) ?? 0) + p.monto)
  }
  return {
    base: turno.base,
    ventasEfectivo,
    entradas,
    salidas,
    esperado: turno.base + ventasEfectivo + entradas - salidas,
    numeroVentas: ventas.length,
    otrosMedios: [...otros].map(([medio, monto]) => ({ medio, monto })),
  }
}

export function abrirCaja(n: EstadoNegocio, base: number, ahora: Date): Turno {
  if (n.caja.turno) throw new ErrorDemo('La caja ya está abierta')
  if (!Number.isInteger(base) || base < 0) throw new ErrorDemo('Escribe con cuánto efectivo empieza la caja')
  const numero = n.caja.cierres.reduce((m, c) => Math.max(m, c.numero), 0) + 1
  n.caja.turno = { numero, base, abiertaEn: ahora.toISOString(), movimientos: [] }
  return n.caja.turno
}

export function moverCaja(n: EstadoNegocio, tipo: 'entra' | 'sale', monto: number, motivo: string, ahora: Date): void {
  const turno = turnoAbierto(n)
  if (!Number.isInteger(monto) || monto <= 0) throw new ErrorDemo('Escribe un monto mayor que cero')
  if (!motivo.trim()) throw new ErrorDemo('Escribe el motivo')
  const { esperado } = resumenCaja(n, turno)
  if (tipo === 'sale' && monto > esperado) throw new ErrorDemo(`En la caja solo hay ${formatearPesos(esperado)}`)
  turno.movimientos.push({ tipo, monto, motivo: motivo.trim(), en: ahora.toISOString() })
}

export function cerrarCaja(n: EstadoNegocio, contado: number, ahora: Date): CierreCaja {
  const turno = turnoAbierto(n)
  if (!Number.isInteger(contado) || contado < 0) throw new ErrorDemo('Cuenta el efectivo antes de cerrar')
  if (n.mesas.some(m => m.cuenta.length > 0)) throw new ErrorDemo('Hay mesas con cuenta abierta. Cóbralas antes de cerrar la caja.')
  const { esperado } = resumenCaja(n, turno)
  const cierre: CierreCaja = {
    numero: turno.numero,
    abiertaEn: turno.abiertaEn,
    cerradaEn: ahora.toISOString(),
    esperado,
    contado,
    diferencia: contado - esperado,
  }
  n.caja = { turno: null, cierres: [...n.caja.cierres, cierre] }
  return cierre
}
