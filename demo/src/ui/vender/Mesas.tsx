'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Clock } from 'lucide-react'
import type { EstadoNegocio, LineaCarrito, Mesa, Pago, Venta } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { cotizar } from '@/dominio/vender'
import { useEstadoDemo } from '../useEstadoDemo'
import { Buscador } from './Buscador'
import { Carrito } from './Carrito'
import { PanelCobro } from './PanelCobro'
import { VentaCobrada } from './VentaCobrada'
import { alinearCotizacion, enviarVenta } from './lineas'

const hora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' })

type Paso = 'cuenta' | 'cobro' | 'cobrada'

export function Mesas() {
  const { estado, recargar } = useEstadoDemo('discoteca')
  const [abierta, setAbierta] = useState<string | null>(null)
  if (!estado) return <main aria-busy="true" className="mx-auto w-full max-w-[1440px] p-6"><div className="h-64 animate-pulse rounded-panel bg-panel" /></main>
  if (abierta) return <CuentaMesa key={abierta} estado={estado} mesaId={abierta} recargar={recargar} onVolver={() => setAbierta(null)} />
  return <Plano estado={estado} onAbrir={setAbierta} />
}

function Plano({ estado, onAbrir }: { estado: EstadoNegocio; onAbrir: (id: string) => void }) {
  const ahora = new Date()
  const ocupadas = estado.mesas.filter(m => m.cuenta.length > 0)
  const enMesas = ocupadas.reduce((s, m) => s + cotizar(estado, m.cuenta, ahora).total, 0)
  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-xl font-semibold">Mesas</h1>
        <p className="text-texto-2">
          {ocupadas.length} de {estado.mesas.length} ocupadas · por cobrar <span className="cifra font-semibold text-texto">{formatearPesos(enMesas)}</span>
        </p>
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {estado.mesas.map(m => <li key={m.id}><BotonMesa mesa={m} estado={estado} onAbrir={onAbrir} /></li>)}
      </ul>
    </main>
  )
}

