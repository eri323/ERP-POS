'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Control, EstadoNegocio, LineaCarrito, Pago, Venta } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { cotizar } from '@/dominio/vender'
import { AvisoCajaCerrada } from '../AvisoCajaCerrada'
import { Cargando } from '../Cargando'
import { useEstadoDemo } from '../ProveedorEstado'
import { Visor } from '../Visor'
import { Buscador, type ManejoBuscador } from './Buscador'
import { Carrito } from './Carrito'
import { Etiquetas } from './Etiquetas'
import { PanelCobro } from './PanelCobro'
import { Tirilla } from './Tirilla'
import { VentaCobrada } from './VentaCobrada'
import { agregarLinea, alinearCotizacion, enviarVenta } from './lineas'

type Paso = 'carrito' | 'cobro' | 'cobrada'

export const CLASE_LATERAL = 'flex flex-col gap-4 border-borde bg-superficie p-4 sm:p-6 lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-l'

export function PuntoDeVenta() {
  const { estado } = useEstadoDemo()
  return estado ? <Mostrador estado={estado} /> : <Cargando />
}

function Mostrador({ estado }: { estado: EstadoNegocio }) {
  const { negocio, recargar, carrito: lineas, setCarrito: setLineas } = useEstadoDemo()
  const [paso, setPaso] = useState<Paso>('carrito')
  const [recien, setRecien] = useState<string>()
  const [venta, setVenta] = useState<Venta | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [anuncio, setAnuncio] = useState('')
  const idVenta = useRef<string>('')
  const buscador = useRef<ManejoBuscador>(null)

  const cotizacion = useMemo(() => cotizar(estado, lineas, new Date()), [estado, lineas])
  const filas = useMemo(() => alinearCotizacion(lineas, cotizacion), [lineas, cotizacion])
  const iva = cotizacion.lineas.reduce((s, l) => s + l.iva, 0)
  const hayErrores = cotizacion.errores.length > 0
  const puedeCobrar = lineas.length > 0 && !hayErrores && estado.caja.turno !== null

  const enfocar = useCallback(() => requestAnimationFrame(() => buscador.current?.enfocar()), [])

  const agregar = useCallback((l: LineaCarrito, control: Control) => {
    const nuevas = agregarLinea(lineas, l, control)
    const cambiada = nuevas.find((x, i) => lineas[i]?.cantidad !== x.cantidad) ?? nuevas[nuevas.length - 1]
    setLineas(nuevas)
    setRecien(cambiada.clave)
    setAnuncio(`Agregado: ${estado.productos.find(x => x.id === l.productoId)?.nombre ?? ''}`)
    enfocar()
  }, [lineas, setLineas, estado.productos, enfocar])

  const abrirCobro = useCallback(() => {
    if (!puedeCobrar) return
    idVenta.current = crypto.randomUUID()
    setError('')
    setPaso('cobro')
  }, [puedeCobrar])

  const nuevaVenta = useCallback(() => {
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

  async function confirmar(pagos: Pago[], clienteId?: string) {
    setEnviando(true)
    setError('')
    const pedido = lineas.map(({ productoId, presentacionId, cantidad, imei }) => ({ productoId, presentacionId, cantidad, imei }))
    const r = await enviarVenta({ negocio, id: idVenta.current, lineas: pedido, pagos, clienteId })
    setEnviando(false)
    if ('error' in r) return setError(r.error)
    setVenta(r.venta)
    setPaso('cobrada')
    setLineas([])
    setAnuncio(`Venta ${r.venta.numero} cobrada`)
    recargar()
  }

  // La factura llega después: se muestra la versión del servidor en cuanto la tenga.
  const vendida = venta && (estado.ventas.find(v => v.id === venta.id) ?? venta)

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-[minmax(0,1fr)] content-start lg:grid-cols-[minmax(0,1fr)_25rem] lg:content-stretch">
      <p role="status" className="sr-only">{anuncio}</p>

      <section aria-label="Venta" className={`min-w-0 flex-col gap-5 p-4 sm:p-6 lg:flex ${paso === 'cobro' ? 'hidden' : 'flex'} ${paso === 'cobrada' ? 'order-last lg:order-none' : ''}`}>
        {paso === 'carrito' && <AvisoCajaCerrada estado={estado} />}
        {paso === 'carrito' && <Buscador ref={buscador} estado={estado} imeisEnCarrito={lineas.flatMap(l => (l.imei ? [l.imei] : []))} onAgregar={agregar} />}
        {paso === 'cobrada' && vendida
          ? <div className="lg:py-4"><Tirilla venta={vendida} negocio={negocio} estado={estado} imprimir /></div>
          : lineas.length === 0
            ? <Etiquetas estado={estado} cuantos={8} onElegir={c => buscador.current?.escanear(c)} />
            : (
              <div className="tarjeta overflow-hidden">
                <Carrito
                  filas={filas}
                  estado={estado}
                  recienAgregada={recien}
                  soloLectura={paso !== 'carrito'}
                  onCantidad={(clave, cantidad) => { setRecien(undefined); setLineas(ls => ls.map(l => (l.clave === clave ? { ...l, cantidad } : l))) }}
                  onPresentacion={(clave, presentacionId) => setLineas(ls => ls.map(l => (l.clave === clave ? { ...l, presentacionId } : l)))}
                  onQuitar={clave => { setLineas(ls => ls.filter(l => l.clave !== clave)); enfocar() }}
                />
              </div>
            )}
      </section>

      <aside aria-label="Cobro" className={`${CLASE_LATERAL} ${paso === 'carrito' ? 'sticky bottom-0 z-10 gap-3 self-end border-t lg:self-auto lg:border-t-0' : ''}`}>
        {paso === 'carrito' && (
          <>
            <Visor etiqueta="Total a cobrar" valor={cotizacion.total} nota={`${lineas.length} ${lineas.length === 1 ? 'línea' : 'líneas'}`} testId="total" bajo />
            {lineas.length > 0 && (
              <p className="hidden justify-between text-sm text-texto-2 lg:flex">IVA incluido <span className="cifra">{formatearPesos(iva)}</span></p>
            )}
            {hayErrores && <p className="font-medium text-peligro">Quita o corrige lo marcado en rojo para poder cobrar.</p>}
            <dl className="mt-auto hidden grid-cols-[1fr_auto] items-center gap-y-2 text-sm text-texto-2 lg:grid">
              <dt>Agregar lo que buscaste</dt><dd className="text-right"><kbd className="tecla">Enter</kbd></dd>
              <dt>Moverte entre resultados</dt><dd className="flex justify-end gap-1"><kbd className="tecla">↑</kbd><kbd className="tecla">↓</kbd></dd>
            </dl>
            <button type="button" disabled={!puedeCobrar} onClick={abrirCobro} aria-keyshortcuts="F2" className="boton-primario flex h-14 shrink-0 items-center justify-center gap-3 text-lg">
              Cobrar <kbd className="tecla">F2</kbd>
            </button>
          </>
        )}
        {paso === 'cobro' && (
          <PanelCobro estado={estado} total={cotizacion.total} enviando={enviando} error={error} volverA="Volver al carrito" onVolver={() => { setPaso('carrito'); enfocar() }} onConfirmar={confirmar} />
        )}
        {paso === 'cobrada' && vendida && <VentaCobrada venta={vendida} siguiente="Nueva venta" onSiguiente={nuevaVenta} />}
      </aside>
    </main>
  )
}
