import type { Cliente } from '../tipos'

/** Clientes inventados con cuentas de fiado en distintos puntos: al día, a medias y cerca del cupo. */
export function sembrarClientes(ahora: Date): Cliente[] {
  const hace = (dias: number) => new Date(ahora.getTime() - dias * 86_400_000).toISOString()
  return [
    { id: 'cli-carmen', nombre: 'Carmen Rueda', cupo: 200_000, movimientos: [
      { tipo: 'compra', monto: 46_300, en: hace(12) },
      { tipo: 'abono', monto: 20_000, en: hace(6) },
      { tipo: 'compra', monto: 18_700, en: hace(3) },
    ] },
    { id: 'cli-jairo', nombre: 'Jairo Pinto', cupo: 150_000, movimientos: [
      { tipo: 'compra', monto: 88_400, en: hace(38) },
      { tipo: 'compra', monto: 41_600, en: hace(21) },
    ] },
    { id: 'cli-luz', nombre: 'Luz Dary Ortiz', cupo: 300_000, movimientos: [
      { tipo: 'compra', monto: 32_500, en: hace(9) },
      { tipo: 'abono', monto: 32_500, en: hace(2) },
    ] },
    { id: 'cli-hector', nombre: 'Héctor Silva', cupo: 100_000, movimientos: [
      { tipo: 'compra', monto: 27_900, en: hace(5) },
    ] },
  ]
}
