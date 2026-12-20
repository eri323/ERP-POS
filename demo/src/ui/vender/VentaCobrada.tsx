'use client'

import { CheckCircle2 } from 'lucide-react'
import type { Negocio, Venta } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { formatearFecha } from '@/dominio/vender'
import { PanelFactura } from './PanelFactura'
import { agruparImei } from './lineas'

const MEDIO: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', retoma: 'Retoma' }

interface Props {
  venta: Venta
  negocio: Negocio
  onFacturada: () => void
  siguiente: string
  onSiguiente: () => void
}

/** Panel lateral después de cobrar: resumen, vueltas, factura y el paso siguiente (F2). */
export function VentaCobrada({ venta, negocio, onFacturada, siguiente, onSiguiente }: Props) {
  return (
    <>
      <div className="entrar">
        <h2 className="flex items-center gap-3 text-xl font-semibold">
          <span className="grid size-10 place-items-center rounded-full bg-exito-suave text-exito"><CheckCircle2 aria-hidden className="size-6" /></span>
          Venta {venta.numero} cobrada
        </h2>
        <dl className="cifra mt-5 grid grid-cols-[1fr_auto] gap-y-1.5 rounded-panel bg-panel p-4">
          <dt className="text-texto-2">Total</dt><dd className="text-right text-lg font-semibold">{formatearPesos(venta.total)}</dd>
          {venta.pagos.map((p, i) => (
            <div key={i} className="contents"><dt className="text-texto-2">{MEDIO[p.medio] ?? p.medio}</dt><dd className="text-right">{formatearPesos(p.monto)}</dd></div>
          ))}
        </dl>
        {venta.vueltas > 0 && (
          <p className="cifra mt-4 flex flex-col items-end text-exito">
            <span className="text-sm font-medium">Vueltas</span>{' '}
            <span className="text-4xl font-bold leading-none">{formatearPesos(venta.vueltas)}</span>
          </p>
        )}
        {venta.lineas.some(l => l.garantiaHasta) && (
          <ul className="mt-4 space-y-1 text-sm text-texto-2">
            {venta.lineas.filter(l => l.garantiaHasta).map(l => (
              <li key={l.imei}>Garantía de {agruparImei(l.imei!)} hasta {formatearFecha(l.garantiaHasta!)}</li>
            ))}
          </ul>
        )}
      </div>
      <PanelFactura negocio={negocio} ventaId={venta.id} facturaInicial={venta.factura} onFacturada={onFacturada} />
      <button type="button" onClick={onSiguiente} aria-keyshortcuts="F2" className="boton-secundario mt-auto flex h-12 items-center justify-center gap-3 rounded-panel font-semibold">
        {siguiente} <kbd className="tecla">F2</kbd>
      </button>
    </>
  )
}
