import Link from 'next/link'
import type { EstadoNegocio } from '@/dominio/tipos'
import { useEstadoDemo } from './ProveedorEstado'

export function AvisoCajaCerrada({ estado }: { estado: EstadoNegocio }) {
  const { negocio } = useEstadoDemo()
  if (estado.caja.turno) return null
  return (
    <p className="flex flex-wrap items-center justify-between gap-3 rounded-panel bg-aviso-suave px-4 py-3 font-medium text-aviso">
      La caja está cerrada. Puedes armar la venta, pero para cobrar hay que abrirla.
      <Link href={`/${negocio}/caja`} className="underline underline-offset-4">Abrir la caja</Link>
    </p>
  )
}
