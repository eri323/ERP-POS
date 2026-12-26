'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Plus, X } from 'lucide-react'
import type { EstadoNegocio, MedioPago, Pago } from '@/dominio/tipos'
import { saldoDe } from '@/dominio/fiado'
import { calcularCambio, formatearPesos } from '@/dominio/plata'
import { NOMBRE_MEDIO } from '../negocios'
import { useEstadoDemo } from '../ProveedorEstado'
import { Visor } from '../Visor'
import { parsearPesos } from './lineas'

interface Fila { medio: MedioPago; texto: string }

interface Props {
  estado: EstadoNegocio
  total: number
  enviando: boolean
  error: string
  volverA: string
  onVolver: () => void
  onConfirmar: (pagos: Pago[], clienteId?: string) => void
}

/** Billetes sugeridos para efectivo: el siguiente múltiplo de 10.000, 20.000, 50.000 y 100.000. */
function billetes(falta: number): number[] {
  const s = [10000, 20000, 50000, 100000].map(m => Math.ceil(falta / m) * m).filter(v => v > falta)
  return [...new Set(s)].slice(0, 3)
}

const conPuntos = (n: number) => (n ? new Intl.NumberFormat('es-CO').format(n) : '')

export function PanelCobro({ estado, total, enviando, error, volverA, onVolver, onConfirmar }: Props) {
  const { negocio } = useEstadoDemo()
  const [filas, setFilas] = useState<Fila[]>([{ medio: 'efectivo', texto: '' }])
  const [clienteId, setClienteId] = useState('')
  const primerMonto = useRef<HTMLInputElement>(null)
  useEffect(() => { primerMonto.current?.focus() }, [])

  const medios: MedioPago[] = ['efectivo', 'tarjeta', 'transferencia', ...estado.modulos]
  const pagos: Pago[] = filas.map(f => ({ medio: f.medio, monto: parsearPesos(f.texto) }))
  const { faltan, vueltas } = calcularCambio(total, pagos)
  const efectivo = pagos.filter(p => p.medio === 'efectivo').reduce((s, p) => s + p.monto, 0)
  const vueltasSinEfectivo = vueltas > efectivo
  const pagadoAntes = pagos.slice(0, -1).reduce((s, p) => s + p.monto, 0)
  const sugeridos = filas[filas.length - 1].medio === 'efectivo' ? billetes(total - pagadoAntes) : []

  const fiado = pagos.filter(p => p.medio === 'fiado').reduce((s, p) => s + p.monto, 0)
  const hayFiado = filas.some(f => f.medio === 'fiado')
  const cliente = estado.clientes.find(c => c.id === clienteId)
  const cupoLibre = cliente ? Math.max(0, cliente.cupo - saldoDe(cliente)) : 0
  const fiadoListo = fiado === 0 || (!!cliente && fiado <= cupoLibre)
  const cajaAbierta = estado.caja.turno !== null

  const cambiar = (i: number, f: Partial<Fila>) => setFilas(fs => fs.map((x, j) => (j === i ? { ...x, ...f } : x)))
  const fijarUltimo = (monto: number) => cambiar(filas.length - 1, { texto: conPuntos(monto) })
  const exacto = () => fijarUltimo(Math.max(0, total - pagadoAntes))
  const puedeConfirmar = faltan === 0 && !vueltasSinEfectivo && fiadoListo && cajaAbierta && !enviando

  /** Lo que no es efectivo casi siempre se paga exacto: se llena solo. La retoma sí hay que tasarla. */
  function elegirMedio(i: number, medio: MedioPago) {
    const falta = total - pagos.reduce((s, p, j) => (j === i ? s : s + p.monto), 0)
    const llenar = filas[i].texto === '' && medio !== 'efectivo' && medio !== 'retoma'
    cambiar(i, llenar ? { medio, texto: conPuntos(Math.max(0, falta)) } : { medio })
  }

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={ev => { ev.preventDefault(); if (puedeConfirmar) onConfirmar(pagos.filter(p => p.monto > 0), fiado > 0 ? clienteId : undefined) }}
      onKeyDown={ev => { if (ev.key === 'Escape') onVolver() }}
    >
      <Visor etiqueta="Total a cobrar" valor={total} />

      <div className="flex flex-col gap-4">
        {filas.map((f, i) => (
          <fieldset key={i} className="min-w-0">
            <legend className="sr-only">Pago {i + 1}</legend>
            <div role="radiogroup" aria-label={`Medio del pago ${i + 1}`} className={`grid gap-1.5 ${medios.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {medios.map(m => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={f.medio === m}
                  onClick={() => elegirMedio(i, m)}
                  className={`h-11 min-w-0 px-1 text-[15px] ${f.medio === m ? 'boton-primario' : 'boton-secundario'}`}
                >
                  {NOMBRE_MEDIO[m]}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                ref={i === 0 ? primerMonto : undefined}
                id={`monto-${i}`}
                aria-label={`Monto ${i + 1}`}
                inputMode="numeric"
                autoComplete="off"
                value={f.texto}
                onChange={ev => cambiar(i, { texto: conPuntos(parsearPesos(ev.target.value)) })}
                onKeyDown={ev => {
                  // Enter con el campo vacío es «pagó exacto»; el siguiente Enter confirma.
                  if (ev.key === 'Enter' && f.texto === '' && i === filas.length - 1) { ev.preventDefault(); exacto() }
                }}
                placeholder={i === filas.length - 1 ? 'Enter si paga exacto' : '0'}
                className="campo letra-visor h-14 min-w-0 flex-1 px-3 text-right text-2xl placeholder:text-base placeholder:font-normal placeholder:text-texto-2"
              />
              {filas.length > 1 && (
                <button type="button" aria-label={`Quitar pago ${i + 1}`} onClick={() => setFilas(fs => fs.filter((_, j) => j !== i))} className="boton-quieto grid size-11 place-items-center"><X aria-hidden className="size-4" /></button>
              )}
            </div>
          </fieldset>
        ))}
      </div>

      {hayFiado && (
        <label className="block">
          <span className="text-sm font-medium">¿A quién le fías?</span>
          <select value={clienteId} onChange={ev => setClienteId(ev.target.value)} className="campo mt-1 h-12 w-full px-2.5">
            <option value="">Elige un cliente</option>
            {estado.clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}, cupo libre {formatearPesos(Math.max(0, c.cupo - saldoDe(c)))}</option>)}
          </select>
          {cliente && fiado > cupoLibre && <span className="mt-1.5 block font-medium text-peligro">A {cliente.nombre} solo le quedan {formatearPesos(cupoLibre)} de cupo. Cobra el resto con otro medio.</span>}
        </label>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={exacto} className="boton-secundario h-11 px-3.5 text-[15px]">Valor exacto</button>
        {sugeridos.map(b => (
          <button key={b} type="button" onClick={() => fijarUltimo(b)} className="boton-secundario cifra h-11 px-3.5 text-[15px]">{formatearPesos(b)}</button>
        ))}
        {filas.length < 3 && (
          <button type="button" onClick={() => setFilas(fs => [...fs, { medio: 'tarjeta', texto: conPuntos(faltan) }])} className="boton-quieto flex h-11 items-center gap-1 px-2.5 text-[15px]">
            <Plus aria-hidden className="size-4" /> Dividir pago
          </button>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-2">
        <p data-testid="cambio" aria-live="polite" className={`flex items-baseline justify-between gap-3 ${faltan > 0 ? 'text-peligro' : vueltas > 0 ? 'text-exito' : 'text-texto-2'}`}>
          <span className="font-semibold">{faltan > 0 ? 'Faltan' : vueltas > 0 ? 'Vueltas' : 'Pago exacto'}</span>{' '}
          {(faltan > 0 || vueltas > 0) && <span className="letra-visor text-[2.5rem] leading-none whitespace-nowrap">{formatearPesos(faltan || vueltas)}</span>}
        </p>
        {vueltasSinEfectivo && <p className="font-medium text-peligro">Las vueltas solo pueden salir del efectivo.</p>}
        {!cajaAbierta && <p className="font-medium text-peligro">La caja está cerrada. <Link href={`/${negocio}/caja`} className="underline underline-offset-4">Ábrela para cobrar</Link></p>}
        {error && <p role="alert" className="rounded-control bg-peligro-suave px-3 py-2 font-medium text-peligro">{error}</p>}
        <button type="submit" disabled={!puedeConfirmar} className="boton-primario h-14 text-lg">{enviando ? 'Registrando…' : 'Confirmar venta'}</button>
        <button type="button" onClick={onVolver} className="boton-quieto flex h-11 items-center justify-center gap-2">
          <ArrowLeft aria-hidden className="size-4" /> {volverA} <kbd className="tecla">Esc</kbd>
        </button>
      </div>
    </form>
  )
}
