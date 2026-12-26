'use client'

import { saldoDe } from '@/dominio/fiado'
import { formatearPesos } from '@/dominio/plata'
import type { EstadoNegocio, Negocio, Venta } from '@/dominio/tipos'
import { formatearFecha } from '@/dominio/vender'
import { formatearHora } from '../fechas'
import { infoNegocio, NOMBRE_MEDIO } from '../negocios'
import { agruparImei } from './lineas'

const cantidad = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })

function Fila({ izq, der, fuerte }: { izq: React.ReactNode; der: React.ReactNode; fuerte?: boolean }) {
  return <div className={`flex justify-between gap-4 ${fuerte ? 'text-base font-bold' : ''}`}><dt>{izq}</dt><dd className="shrink-0 text-right">{der}</dd></div>
}

/** El comprobante de la venta, como sale de la impresora térmica. */
export function Tirilla({ venta, negocio, estado, imprimir }: { venta: Venta; negocio: Negocio; estado: EstadoNegocio; imprimir?: boolean }) {
  const iva = venta.lineas.reduce((s, l) => s + l.iva, 0)
  const cliente = estado.clientes.find(c => c.id === venta.clienteId)
  const mesa = estado.mesas.find(m => m.id === venta.mesaId)
  const sello = venta.anulada ? 'ANULADA' : venta.factura?.simulada ? 'SIMULADA' : null
  return (
    <div className="mx-auto w-full max-w-sm">
      {/* La ranura de la impresora: el papel sale de detrás. */}
      <div aria-hidden className="h-2 rounded-full bg-(--visor)" />
      <div className="overflow-hidden px-2.5">
        <article aria-label={`Tirilla de la venta ${venta.numero}`} className={`papel corte relative -mt-1 px-5 pt-6 font-mono text-[13px] leading-[1.6] ${imprimir ? 'imprimir' : ''}`}>
          <header className="text-center">
            <p className="letra-letrero font-sans text-lg leading-tight">{infoNegocio(negocio).nombre}</p>
            <p>Tienda de ejemplo</p>
            <p>N.º {venta.numero} · {formatearFecha(venta.fecha)} · {formatearHora(venta.fecha)}</p>
            {mesa && <p>{mesa.nombre}</p>}
          </header>

          <ul className="my-3 flex flex-col gap-1.5 border-y border-dashed border-borde py-3">
            {venta.lineas.map((l, i) => {
              const pesa = estado.productos.find(p => p.id === l.productoId)?.control === 'peso'
              return (
                <li key={i}>
                  <p>{l.nombre}</p>
                  <p className="flex justify-between gap-4">
                    <span className="text-texto-2">{cantidad.format(l.cantidad)}{pesa ? ' kg' : ''} × {formatearPesos(l.precioUnitario)}</span>
                    <span>{formatearPesos(l.total)}</span>
                  </p>
                  {l.imei && <p className="text-texto-2">IMEI {agruparImei(l.imei)}</p>}
                  {l.garantiaHasta && <p className="text-texto-2">Garantía hasta {formatearFecha(l.garantiaHasta)}</p>}
                </li>
              )
            })}
          </ul>

          <dl>
            <Fila izq="TOTAL" der={formatearPesos(venta.total)} fuerte />
            <Fila izq="IVA incluido" der={formatearPesos(iva)} />
            {venta.pagos.map((p, i) => <Fila key={i} izq={NOMBRE_MEDIO[p.medio]} der={formatearPesos(p.monto)} />)}
            {venta.vueltas > 0 && <Fila izq="Vueltas" der={formatearPesos(venta.vueltas)} />}
          </dl>

          {cliente && <p className="mt-3 border-t border-dashed border-borde pt-3">{cliente.nombre} queda debiendo {formatearPesos(Math.max(0, saldoDe(cliente)))}</p>}
          {venta.anulada && <p className="mt-3 border-t border-dashed border-borde pt-3">Motivo: {venta.anulada.motivo}</p>}
          <p className="mt-3 text-center text-texto-2">{venta.factura ? `Factura ${venta.factura.numero}` : 'Comprobante de la demo. No es una factura.'}</p>

          {sello && (
            <p className={`sello mx-auto mb-1 mt-6 w-[9.5rem] rounded border-[3px] py-0.5 text-center font-sans text-xl font-extrabold tracking-wide ${venta.anulada ? 'border-[oklch(0.5_0.18_27)] text-[oklch(0.5_0.18_27)]' : 'border-[oklch(0.48_0.1_70)] text-[oklch(0.48_0.1_70)]'}`}>
              {sello}
            </p>
          )}
        </article>
      </div>
    </div>
  )
}
