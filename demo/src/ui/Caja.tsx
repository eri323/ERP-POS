'use client'

import { useState } from 'react'
import { resumenCaja } from '@/dominio/caja'
import { formatearPesos } from '@/dominio/plata'
import type { CierreCaja, EstadoNegocio, MedioPago, Turno } from '@/dominio/tipos'
import { formatearFecha } from '@/dominio/vender'
import { CampoPesos } from './CampoPesos'
import { Cargando } from './Cargando'
import { formatearHora } from './fechas'
import { NOMBRE_MEDIO } from './negocios'
import { useAccion, useEstadoDemo } from './ProveedorEstado'
import { parsearPesos } from './vender/lineas'
import { Visor } from './Visor'

const DENOMINACIONES = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50]

function cuadre(diferencia: number): { texto: string; clase: string } {
  if (diferencia === 0) return { texto: 'Cuadra', clase: 'text-exito' }
  return diferencia > 0
    ? { texto: `Sobran ${formatearPesos(diferencia)}`, clase: 'text-aviso' }
    : { texto: `Faltan ${formatearPesos(-diferencia)}`, clase: 'text-peligro' }
}

export function Caja() {
  const { estado } = useEstadoDemo()
  if (!estado) return <Cargando />
  const { turno, cierres } = estado.caja
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
      {turno ? <CajaAbierta key={turno.numero} estado={estado} turno={turno} /> : <CajaCerrada ultimo={cierres.at(-1)} />}
      {cierres.length > 0 && <Cierres cierres={cierres} />}
    </main>
  )
}

