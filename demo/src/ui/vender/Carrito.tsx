'use client'

import { AlertCircle, Minus, Plus, ShieldCheck, X } from 'lucide-react'
import type { EstadoNegocio } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { formatearFecha } from '@/dominio/vender'
import { agruparImei, type FilaCarrito } from './lineas'

interface Props {
  filas: FilaCarrito[]
  estado: EstadoNegocio
  recienAgregada?: string
  soloLectura?: boolean
  onCantidad?: (clave: string, cantidad: number) => void
  onPresentacion?: (clave: string, presentacionId: string) => void
  onQuitar?: (clave: string) => void
}

const kg = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })

export function Carrito({ filas, estado, recienAgregada, soloLectura, onCantidad, onPresentacion, onQuitar }: Props) {
  return (
    <ul aria-label="Carrito" className="divide-y divide-borde">
      {filas.map(({ linea, venta, error }) => {
        const p = estado.productos.find(x => x.id === linea.productoId)
        if (!p) return null
        const pr = p.presentaciones.find(x => x.id === linea.presentacionId) ?? p.presentaciones[0]
        const impConsumo = p.impConsumoIlustrativo ? p.impConsumoIlustrativo * linea.cantidad * pr.factor : 0
        return (
          <li
            key={linea.clave}
            className={`grid grid-cols-[auto_minmax(0,1fr)_2.5rem] items-center gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto_7.5rem_2.5rem] sm:gap-y-1 py-3.5 pl-4 pr-2 transition-[background-color] sm:pl-5 ${error ? 'bg-peligro-suave shadow-[inset_3px_0_0_var(--color-peligro)]' : 'hover:bg-fondo'} ${linea.clave === recienAgregada ? 'linea-nueva' : ''}`}
          >
            <div className="col-span-3 min-w-0 sm:col-span-1">
              <p className="truncate font-medium">{p.nombre}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-texto-2">
                {linea.imei && <span className="font-mono">IMEI {agruparImei(linea.imei)}</span>}
                {p.presentaciones.length > 1 && !soloLectura && onPresentacion
                  ? (
                    <select
                      aria-label={`Presentación de ${p.nombre}`}
                      value={linea.presentacionId}
                      onChange={ev => onPresentacion?.(linea.clave, ev.target.value)}
                      className="campo h-8 rounded-lg px-2 text-sm text-texto"
                    >
                      {p.presentaciones.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                    </select>
                  )
                  : p.presentaciones.length > 1 && <span>{pr.nombre}</span>}
                <span className="cifra">{formatearPesos(pr.precio)}{p.control === 'peso' ? ' / kg' : ''}</span>
                {venta?.garantiaHasta && (
                  <span className="flex items-center gap-1 text-exito"><ShieldCheck aria-hidden className="size-4" />Garantía hasta {formatearFecha(venta.garantiaHasta)}</span>
                )}
              </div>
              {impConsumo > 0 && <p className="mt-1 text-xs text-texto-2">Imp. consumo (ilustrativo, no va en la factura): <span className="cifra">{formatearPesos(impConsumo)}</span></p>}
              {error && (
                <p role="alert" className="mt-1.5 flex items-center gap-1.5 font-semibold text-peligro">
                  <AlertCircle aria-hidden className="size-4 shrink-0" /> {error}
                </p>
              )}
            </div>

            <div className="justify-self-start sm:justify-self-end">
              {p.control === 'peso' && <span className="cifra">{kg.format(linea.cantidad)} kg</span>}
              {p.control === 'serial' && <span className="cifra text-texto-2">1</span>}
              {(p.control === 'cantidad' || p.control === 'sin_inventario') && (soloLectura || !onCantidad
                ? <span className="cifra">{linea.cantidad}</span>
                : (
                  <div className="flex items-center rounded-control border border-borde bg-superficie shadow-[var(--sombra-1)]">
                    <button type="button" aria-label={`Una menos de ${p.nombre}`} disabled={linea.cantidad <= 1} onClick={() => onCantidad?.(linea.clave, linea.cantidad - 1)} className="grid size-9 place-items-center rounded-l-control text-texto-2 transition-colors hover:bg-panel hover:text-texto disabled:opacity-40 disabled:hover:bg-transparent"><Minus aria-hidden className="size-4" /></button>
                    <span className="cifra w-8 text-center font-medium" aria-label={`Cantidad: ${linea.cantidad}`}>{linea.cantidad}</span>
                    <button type="button" aria-label={`Una más de ${p.nombre}`} onClick={() => onCantidad?.(linea.clave, linea.cantidad + 1)} className="grid size-9 place-items-center rounded-r-control text-texto-2 transition-colors hover:bg-panel hover:text-texto"><Plus aria-hidden className="size-4" /></button>
                  </div>
                ))}
            </div>

            <p className="cifra text-right text-lg font-semibold">{venta ? formatearPesos(venta.total) : ''}</p>

            {!soloLectura
              ? <button type="button" aria-label={`Quitar ${p.nombre}`} onClick={() => onQuitar?.(linea.clave)} className="grid size-9 place-items-center rounded-control text-texto-2 transition-colors hover:bg-peligro-suave hover:text-peligro"><X aria-hidden className="size-4" /></button>
              : <span />}
          </li>
        )
      })}
    </ul>
  )
}
