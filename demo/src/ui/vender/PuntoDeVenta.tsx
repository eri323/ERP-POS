'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, ScanLine } from 'lucide-react'
import type { Control, EstadoNegocio, LineaCarrito, Negocio, Pago, Venta } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { cotizar, formatearFecha } from '@/dominio/vender'
import { useEstadoDemo } from '../useEstadoDemo'
import { Buscador } from './Buscador'
import { Carrito } from './Carrito'
import { PanelCobro } from './PanelCobro'
import { PanelFactura } from './PanelFactura'
import { agregarLinea, alinearCotizacion, agruparImei, type LineaUI } from './lineas'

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
      const r = await fetch('/api/ventas', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ negocio, id: idVenta.current, lineas: lineas.map(({ clave: _clave, ...l }) => l), pagos }),
      })
      const b = await r.json()
      if (!r.ok) return setError(b.error ?? 'No se pudo registrar la venta')
      setVenta(b)
      setPaso('cobrada')
      setAnuncio(`Venta ${b.numero} cobrada`)
      recargar()
    } catch {
      setError('Sin conexión con el servidor de la demo. Intenta de nuevo: la venta no se duplica.')
    } finally {
      setEnviando(false)
    }
  }

  const filasVenta = venta ? venta.lineas.map((l, i) => ({ linea: { ...l, clave: `v${i}` }, venta: l })) : null

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <p role="status" className="sr-only">{anuncio}</p>

      <section aria-label="Venta" className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
        {paso === 'carrito'
          ? <Buscador ref={buscador} estado={estado} imeisEnCarrito={lineas.flatMap(l => (l.imei ? [l.imei] : []))} onAgregar={agregar} onEnfocar={enfocar} />
          : <h1 className="text-lg font-semibold">{paso === 'cobro' ? 'Cobrando' : `Venta ${venta?.numero}`}</h1>}

        {lineas.length === 0 && paso === 'carrito'
          ? <CarritoVacio estado={estado} negocio={negocio} onAgregar={agregar} />
          : (
            <Carrito
              filas={filasVenta ?? filas}
              estado={estado}
              recienAgregada={recien}
              soloLectura={paso !== 'carrito'}
              onCantidad={(clave, cantidad) => setLineas(ls => ls.map(l => (l.clave === clave ? { ...l, cantidad } : l)))}
              onPresentacion={(clave, presentacionId) => setLineas(ls => ls.map(l => (l.clave === clave ? { ...l, presentacionId } : l)))}
              onQuitar={clave => { setLineas(ls => ls.filter(l => l.clave !== clave)); enfocar() }}
            />
          )}
      </section>

      <aside aria-label="Cobro" className="flex flex-col gap-5 border-t border-borde bg-panel p-4 sm:p-6 lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:border-l lg:border-t-0">
        {paso === 'carrito' && (
          <>
            <div className="flex items-baseline justify-between text-texto-2">
              <span className="text-sm">Total</span>
              <span className="text-sm">{lineas.length} {lineas.length === 1 ? 'línea' : 'líneas'}</span>
            </div>
            <p data-testid="total" className="cifra -mt-3 text-right text-3xl font-bold">{formatearPesos(cotizacion.total)}</p>
            {hayErrores && <p className="text-sm text-peligro">Quita o corrige las líneas marcadas para poder cobrar.</p>}
            <button
              type="button"
              disabled={!puedeCobrar}
              onClick={abrirCobro}
              aria-keyshortcuts="F2"
              className="mt-auto flex h-14 items-center justify-center gap-3 rounded-panel bg-acento text-lg font-semibold text-sobre-acento transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Cobrar <kbd className="rounded border border-sobre-acento/40 px-1.5 font-mono text-sm font-normal">F2</kbd>
            </button>
          </>
        )}

        {paso === 'cobro' && (
          <PanelCobro negocio={negocio} total={cotizacion.total} enviando={enviando} error={error} onVolver={() => { setPaso('carrito'); enfocar() }} onConfirmar={confirmar} />
        )}

        {paso === 'cobrada' && venta && (
          <>
            <div>
              <h2 className="flex items-center gap-2 text-xl font-semibold text-exito"><CheckCircle2 aria-hidden className="size-6" />Venta {venta.numero} cobrada</h2>
              <dl className="cifra mt-4 grid grid-cols-[1fr_auto] gap-y-1">
                <dt className="text-texto-2">Total</dt><dd className="text-right font-semibold">{formatearPesos(venta.total)}</dd>
                {venta.pagos.map((p, i) => (
                  <div key={i} className="contents"><dt className="capitalize text-texto-2">{p.medio}</dt><dd className="text-right">{formatearPesos(p.monto)}</dd></div>
                ))}
              </dl>
              {venta.vueltas > 0 && (
                <p className="cifra mt-4 flex flex-col items-end text-exito">
                  <span className="text-sm font-medium">Vueltas</span>{' '}
                  <span className="text-4xl font-bold leading-none">{formatearPesos(venta.vueltas)}</span>
                </p>
              )}
              {venta.lineas.some(l => l.garantiaHasta) && (
                <ul className="mt-4 space-y-1 text-sm text-texto-2">
                  {venta.lineas.filter(l => l.garantiaHasta).map(l => (
                    <li key={l.imei}>Garantía de {agruparImei(l.imei!)} hasta {formatearFecha(l.garantiaHasta!)}</li>
                  ))}
                </ul>
              )}
            </div>
            <PanelFactura negocio={negocio} ventaId={venta.id} facturaInicial={venta.factura} onFacturada={recargar} />
            <button type="button" onClick={nuevaVenta} aria-keyshortcuts="F2" className="mt-auto flex h-12 items-center justify-center gap-3 rounded-panel border border-borde-control bg-superficie font-semibold hover:border-acento">
              Nueva venta <kbd className="font-mono text-sm font-normal text-texto-2">F2</kbd>
            </button>
          </>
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
    <div className="flex flex-1 flex-col items-center justify-center gap-5 rounded-panel border border-dashed border-borde-control px-6 py-12 text-center">
      <ScanLine aria-hidden className="size-10 text-texto-2" strokeWidth={1.5} />
      <div>
        <p className="text-lg font-medium">Escanea un código de barras o escribe el nombre de un producto</p>
        <p className="mt-1 text-texto-2">Enter agrega el primer resultado. F2 cobra.</p>
      </div>
      <div className="flex max-w-xl flex-wrap justify-center gap-2">
        <span className="w-full text-xs font-medium uppercase tracking-wide text-texto-2">Para probar</span>
        {ejemplos.map(p => (
          <button key={p.id} type="button" onClick={() => p.control === 'peso' ? undefined : onAgregar({ productoId: p.id, presentacionId: p.presentaciones[0].id, cantidad: 1 }, p.control)} disabled={p.control === 'peso'}
            className="h-9 rounded-control border border-borde-control bg-superficie px-3 text-sm hover:border-acento disabled:hidden">
            {p.nombre}
          </button>
        ))}
        {vendido && (
          <button type="button" onClick={() => onAgregar({ productoId: vendido.productoId, presentacionId: `${vendido.productoId}-u`, cantidad: 1, imei: vendido.imei }, 'serial')}
            className="h-9 rounded-control border border-peligro/50 bg-superficie px-3 text-sm text-peligro hover:bg-peligro-suave">
            Un iPhone que ya se vendió
          </button>
        )}
      </div>
    </div>
  )
}

function Esqueleto() {
  return (
    <main aria-busy="true" aria-label="Cargando" className="mx-auto grid w-full max-w-[1440px] flex-1 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex flex-col gap-4 p-6">
        <div className="h-5 w-48 animate-pulse rounded bg-panel" />
        <div className="h-14 animate-pulse rounded-panel bg-panel" />
        <div className="h-64 animate-pulse rounded-panel bg-panel/60" />
      </div>
      <div className="border-l border-borde bg-panel" />
    </main>
  )
}