function CajaAbierta({ estado, turno }: { estado: EstadoNegocio; turno: Turno }) {
  const r = resumenCaja(estado, turno)
  const [cuenta, setCuenta] = useState<Record<number, string>>({})
  const cierre = useAccion('/api/caja')
  const contado = DENOMINACIONES.reduce((s, d) => s + d * Number(cuenta[d] || 0), 0)
  const empezo = Object.values(cuenta).some(v => v !== '')
  const { texto, clase } = cuadre(contado - r.esperado)

  const filas: [string, number][] = [
    ['Base con la que abriste', r.base],
    ['Ventas en efectivo, sin las vueltas', r.ventasEfectivo],
    ['Plata que entró', r.entradas],
    ['Plata que salió', -r.salidas],
  ]

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
      <section aria-labelledby="contar" className="order-last lg:order-none">
        <h1 id="contar" className="text-2xl font-semibold">Contar y cerrar la caja</h1>
        <p className="mt-1 text-texto-2">Escribe cuántos billetes y monedas hay de cada uno. La cuenta se hace sola.</p>
        <form onSubmit={ev => { ev.preventDefault(); if (empezo) cierre.enviar({ accion: 'cerrar', monto: contado }) }}>
          <ul className="tarjeta mt-4 grid divide-y divide-borde sm:grid-cols-2 sm:gap-x-px sm:divide-y-0 sm:p-2">
            {DENOMINACIONES.map(d => (
              <li key={d} className="px-3 py-1.5">
                <label className="flex items-center gap-3">
                  <span className="letra-visor w-24 text-right text-lg">{formatearPesos(d)}</span>
                  <span aria-hidden className="text-texto-2">×</span>
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label={`Cuántos de ${formatearPesos(d)}`}
                    value={cuenta[d] ?? ''}
                    onChange={ev => setCuenta(c => ({ ...c, [d]: ev.target.value.replace(/\D/g, '').slice(0, 4) }))}
                    className="campo cifra h-11 w-20 px-2 text-right"
                  />
                  <span className="cifra ml-auto text-texto-2">{Number(cuenta[d] || 0) > 0 && formatearPesos(d * Number(cuenta[d]))}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p aria-live="polite" className="text-lg">
              Contaste <strong className="cifra">{formatearPesos(contado)}</strong>
              {empezo && <strong data-testid="cuadre" className={`cifra ml-3 ${clase}`}>{texto}</strong>}
            </p>
            <button type="submit" disabled={!empezo || cierre.enviando} className="boton-primario h-12 px-5">Cerrar caja</button>
          </div>
          {cierre.error && <p role="alert" className="mt-3 font-medium text-peligro">{cierre.error}</p>}
        </form>
      </section>

      <section aria-label="Lo que debe haber" className="flex flex-col gap-5">
        <Visor etiqueta="Debe haber en la caja" valor={r.esperado} nota={`desde ${formatearHora(turno.abiertaEn)}`} testId="esperado" />
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
          {filas.map(([nombre, monto]) => (
            <div key={nombre} className="contents"><dt className="text-texto-2">{nombre}</dt><dd className="cifra text-right font-medium">{nombre === 'Plata que salió' && monto !== 0 ? `− ${formatearPesos(-monto)}` : formatearPesos(Math.abs(monto))}</dd></div>
          ))}
          {r.otrosMedios.map(({ medio, monto }) => (
            <div key={medio} className="contents text-texto-2"><dt>{NOMBRE_MEDIO[medio as MedioPago]}, no está en el cajón</dt><dd className="cifra text-right">{formatearPesos(monto)}</dd></div>
          ))}
        </dl>
        <MoverPlata />
        {turno.movimientos.length > 0 && (
          <ul aria-label="Movimientos de la caja" className="divide-y divide-borde border-t border-borde">
            {turno.movimientos.toReversed().map((m, i) => (
              <li key={i} className="flex justify-between gap-4 py-2">
                <span>{m.motivo} <span className="text-sm text-texto-2">{formatearHora(m.en)}</span></span>
                <span className="cifra shrink-0 font-medium">{m.tipo === 'sale' ? '− ' : '+ '}{formatearPesos(m.monto)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function MoverPlata() {
  const [tipo, setTipo] = useState<'sale' | 'entra'>('sale')
  const [monto, setMonto] = useState('')
  const [motivo, setMotivo] = useState('')
  const { enviar, enviando, error } = useAccion('/api/caja')

  async function guardar(ev: React.FormEvent) {
    ev.preventDefault()
    if (await enviar({ accion: 'mover', tipo, monto: parsearPesos(monto), motivo })) { setMonto(''); setMotivo('') }
  }

  return (
    <form onSubmit={guardar} className="tarjeta flex flex-col gap-3 p-4">
      <h2 className="font-semibold">Sacar o meter plata</h2>
      <div role="radiogroup" aria-label="Movimiento" className="grid grid-cols-2 gap-1.5">
        {([['sale', 'Sale'], ['entra', 'Entra']] as const).map(([id, nombre]) => (
          <button key={id} type="button" role="radio" aria-checked={tipo === id} onClick={() => setTipo(id)} className={`h-11 ${tipo === id ? 'boton-primario' : 'boton-secundario'}`}>{nombre}</button>
        ))}
      </div>
      <CampoPesos etiqueta="¿Cuánto?" valor={monto} onCambio={setMonto} />
      <label className="block">
        <span className="text-sm font-medium">¿Para qué?</span>
        <input value={motivo} onChange={ev => setMotivo(ev.target.value)} maxLength={60} placeholder={tipo === 'sale' ? 'Pago al de las gaseosas' : 'Sencillo para vueltas'} className="campo mt-1 h-12 w-full px-3 placeholder:text-texto-2" />
      </label>
      {error && <p role="alert" className="font-medium text-peligro">{error}</p>}
      <button type="submit" disabled={enviando} className="boton-secundario h-11">{tipo === 'sale' ? 'Anotar la salida' : 'Anotar la entrada'}</button>
    </form>
  )
}

function CajaCerrada({ ultimo }: { ultimo?: CierreCaja }) {
  const [base, setBase] = useState('')
  const { enviar, enviando, error } = useAccion('/api/caja')
  return (
    <section aria-labelledby="abrir" className="max-w-md">
      <h1 id="abrir" className="text-2xl font-semibold">La caja está cerrada</h1>
      {ultimo && (
        <p className="mt-2 text-lg">
          Contaste {formatearPesos(ultimo.contado)} y debía haber {formatearPesos(ultimo.esperado)}. <strong className={cuadre(ultimo.diferencia).clase}>{cuadre(ultimo.diferencia).texto}</strong>
        </p>
      )}
      <form onSubmit={ev => { ev.preventDefault(); enviar({ accion: 'abrir', monto: parsearPesos(base) }) }} className="mt-6 flex flex-col gap-3">
        <CampoPesos etiqueta="¿Con cuánto efectivo empiezas?" valor={base} onCambio={setBase} />
        {error && <p role="alert" className="font-medium text-peligro">{error}</p>}
        <button type="submit" disabled={enviando || base === ''} className="boton-primario h-14 text-lg">Abrir caja</button>
      </form>
    </section>
  )
}

function Cierres({ cierres }: { cierres: CierreCaja[] }) {
  return (
    <section aria-labelledby="cierres" className="mt-10">
      <h2 id="cierres" className="text-lg font-semibold">Cierres anteriores</h2>
      <ul className="mt-2 divide-y divide-borde border-y border-borde">
        {cierres.toReversed().map(c => {
          const { texto, clase } = cuadre(c.diferencia)
          return (
            <li key={c.numero} className="flex flex-wrap justify-between gap-x-6 py-2.5">
              <span>Turno {c.numero} <span className="text-texto-2">{formatearFecha(c.cerradaEn)}, de {formatearHora(c.abiertaEn)} a {formatearHora(c.cerradaEn)}</span></span>
              <span className={`cifra font-semibold ${clase}`}>{texto}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
