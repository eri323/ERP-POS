'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Keyboard, ScanLine } from 'lucide-react'
import type { Control, EstadoNegocio, LineaCarrito, Negocio, Pago, Venta } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { cotizar } from '@/dominio/vender'
import { useEstadoDemo } from '../useEstadoDemo'
import { Buscador } from './Buscador'
import { Carrito } from './Carrito'
import { PanelCobro } from './PanelCobro'
import { VentaCobrada } from './VentaCobrada'
import { agregarLinea, alinearCotizacion, enviarVenta, type LineaUI } from './lineas'

type Paso = 'carrito' | 'cobro' | 'cobrada'

export function PuntoDeVenta({ negocio }: { negocio: Negocio }) {
  const { estado, recargar } = useEstadoDemo(negocio)
  if (!estado) return <Esqueleto />
  return <Caja negocio={negocio} estado={estado} recargar={recargar} />
}

function Caja({ negocio, estado, recargar }: { negocio: Negocio; estado: EstadoNegocio; recargar: () => Promise<void> }) {
  const [lineas, setLineas] = useState<LineaUI[]>([])
  const [paso, setPaso] = useState<Paso>('carrito')
  const [recien, setRecien] = useState<string>()
  const [venta, setVenta] = useState<Venta | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [anuncio, setAnuncio] = useState('')
  const idVenta = useRef<string>('')
  const buscador = useRef<HTMLInputElement>(null)

  const cotizacion = useMemo(() => cotizar(estado, lineas, new Date()), [estado, lineas])
  const filas = useMemo(() => alinearCotizacion(lineas, cotizacion), [lineas, cotizacion])
  const hayErrores = cotizacion.errores.length > 0
  const puedeCobrar = lineas.length > 0 && !hayErrores

  const enfocar = useCallback(() => requestAnimationFrame(() => buscador.current?.focus()), [])

  const agregar = useCallback((l: LineaCarrito, control: Control) => {
    setLineas(ls => {
      const nuevas = agregarLinea(ls, l, control)
      const cambiada = nuevas.find((x, i) => ls[i]?.cantidad !== x.cantidad || !ls[i]) ?? nuevas[nuevas.length - 1]
      setRecien(cambiada.clave)
      return nuevas
    })
    const p = estado.productos.find(x => x.id === l.productoId)
    setAnuncio(`Agregado: ${p?.nombre ?? ''}`)
    enfocar()
  }, [estado.productos, enfocar])

  const abrirCobro = useCallback(() => {
    if (!puedeCobrar) return
    idVenta.current = crypto.randomUUID()
    setError('')
    setPaso('cobro')
  }, [puedeCobrar])

  const nuevaVenta = useCallback(() => {
    setLineas([])
    setVenta(null)
    setPaso('carrito')
    enfocar()
  }, [enfocar])

  useEffect(() => {
    const alTecla = (ev: KeyboardEvent) => {
      if (ev.key !== 'F2') return
      ev.preventDefault()
      if (paso === 'carrito') abrirCobro()
      if (paso === 'cobrada') nuevaVenta()
    }
    window.addEventListener('keydown', alTecla)
    return () => window.removeEventListener('keydown', alTecla)
  }, [paso, abrirCobro, nuevaVenta])

  async function confirmar(pagos: Pago[]) {
    setEnviando(true)
    setError('')
    try {
      const r = await enviarVenta({ negocio, id: idVenta.current, lineas: lineas.map(({ clave: _clave, ...l }) => l), pagos })
      if ('error' in r) return setError(r.error)
      const b = r.venta
      setVenta(b)
      setPaso('cobrada')
      setAnuncio(`Venta ${b.numero} cobrada`)
      recargar()
    } finally {
      setEnviando(false)
    }
  }

  const filasVenta = venta ? venta.lineas.map((l, i) => ({ linea: { ...l, clave: `v${i}` }, venta: l })) : null

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_26rem]">
      <p role="status" className="sr-only">{anuncio}</p>

      <section aria-label="Venta" className={`min-w-0 flex-col gap-5 p-4 sm:p-6 lg:flex lg:p-8 ${paso === 'carrito' ? 'flex' : 'hidden'}`}>
        {paso === 'carrito'
          ? <Buscador ref={buscador} estado={estado} imeisEnCarrito={lineas.flatMap(l => (l.imei ? [l.imei] : []))} onAgregar={agregar} onEnfocar={enfocar} />
          : <h1 className="text-xl font-semibold">{paso === 'cobro' ? 'Cobrando' : `Venta ${venta?.numero}`}</h1>}

        {lineas.length === 0 && paso === 'carrito'
          ? <CarritoVacio estado={estado} negocio={negocio} onAgregar={agregar} />
          : (
            <div className="tarjeta entrar overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-borde px-4 py-3 sm:px-5">
                <h2 className="text-sm font-semibold">Productos</h2>
                <span className="cifra rounded-full bg-panel px-2.5 py-0.5 text-xs font-medium text-texto-2">{(filasVenta ?? filas).length} {(filasVenta ?? filas).length === 1 ? 'línea' : 'líneas'}</span>
              </div>
            <Carrito
              filas={filasVenta ?? filas}
              estado={estado}
              recienAgregada={recien}
              soloLectura={paso !== 'carrito'}
              onCantidad={(clave, cantidad) => setLineas(ls => ls.map(l => (l.clave === clave ? { ...l, cantidad } : l)))}
              onPresentacion={(clave, presentacionId) => setLineas(ls => ls.map(l => (l.clave === clave ? { ...l, presentacionId } : l)))}
              onQuitar={clave => { setLineas(ls => ls.filter(l => l.clave !== clave)); enfocar() }}
            />
            </div>
          )}
      </section>

      <aside aria-label="Cobro" className={`flex flex-col gap-5 border-t border-borde bg-superficie p-4 sm:p-6 lg:sticky ${paso === 'carrito' ? 'sticky bottom-0 z-10 gap-3 shadow-[0_-8px_24px_-12px_oklch(0.2_0.02_285/0.25)] lg:shadow-none' : ''} lg:top-16 lg:h-[calc(100dvh-4rem)] lg:border-l lg:border-t-0 lg:p-8`}>
        {paso === 'carrito' && (
          <>
            <div className="rounded-panel bg-panel px-4 py-3 lg:p-5">
              <div className="flex items-baseline justify-between text-texto-2">
                <span className="text-sm font-medium">Total a cobrar</span>
                <span className="text-sm">{lineas.length} {lineas.length === 1 ? 'línea' : 'líneas'}</span>
              </div>
              <p data-testid="total" className="cifra mt-1 text-right text-3xl font-bold lg:mt-2 tracking-tight whitespace-nowrap xl:text-[2.75rem]">{formatearPesos(cotizacion.total)}</p>
            </div>
            {hayErrores && <p className="rounded-control bg-peligro-suave px-3 py-2 text-sm font-medium text-peligro">Quita o corrige las líneas marcadas para poder cobrar.</p>}
            <dl className="mt-auto hidden gap-y-2 text-sm text-texto-2 lg:grid lg:grid-cols-[1fr_auto]">
              <dt className="col-span-2 mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wider"><Keyboard aria-hidden className="size-4" />Atajos</dt>
              <dt>Agregar el primer resultado</dt><dd><kbd className="tecla">Enter</kbd></dd>
              <dt>Moverse en los resultados</dt><dd><kbd className="tecla">↑</kbd> <kbd className="tecla">↓</kbd></dd>
              <dt>Cobrar</dt><dd><kbd className="tecla">F2</kbd></dd>
            </dl>
            <button
              type="button"
              disabled={!puedeCobrar}
              onClick={abrirCobro}
              aria-keyshortcuts="F2"
              className="boton-primario flex h-14 items-center justify-center gap-3 rounded-panel text-lg font-semibold lg:mt-0"
            >
              Cobrar <kbd className="rounded-md border border-sobre-acento/30 bg-sobre-acento/10 px-1.5 font-mono text-xs font-medium">F2</kbd>
            </button>
          </>
        )}

        {paso === 'cobro' && (
          <PanelCobro negocio={negocio} total={cotizacion.total} enviando={enviando} error={error} onVolver={() => { setPaso('carrito'); enfocar() }} onConfirmar={confirmar} />
        )}

        {paso === 'cobrada' && venta && (
          <VentaCobrada venta={venta} negocio={negocio} onFacturada={recargar} siguiente="Nueva venta" onSiguiente={nuevaVenta} />
        )}
      </aside>
    </main>
  )
}

