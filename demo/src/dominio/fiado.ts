import { moverCaja } from './caja'
import { formatearPesos } from './plata'
import { ErrorDemo, type Cliente, type EstadoNegocio } from './tipos'

/** Lo que debe el cliente, sumando su libro. Negativo: tiene saldo a favor. */
export function saldoDe(c: Cliente): number {
  return c.movimientos.reduce((s, m) => s + (m.tipo === 'compra' ? m.monto : -m.monto), 0)
}

/** Fecha de la compra más vieja que sigue sin pagar: los abonos van cubriendo de la más antigua a la más nueva. */
export function debeDesde(c: Cliente): string | null {
  let abonado = c.movimientos.filter(m => m.tipo !== 'compra').reduce((s, m) => s + m.monto, 0)
  for (const m of c.movimientos) {
    if (m.tipo !== 'compra') continue
    if (abonado < m.monto) return m.en
    abonado -= m.monto
  }
  return null
}

export function buscarCliente(n: EstadoNegocio, id: string | undefined): Cliente {
  const c = n.clientes.find(x => x.id === id)
  if (!c) throw new ErrorDemo('Elige a quién le vas a fiar')
  return c
}

export function validarFiado(n: EstadoNegocio, clienteId: string | undefined, monto: number): Cliente {
  if (!n.modulos.includes('fiado')) throw new ErrorDemo('Este negocio no tiene prendido el fiado')
  const c = buscarCliente(n, clienteId)
  const libre = Math.max(0, c.cupo - saldoDe(c))
  if (monto > libre) throw new ErrorDemo(`A ${c.nombre} solo le quedan ${formatearPesos(libre)} de cupo`)
  return c
}

export function abonar(n: EstadoNegocio, clienteId: string, monto: number, medio: 'efectivo' | 'transferencia', ahora: Date): Cliente {
  const c = buscarCliente(n, clienteId)
  if (!Number.isInteger(monto) || monto <= 0) throw new ErrorDemo('Escribe un monto mayor que cero')
  const saldo = Math.max(0, saldoDe(c))
  if (monto > saldo) throw new ErrorDemo(`${c.nombre} debe ${formatearPesos(saldo)}: el abono no puede ser mayor`)
  if (medio === 'efectivo') moverCaja(n, 'entra', monto, `Abono de ${c.nombre}`, ahora)
  c.movimientos.push({ tipo: 'abono', monto, en: ahora.toISOString() })
  return c
}
