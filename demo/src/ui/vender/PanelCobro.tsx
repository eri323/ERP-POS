'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Plus, X } from 'lucide-react'
import type { MedioPago, Negocio, Pago } from '@/dominio/tipos'
import { calcularCambio, formatearPesos } from '@/dominio/plata'
import { parsearPesos } from './lineas'

const MEDIOS: { id: MedioPago; nombre: string }[] = [
  { id: 'efectivo', nombre: 'Efectivo' },
  { id: 'tarjeta', nombre: 'Tarjeta' },
  { id: 'transferencia', nombre: 'Transferencia' },
  { id: 'retoma', nombre: 'Retoma' },
]

interface Fila { medio: MedioPago; texto: string }

interface Props {
  negocio: Negocio
  total: number
  enviando: boolean
  error: string
  onVolver: () => void
  onConfirmar: (pagos: Pago[]) => void
}

/** Billetes sugeridos para efectivo: el siguiente múltiplo de 10.000, 20.000, 50.000 y 100.000. */
function billetes(falta: number): number[] {
  const s = [10000, 20000, 50000, 100000].map(m => Math.ceil(falta / m) * m).filter(v => v > falta)
  return [...new Set(s)].slice(0, 3)
}

const conPuntos = (n: number) => (n ? new Intl.NumberFormat('es-CO').format(n) : '')

export function PanelCobro({ negocio, total, enviando, error, onVolver, onConfirmar }: Props) {
  const [filas, setFilas] = useState<Fila[]>([{ medio: 'efectivo', texto: '' }])
  const primerMonto = useRef<HTMLInputElement>(null)
  useEffect(() => { primerMonto.current?.focus() }, [])

  const medios = MEDIOS.filter(m => m.id !== 'retoma' || negocio === 'celulares')
  const pagos: Pago[] = filas.map(f => ({ medio: f.medio, monto: parsearPesos(f.texto) }))
  const { faltan, vueltas } = calcularCambio(total, pagos)
  const efectivo = pagos.filter(p => p.medio === 'efectivo').reduce((s, p) => s + p.monto, 0)
  const vueltasSinEfectivo = vueltas > efectivo
  const pagadoAntes = pagos.slice(0, -1).reduce((s, p) => s + p.monto, 0)
  const sugeridos = filas[filas.length - 1].medio === 'efectivo' ? billetes(total - pagadoAntes) : []

  const cambiar = (i: number, f: Partial<Fila>) => setFilas(fs => fs.map((x, j) => (j === i ? { ...x, ...f } : x)))
  const fijarUltimo = (monto: number) => cambiar(filas.length - 1, { texto: conPuntos(monto) })
  const exacto = () => fijarUltimo(Math.max(0, total - pagadoAntes))
  const puedeConfirmar = faltan === 0 && !vueltasSinEfectivo && !enviando

  return (
    <form
      className="flex h-full flex-col gap-5"
      onSubmit={ev => { ev.preventDefault(); if (puedeConfirmar) onConfirmar(pagos.filter(p => p.monto > 0)) }}
      onKeyDown={ev => { if (ev.key === 'Escape') onVolver() }}
    >
      <div className="flex items-baseline justify-between">
        <button type="button" onClick={onVolver} className="-ml-2 flex h-9 items-center gap-1.5 rounded-control px-2 text-sm font-medium text-texto-2 transition-colors hover:bg-panel hover:text-texto">
          <ArrowLeft aria-hidden className="size-4" /> Volver al carrito <kbd className="tecla ml-1">Esc</kbd>
        </button>
        <p className="text-sm font-medium text-texto-2">Total</p>
      </div>
      <p className="cifra -mt-4 text-right text-3xl font-bold tracking-tight whitespace-nowrap">{formatearPesos(total)}</p>

      <div className="flex flex-col gap-4">
        {filas.map((f, i) => (
          <fieldset key={i} className="entrar min-w-0 rounded-panel bg-panel p-3">
            <legend className="sr-only">Pago {i + 1}</legend>
            <div role="radiogroup" aria-label={`Medio del pago ${i + 1}`} className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-1.5">
              {medios.map(m => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={f.medio === m.id}
                  onClick={() => cambiar(i, { medio: m.id })}
                  className={`h-10 min-w-0 truncate rounded-control px-2 text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 ease-out-quart ${f.medio === m.id ? 'boton-primario' : 'text-texto-2 hover:bg-superficie hover:text-texto'}`}
                >
                  {m.nombre}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <label htmlFor={`monto-${i}`} className="sr-only">Monto {i + 1}</label>
              <span aria-hidden className="text-xl text-texto-2">$</span>
              <input
                ref={i === 0 ? primerMonto : undefined}
                id={`monto-${i}`}
                aria-label={`Monto ${i + 1}`}
                inputMode="numeric"
                autoComplete="off"
                value={f.texto}
                onChange={ev => cambiar(i, { texto: conPuntos(parsearPesos(ev.target.value)) })}
                placeholder="0"
                className="campo cifra h-12 min-w-0 flex-1 rounded-control px-3 text-right text-xl font-semibold"
              />
              {filas.length > 1 && (
                <button type="button" aria-label={`Quitar pago ${i + 1}`} onClick={() => setFilas(fs => fs.filter((_, j) => j !== i))} className="grid size-10 place-items-center rounded-control text-texto-2 transition-colors hover:bg-peligro-suave hover:text-peligro"><X aria-hidden className="size-4" /></button>
              )}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={exacto} className="boton-secundario h-10 rounded-full px-4 text-sm font-medium">Valor exacto</button>
        {sugeridos.map(b => (
          <button key={b} type="button" onClick={() => fijarUltimo(b)} className="boton-secundario cifra h-10 rounded-full px-4 text-sm font-medium">{formatearPesos(b)}</button>
        ))}
        {filas.length < 3 && (
          <button type="button" onClick={() => setFilas(fs => [...fs, { medio: 'tarjeta', texto: faltan ? conPuntos(faltan) : '' }])} className="flex h-10 items-center gap-1 rounded-full px-3 text-sm font-medium text-texto-2 transition-colors hover:bg-panel hover:text-texto">
            <Plus aria-hidden className="size-4" /> Dividir pago
          </button>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-3">
        <p data-testid="cambio" aria-live="polite" className="cifra flex flex-col items-end">
          <span className={`text-sm font-medium ${faltan > 0 ? 'text-peligro' : vueltas > 0 ? 'text-exito' : 'text-texto-2'}`}>
            {faltan > 0 ? 'Faltan' : vueltas > 0 ? 'Vueltas' : 'Sin vueltas'}
          </span>{' '}
          {(faltan > 0 || vueltas > 0) && (
            <span className={`font-bold leading-none ${faltan > 0 ? 'text-2xl text-peligro' : 'text-3xl text-exito whitespace-nowrap'}`}>{formatearPesos(faltan || vueltas)}</span>
          )}
        </p>
        {vueltasSinEfectivo && <p className="text-right text-sm text-peligro">Las vueltas solo pueden salir del efectivo.</p>}
        {error && <p role="alert" className="rounded-control bg-peligro-suave px-3 py-2 font-medium text-peligro">{error}</p>}
        <button type="submit" disabled={!puedeConfirmar} className="boton-primario h-14 rounded-panel text-lg font-semibold">
          {enviando ? 'Registrando…' : 'Confirmar venta'}
        </button>
      </div>
    </form>
  )
}