/** El carrito vacío enseña qué hacer y, para la presentación, deja a mano productos para probar. */
function CarritoVacio({ estado, negocio, onAgregar }: { estado: EstadoNegocio; negocio: Negocio; onAgregar: (l: LineaCarrito, c: Control) => void }) {
  const ejemplos = estado.productos.filter(p => p.codigoBarras && p.control !== 'serial').slice(0, 4)
  const vendido = negocio === 'celulares' ? estado.seriales.find(s => s.estado === 'vendido') : undefined
  return (
    <div className="entrar flex flex-1 flex-col items-center justify-center gap-6 rounded-panel border border-dashed border-borde bg-superficie/60 px-6 py-14 text-center">
      <span className="relative grid size-16 place-items-center rounded-2xl bg-acento-suave text-acento">
        <span aria-hidden className="absolute inset-0 rounded-2xl ring-1 ring-acento/15" />
        <ScanLine aria-hidden className="size-8" strokeWidth={1.75} />
      </span>
      <div>
        <p className="text-lg font-semibold">Escanea un código de barras o escribe el nombre de un producto</p>
        <p className="mt-1.5 text-texto-2"><kbd className="tecla">Enter</kbd> agrega el primer resultado · <kbd className="tecla">F2</kbd> cobra</p>
      </div>
      <div className="flex max-w-xl flex-wrap justify-center gap-2">
        <span className="mb-1 w-full text-xs font-medium uppercase tracking-wider text-texto-2">Para probar</span>
        {ejemplos.map(p => (
          <button key={p.id} type="button" onClick={() => p.control === 'peso' ? undefined : onAgregar({ productoId: p.id, presentacionId: p.presentaciones[0].id, cantidad: 1 }, p.control)} disabled={p.control === 'peso'}
            className="boton-secundario h-9 rounded-full px-4 text-sm font-medium disabled:hidden">
            {p.nombre}
          </button>
        ))}
        {vendido && (
          <button type="button" onClick={() => onAgregar({ productoId: vendido.productoId, presentacionId: `${vendido.productoId}-u`, cantidad: 1, imei: vendido.imei }, 'serial')}
            className="h-9 rounded-full border border-peligro/30 bg-peligro-suave px-4 text-sm font-medium text-peligro transition-colors hover:border-peligro/60 active:scale-[0.985]">
            Un iPhone que ya se vendió
          </button>
        )}
      </div>
    </div>
  )
}

function Esqueleto() {
  return (
    <main aria-busy="true" aria-label="Cargando" className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex flex-col gap-4 p-6 lg:p-8">
        <div className="h-5 w-48 animate-pulse rounded bg-panel" />
        <div className="h-14 animate-pulse rounded-panel bg-panel" />
        <div className="h-64 animate-pulse rounded-panel bg-panel/60" />
      </div>
      <div className="border-l border-borde bg-superficie" />
    </main>
  )
}
