import type { Pago, TarifaIva } from './tipos'

const formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

/** `$ 1.250.000`: pesos colombianos sin decimales, con espacio simple tras el signo. */
export function formatearPesos(n: number): string {
  return `$ ${formato.format(Math.round(n)).replace(/\s/g, ' ')}`
}

/** El precio trae el IVA incluido: la base se redondea al peso y el IVA completa el precio. */
export function desglosarIva(precioConIva: number, tarifa: TarifaIva): { base: number; iva: number } {
  const base = Math.round(precioConIva / (1 + tarifa / 100))
  return { base, iva: precioConIva - base }
}

export function totalLinea(precioUnitario: number, cantidad: number): number {
  return Math.round(precioUnitario * cantidad)
}

export function calcularCambio(total: number, pagos: Pago[]): { faltan: number; vueltas: number } {
  const pagado = pagos.reduce((s, p) => s + p.monto, 0)
  return { faltan: Math.max(0, total - pagado), vueltas: Math.max(0, pagado - total) }
}
