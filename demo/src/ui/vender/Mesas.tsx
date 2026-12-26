'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import type { EstadoNegocio, LineaCarrito, Mesa, Pago, Venta } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { cotizar } from '@/dominio/vender'
import { AvisoCajaCerrada } from '../AvisoCajaCerrada'
import { Cargando } from '../Cargando'
import { formatearHora } from '../fechas'
import { useAccion, useEstadoDemo } from '../ProveedorEstado'
import { Visor } from '../Visor'
import { Buscador, type ManejoBuscador } from './Buscador'
import { Carrito } from './Carrito'
import { Etiquetas } from './Etiquetas'
import { PanelCobro } from './PanelCobro'
import { CLASE_LATERAL } from './PuntoDeVenta'
import { Tirilla } from './Tirilla'
import { VentaCobrada } from './VentaCobrada'
import { alinearCotizacion, enviarVenta } from './lineas'

type Paso = 'cuenta' | 'cobro' | 'cobrada'

export function Mesas() {
  const { estado } = useEstadoDemo()
  const [abierta, setAbierta] = useState<string | null>(null)
  const mesa = estado?.mesas.find(m => m.id === abierta)
  if (!estado) return <Cargando />
  if (mesa) return <CuentaMesa key={mesa.id} estado={estado} mesa={mesa} onVolver={() => setAbierta(null)} />
  return <Salon estado={estado} onAbrir={setAbierta} />
}

