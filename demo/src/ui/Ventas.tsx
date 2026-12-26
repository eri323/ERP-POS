'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { formatearPesos } from '@/dominio/plata'
import type { EstadoNegocio, Venta } from '@/dominio/tipos'
import { formatearFecha } from '@/dominio/vender'
import { Cargando } from './Cargando'
import { formatearHora } from './fechas'
import { NOMBRE_MEDIO } from './negocios'
import { useAccion, useEstadoDemo } from './ProveedorEstado'
import { PanelFactura } from './vender/PanelFactura'
import { Tirilla } from './vender/Tirilla'

function resumir(v: Venta): string {
  const [primera, ...resto] = v.lineas
  return resto.length ? `${primera.nombre} y ${resto.length} más` : primera.nombre
}

export function Ventas() {
  const { estado, resumen, negocio } = useEstadoDemo()
  const [elegida, setElegida] = useState<string | null>(null)
  if (!estado || !resumen) return <Cargando />

  const ventas = estado.ventas.toReversed()
  // En pantallas grandes siempre hay una a la vista; en el celular se abre al tocarla.
  const venta = ventas.find(v => v.id === elegida) ?? ventas[0]

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 content-start items-start gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
      <section aria-labelledby="titulo-ventas" className={elegida ? 'hidden lg:block' : ''}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h1 id="titulo-ventas" className="text-2xl font-semibold">Ventas</h1>
          <p className="text-texto-2">Hoy: {resumen.numeroVentas} por <span className="cifra font-semibold text-texto">{formatearPesos(resumen.totalVendido)}</span></p>
        </div>
        {ventas.length === 0
          ? (
            <p className="mt-6 text-lg text-texto-2">
              Todavía no has vendido nada en esta demo. <Link href={`/${negocio}/vender`} className="font-semibold text-acento underline underline-offset-4">Haz la primera venta</Link>
            </p>
          )
          : (
            <ul aria-label="Ventas" className="tarjeta mt-4 divide-y divide-borde overflow-hidden">
              {ventas.map(v => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => setElegida(v.id)}
                    aria-current={v.id === venta.id ? 'true' : undefined}
                    className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3 text-left -outline-offset-2 hover:bg-acento-suave ${v.id === venta.id ? 'lg:bg-acento-suave' : ''}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium"><span className="cifra">N.º {v.numero}</span> {resumir(v)}</span>
                      <span className="block truncate text-sm text-texto-2">
                        {formatearFecha(v.fecha)}, {formatearHora(v.fecha)} · {[...new Set(v.pagos.map(p => NOMBRE_MEDIO[p.medio]))].join(' y ')}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className={`letra-visor block text-xl ${v.anulada ? 'text-texto-2 line-through' : ''}`}>{formatearPesos(v.total)}</span>
                      {v.anulada && <span className="text-sm font-semibold text-peligro">Anulada</span>}
                      {v.factura && <span className="text-sm text-texto-2">{v.factura.simulada ? 'Factura simulada' : 'Facturada'}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
      </section>
      {venta && <Detalle key={venta.id} venta={venta} estado={estado} oculto={!elegida} onVolver={() => setElegida(null)} />}
    </main>
  )
}

function Detalle({ venta, estado, oculto, onVolver }: { venta: Venta; estado: EstadoNegocio; oculto: boolean; onVolver: () => void }) {
  const { negocio } = useEstadoDemo()
  const [anulando, setAnulando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const { enviar, enviando, error } = useAccion('/api/anular')
  const delTurno = estado.caja.turno !== null && venta.turno === estado.caja.turno.numero

  return (
    <section aria-label={`Venta ${venta.numero}`} className={`flex flex-col gap-4 lg:sticky lg:top-22 ${oculto ? 'hidden lg:flex' : ''}`}>
      <button type="button" onClick={onVolver} className="boton-quieto flex h-11 items-center gap-2 self-start px-2 lg:hidden"><ArrowLeft aria-hidden className="size-4" /> Volver a las ventas</button>
      <Tirilla venta={venta} negocio={negocio} estado={estado} />
      {!venta.anulada && <PanelFactura venta={venta} />}
      {!venta.anulada && !venta.factura && (delTurno
        ? anulando
          ? (
            <form onSubmit={async ev => { ev.preventDefault(); if (await enviar({ ventaId: venta.id, motivo })) setAnulando(false) }} className="tarjeta flex flex-col gap-3 p-4">
              <label className="block">
                <span className="text-sm font-medium">¿Por qué la anulas?</span>
                <input autoFocus value={motivo} onChange={ev => setMotivo(ev.target.value)} maxLength={80} placeholder="Se cobró el producto equivocado" className="campo mt-1 h-12 w-full px-3 placeholder:text-texto-2" />
              </label>
              <p className="text-sm text-texto-2">Los productos vuelven al inventario. La venta queda en la lista, marcada como anulada.</p>
              {error && <p role="alert" className="font-medium text-peligro">{error}</p>}
              <div className="flex gap-2">
                <button type="submit" disabled={enviando || !motivo.trim()} className="h-11 flex-1 rounded-control bg-peligro px-4 font-semibold text-sobre-acento disabled:opacity-50">Anular venta {venta.numero}</button>
                <button type="button" onClick={() => setAnulando(false)} className="boton-secundario h-11 px-4">Cancelar</button>
              </div>
            </form>
          )
          : <button type="button" onClick={() => setAnulando(true)} className="boton-quieto h-11 px-4">Anular esta venta</button>
        : <p className="text-sm text-texto-2">Es de un turno de caja ya cerrado, así que no se puede anular.</p>)}
    </section>
  )
}
