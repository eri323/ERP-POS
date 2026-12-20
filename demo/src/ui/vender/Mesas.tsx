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
    <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Mesas</h1>
          <p className="mt-1 text-sm text-texto-2">Toca una mesa para abrir o seguir su cuenta.</p>
        </div>
        <p className="tarjeta px-4 py-2 text-sm text-texto-2">
          {ocupadas.length} de {estado.mesas.length} ocupadas · por cobrar <span className="cifra font-semibold text-texto">{formatearPesos(enMesas)}</span>
        </p>
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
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
      className={`group flex min-h-40 w-full flex-col justify-between gap-6 rounded-panel border p-5 text-left transition-[border-color,box-shadow,transform] duration-200 ease-out-quart hover:-translate-y-0.5 active:translate-y-0 ${ocupada ? 'border-acento/40 bg-superficie shadow-[var(--sombra-2),inset_0_3px_0_var(--acento)] hover:border-acento' : 'border-dashed border-borde-control/60 bg-superficie/50 hover:border-acento hover:bg-superficie hover:shadow-[var(--sombra-1)]'}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-lg font-semibold">{mesa.nombre}</span>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ocupada ? 'bg-acento-suave text-acento' : 'bg-panel text-texto-2'}`}><span aria-hidden className={`size-1.5 rounded-full ${ocupada ? 'bg-acento' : 'bg-texto-2/50'}`} />{ocupada ? 'Ocupada' : 'Libre'}</span>
      </span>
      {ocupada && (
        <span>
          <span className="cifra block text-2xl font-bold tracking-tight">{formatearPesos(total)}</span>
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
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_26rem]">
      <section aria-label={`Cuenta de ${mesa.nombre}`} className={`min-w-0 flex-col gap-5 p-4 sm:p-6 lg:flex lg:p-8 ${paso === 'cuenta' ? 'flex' : 'hidden'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onVolver} hidden={paso === 'cobrada'} className="-ml-2 flex h-9 items-center gap-1.5 rounded-control px-2 text-sm font-medium text-texto-2 transition-colors hover:bg-panel hover:text-texto">
            <ArrowLeft aria-hidden className="size-4" /> Volver a las mesas
          </button>
          <h1 className="text-xl font-semibold">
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
          ? <p className="rounded-panel border border-dashed border-borde bg-superficie/60 px-6 py-14 text-center text-texto-2">La mesa está libre. Lo primero que pidan abre la cuenta.</p>
          : (
            <div className="tarjeta entrar overflow-hidden">
            <Carrito
              filas={venta ? venta.lineas.map((l, i) => ({ linea: { ...l, clave: `v${i}` }, venta: l })) : filas}
              estado={estado}
              soloLectura={paso !== 'cuenta'}
              onQuitar={clave => accion({ accion: 'quitar', indice: Number(clave.split('-').pop()) })}
            />
            </div>
          )}
      </section>

      <aside aria-label="Cobro" className="flex flex-col gap-5 border-t border-borde bg-superficie p-4 sm:p-6 lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:border-l lg:border-t-0 lg:p-8">
        {paso === 'cuenta' && (
          <>
            <div className="rounded-panel bg-panel p-5">
              <p className="text-sm font-medium text-texto-2">Cuenta de {mesa.nombre}</p>
              <p data-testid="total" className="cifra mt-2 text-right text-3xl font-bold tracking-tight whitespace-nowrap xl:text-[2.75rem]">{formatearPesos(cot.total)}</p>
            </div>
            <p className="text-sm text-texto-2">El inventario se descuenta al cerrar la cuenta.</p>
            <button
              type="button"
              disabled={mesa.cuenta.length === 0}
              onClick={abrirCobro}
              aria-keyshortcuts="F2"
              className="boton-primario mt-auto flex h-14 items-center justify-center gap-3 rounded-panel text-lg font-semibold"
            >
              Cerrar cuenta <kbd className="rounded-md border border-sobre-acento/30 bg-sobre-acento/10 px-1.5 font-mono text-xs font-medium">F2</kbd>
            </button>
          </>
        )}
        {paso === 'cobro' && <PanelCobro negocio="discoteca" total={cot.total} enviando={enviando} error={error} onVolver={() => setPaso('cuenta')} onConfirmar={confirmar} />}
        {paso === 'cobrada' && venta && <VentaCobrada venta={venta} negocio="discoteca" onFacturada={recargar} siguiente="Volver a las mesas" onSiguiente={onVolver} />}
      </aside>
    </main>
  )
}