function Salon({ estado, onAbrir }: { estado: EstadoNegocio; onAbrir: (id: string) => void }) {
  const totales = new Map(estado.mesas.map(m => [m.id, m.cuenta.length ? cotizar(estado, m.cuenta, new Date()).total : 0]))
  const ocupadas = estado.mesas.filter(m => m.cuenta.length > 0).length
  const porCobrar = [...totales.values()].reduce((s, t) => s + t, 0)
  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 p-4 sm:p-6">
      <AvisoCajaCerrada estado={estado} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-2xl font-semibold">Mesas</h1>
        <p className="text-texto-2">{ocupadas} de {estado.mesas.length} ocupadas, por cobrar <span className="cifra font-semibold text-texto">{formatearPesos(porCobrar)}</span></p>
      </div>
      <ul className="grid flex-1 auto-rows-[minmax(9rem,1fr)] grid-cols-2 gap-3 sm:gap-4 lg:max-h-[44rem] lg:grid-cols-4">
        {estado.mesas.map(m => {
          const ocupada = m.cuenta.length > 0
          return (
            <li key={m.id} className="flex">
              <button
                type="button"
                onClick={() => onAbrir(m.id)}
                className={`flex w-full flex-col justify-between rounded-panel border p-4 text-left transition-colors duration-150 sm:p-5 ${ocupada ? 'border-acento bg-acento text-sobre-acento hover:bg-acento/90' : 'border-borde-control hover:border-acento hover:bg-acento-suave'}`}
              >
                <span className="letra-letrero text-xl">{m.nombre}</span>
                {ocupada
                  ? <span><span className="letra-visor block text-[1.625rem] leading-none whitespace-nowrap sm:text-3xl">{formatearPesos(totales.get(m.id)!)}</span>{m.abiertaEn && <span className="mt-1.5 block text-sm font-medium">desde {formatearHora(m.abiertaEn)}</span>}</span>
                  : <span className="text-texto-2">Libre</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

function CuentaMesa({ estado, mesa, onVolver }: { estado: EstadoNegocio; mesa: Mesa; onVolver: () => void }) {
  const { negocio, recargar } = useEstadoDemo()
  const cuentaMesa = useAccion(`/api/mesas/${mesa.id}`)
  const [paso, setPaso] = useState<Paso>('cuenta')
  /** La cuenta que se está cobrando, congelada: si otro mesero la cambia, el servidor lo frena. */
  const [enCobro, setEnCobro] = useState<LineaCarrito[]>([])
  const [recien, setRecien] = useState<string>()
  const [venta, setVenta] = useState<Venta | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const idVenta = useRef('')
  const buscador = useRef<ManejoBuscador>(null)

  const cuenta = paso === 'cobro' ? enCobro : mesa.cuenta
  const cot = cotizar(estado, cuenta, new Date())
  const filas = alinearCotizacion(cuenta.map((l, i) => ({ ...l, clave: `${mesa.id}-${i}` })), cot)
  const puedeCerrar = mesa.cuenta.length > 0 && cot.errores.length === 0 && estado.caja.turno !== null

  async function pedir(linea: LineaCarrito) {
    const i = mesa.cuenta.findIndex(l => l.productoId === linea.productoId && l.presentacionId === linea.presentacionId)
    if (await cuentaMesa.enviar({ accion: 'agregar', linea })) setRecien(`${mesa.id}-${i >= 0 ? i : mesa.cuenta.length}`)
    buscador.current?.enfocar()
  }

  const abrirCobro = useCallback(() => {
    if (!puedeCerrar) return
    idVenta.current = crypto.randomUUID()
    setEnCobro(mesa.cuenta)
    setError('')
    setPaso('cobro')
  }, [puedeCerrar, mesa.cuenta])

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

  async function confirmar(pagos: Pago[], clienteId?: string) {
    setEnviando(true)
    const r = await enviarVenta({ negocio, id: idVenta.current, lineas: enCobro, pagos, mesaId: mesa.id, clienteId })
    setEnviando(false)
    if ('error' in r) return setError(r.error)
    setVenta(r.venta)
    setPaso('cobrada')
    recargar()
  }

  const vendida = venta && (estado.ventas.find(v => v.id === venta.id) ?? venta)

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-[minmax(0,1fr)] content-start lg:grid-cols-[minmax(0,1fr)_25rem] lg:content-stretch">
      <section aria-label={`Cuenta de ${mesa.nombre}`} className={`min-w-0 flex-col gap-5 p-4 sm:p-6 lg:flex ${paso === 'cobro' ? 'hidden' : 'flex'} ${paso === 'cobrada' ? 'order-last lg:order-none' : ''}`}>
        {paso !== 'cobrada' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="letra-letrero text-2xl">{mesa.nombre}</h1>
            <button type="button" onClick={onVolver} className="boton-quieto -mr-2 flex h-11 items-center gap-1.5 px-3">
              <ArrowLeft aria-hidden className="size-4" /> Volver a las mesas
            </button>
          </div>
        )}
        {paso === 'cuenta' && (
          <>
            <AvisoCajaCerrada estado={estado} />
            <Buscador ref={buscador} estado={estado} imeisEnCarrito={[]} onAgregar={pedir} />
            {cuentaMesa.error && <p role="alert" className="rounded-control bg-peligro-suave px-3 py-2 font-medium text-peligro">{cuentaMesa.error}</p>}
          </>
        )}
        {paso === 'cobrada' && vendida
          ? <div className="lg:py-4"><Tirilla venta={vendida} negocio={negocio} estado={estado} imprimir /></div>
          : cuenta.length > 0 && (
            <div className="tarjeta overflow-hidden">
              <Carrito
                filas={filas}
                estado={estado}
                recienAgregada={recien}
                soloLectura={paso !== 'cuenta'}
                onQuitar={clave => { setRecien(undefined); cuentaMesa.enviar({ accion: 'quitar', indice: Number(clave.split('-').pop()) }) }}
              />
            </div>
          )}
        {paso === 'cuenta' && cuenta.length === 0 && <Etiquetas estado={estado} cuantos={8} onElegir={c => buscador.current?.escanear(c)} />}
      </section>

      <aside aria-label="Cobro" className={`${CLASE_LATERAL} ${paso === 'cuenta' ? 'sticky bottom-0 z-10 gap-3 self-end border-t lg:self-auto lg:border-t-0' : ''}`}>
        {paso === 'cuenta' && (
          <>
            <Visor etiqueta={`Cuenta de ${mesa.nombre}`} valor={cot.total} nota={mesa.abiertaEn && `desde ${formatearHora(mesa.abiertaEn)}`} testId="total" bajo />
            <p className="hidden text-sm text-texto-2 lg:block">El inventario se descuenta al cerrar la cuenta.</p>
            <button type="button" disabled={!puedeCerrar} onClick={abrirCobro} aria-keyshortcuts="F2" className="boton-primario mt-auto flex h-14 shrink-0 items-center justify-center gap-3 text-lg">
              Cerrar cuenta <kbd className="tecla">F2</kbd>
            </button>
          </>
        )}
        {paso === 'cobro' && <PanelCobro estado={estado} total={cot.total} enviando={enviando} error={error} volverA="Volver a la cuenta" onVolver={() => setPaso('cuenta')} onConfirmar={confirmar} />}
        {paso === 'cobrada' && vendida && <VentaCobrada venta={vendida} siguiente="Volver a las mesas" onSiguiente={onVolver} />}
      </aside>
    </main>
  )
}