function BotonMesa({ mesa, estado, onAbrir }: { mesa: Mesa; estado: EstadoNegocio; onAbrir: (id: string) => void }) {
  const ocupada = mesa.cuenta.length > 0
  const total = ocupada ? cotizar(estado, mesa.cuenta, new Date()).total : 0
  return (
    <button
      type="button"
      onClick={() => onAbrir(mesa.id)}
      className={`flex min-h-36 w-full flex-col gap-6 justify-between rounded-panel border p-4 text-left transition-colors duration-150 ease-out-quart ${ocupada ? 'border-acento bg-acento-suave hover:bg-acento-suave/70' : 'border-dashed border-borde-control bg-superficie hover:border-acento'}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-lg font-semibold">{mesa.nombre}</span>
        <span className={`text-sm font-medium ${ocupada ? 'text-acento' : 'text-texto-2'}`}>{ocupada ? 'Ocupada' : 'Libre'}</span>
      </span>
      {ocupada && (
        <span>
          <span className="cifra block text-2xl font-bold">{formatearPesos(total)}</span>
          {mesa.abiertaEn && <span className="mt-1 flex items-center gap-1 text-sm text-texto-2"><Clock aria-hidden className="size-3.5" />desde las {hora.format(new Date(mesa.abiertaEn))}</span>}
        </span>
      )}
    </button>
  )
}

function CuentaMesa({ estado, mesaId, recargar, onVolver }: { estado: EstadoNegocio; mesaId: string; recargar: () => Promise<void>; onVolver: () => void }) {
  const mesaServidor = estado.mesas.find(m => m.id === mesaId)!
  const [mesa, setMesa] = useState<Mesa>(mesaServidor)
  const [paso, setPaso] = useState<Paso>('cuenta')
  const [aviso, setAviso] = useState('')
  const [venta, setVenta] = useState<Venta | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const idVenta = useRef('')
  const buscador = useRef<HTMLInputElement>(null)

  // Si otro equipo cambió la mesa (otro mesero), se toma la versión del servidor.
  useEffect(() => { if (paso === 'cuenta') setMesa(mesaServidor) }, [mesaServidor, paso])

  const cot = cotizar(estado, mesa.cuenta, new Date())
  const filas = alinearCotizacion(mesa.cuenta.map((l, i) => ({ ...l, clave: `${mesaId}-${i}` })), cot)
  const enfocar = () => requestAnimationFrame(() => buscador.current?.focus())

  async function accion(cuerpo: object) {
    try {
      const r = await fetch(`/api/mesas/${mesaId}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
      const b = await r.json()
      if (!r.ok) return setAviso(b.error ?? 'No se pudo cambiar la cuenta')
      setAviso('')
      setMesa(b)
      recargar()
    } catch {
      setAviso('Sin conexión con el servidor de la demo')
    }
  }

  const abrirCobro = useCallback(() => {
    if (mesa.cuenta.length === 0) return
    idVenta.current = crypto.randomUUID()
    setError('')
    setPaso('cobro')
  }, [mesa.cuenta.length])

  useEffect(() => {
    const alTecla = (ev: KeyboardEvent) => {
      if (ev.key !== 'F2') return
      ev.preventDefault()
      if (paso === 'cuenta') abrirCobro()
      if (paso === 'cobrada') onVolver()
    }
    window.addEventListener('keydown', alTecla)
    return () => window.removeEventListener('keydown', alTecla)
  }, [paso, abrirCobro, onVolver])

  async function confirmar(pagos: Pago[]) {
    setEnviando(true)
    const r = await enviarVenta({ negocio: 'discoteca', id: idVenta.current, lineas: mesa.cuenta, pagos, mesaId })
    setEnviando(false)
    if ('error' in r) return setError(r.error)
    setVenta(r.venta)
    setPaso('cobrada')
    recargar()
  }

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <section aria-label={`Cuenta de ${mesa.nombre}`} className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onVolver} hidden={paso === 'cobrada'} className="-ml-2 flex h-9 items-center gap-1 rounded-control px-2 text-sm text-texto-2 hover:bg-borde/50 hover:text-texto">
            <ArrowLeft aria-hidden className="size-4" /> Volver a las mesas
          </button>
          <h1 className="text-lg font-semibold">
            {mesa.nombre}
            {mesa.abiertaEn && <span className="ml-2 text-sm font-normal text-texto-2">abierta desde las {hora.format(new Date(mesa.abiertaEn))}</span>}
          </h1>
        </div>

        {paso === 'cuenta' && (
          <>
            <Buscador ref={buscador} estado={estado} imeisEnCarrito={[]} onEnfocar={enfocar} onAgregar={(l: LineaCarrito) => { accion({ accion: 'agregar', linea: l }); enfocar() }} />
            {aviso && <p role="alert" className="rounded-control bg-peligro-suave px-3 py-2 font-medium text-peligro">{aviso}</p>}
          </>
        )}

        {mesa.cuenta.length === 0 && paso === 'cuenta'
          ? <p className="rounded-panel border border-dashed border-borde-control px-6 py-12 text-center text-texto-2">La mesa está libre. Lo primero que pidan abre la cuenta.</p>
          : (
            <Carrito
              filas={venta ? venta.lineas.map((l, i) => ({ linea: { ...l, clave: `v${i}` }, venta: l })) : filas}
              estado={estado}
              soloLectura={paso !== 'cuenta'}
              onQuitar={clave => accion({ accion: 'quitar', indice: Number(clave.split('-').pop()) })}
            />
          )}
      </section>

      <aside aria-label="Cobro" className="flex flex-col gap-5 border-t border-borde bg-panel p-4 sm:p-6 lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:border-l lg:border-t-0">
        {paso === 'cuenta' && (
          <>
            <p className="text-sm text-texto-2">Cuenta de {mesa.nombre}</p>
            <p data-testid="total" className="cifra -mt-3 text-right text-3xl font-bold">{formatearPesos(cot.total)}</p>
            <p className="text-sm text-texto-2">El inventario se descuenta al cerrar la cuenta.</p>
            <button
              type="button"
              disabled={mesa.cuenta.length === 0}
              onClick={abrirCobro}
              aria-keyshortcuts="F2"
              className="mt-auto flex h-14 items-center justify-center gap-3 rounded-panel bg-acento text-lg font-semibold text-sobre-acento hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Cerrar cuenta <kbd className="rounded border border-sobre-acento/40 px-1.5 font-mono text-sm font-normal">F2</kbd>
            </button>
          </>
        )}
        {paso === 'cobro' && <PanelCobro negocio="discoteca" total={cot.total} enviando={enviando} error={error} onVolver={() => setPaso('cuenta')} onConfirmar={confirmar} />}
        {paso === 'cobrada' && venta && <VentaCobrada venta={venta} negocio="discoteca" onFacturada={recargar} siguiente="Volver a las mesas" onSiguiente={onVolver} />}
      </aside>
    </main>
  )
}
