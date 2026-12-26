'use client'

import { CheckCircle2 } from 'lucide-react'
import type { Venta } from '@/dominio/tipos'
import { Visor } from '../Visor'
import { PanelFactura } from './PanelFactura'

interface Props {
  venta: Venta
  siguiente: string
  onSiguiente: () => void
}

/** Después de cobrar: lo primero es cuánto devolver. Factura y venta siguiente quedan a un paso (F2). */
export function VentaCobrada({ venta, siguiente, onSiguiente }: Props) {
  return (
    <>
      <h2 className="flex items-center gap-2.5 text-xl font-semibold">
        <CheckCircle2 aria-hidden className="size-6 text-exito" /> Venta {venta.numero} cobrada
      </h2>
      <Visor etiqueta={venta.vueltas > 0 ? 'Vueltas' : 'Pagado, sin vueltas'} valor={venta.vueltas > 0 ? venta.vueltas : venta.total} />
      <PanelFactura venta={venta} />
      <button type="button" onClick={onSiguiente} aria-keyshortcuts="F2" className="boton-primario mt-auto flex min-h-14 items-center justify-center gap-3 text-lg">
        {siguiente} <kbd className="tecla">F2</kbd>
      </button>
    </>
  )
}
