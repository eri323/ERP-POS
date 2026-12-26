'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, ViewTransition } from 'react'
import { Check, ChevronDown, Ellipsis, RotateCcw } from 'lucide-react'
import { Confirmar } from './Confirmar'
import { Menu } from './Menu'
import { INFO_NEGOCIOS, infoNegocio } from './negocios'
import { useEstadoDemo } from './ProveedorEstado'

const ITEM = 'flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left font-medium hover:bg-acento-suave focus-visible:bg-acento-suave'

/** La barra es el aviso del local: su color, su nombre y las secciones que ese negocio usa. */
export function BarraSuperior() {
  const { negocio, estado, sinConexion } = useEstadoDemo()
  const ruta = usePathname()
  const info = infoNegocio(negocio)
  const Icono = info.icono
  const [confirmando, setConfirmando] = useState(false)

  const secciones = [
    { ruta: 'vender', nombre: 'Vender' },
    { ruta: 'caja', nombre: 'Caja' },
    { ruta: 'ventas', nombre: 'Ventas' },
    { ruta: 'inventario', nombre: 'Inventario' },
    ...(estado?.modulos.includes('fiado') ? [{ ruta: 'fiado', nombre: 'Fiado' }] : []),
    { ruta: 'modulos', nombre: 'Módulos' },
  ]

  async function reiniciarDemo() {
    await fetch('/api/reiniciar', { method: 'POST' })
    setConfirmando(false)
    window.dispatchEvent(new Event('demo:reiniciada'))
  }

  return (
    <div className="sticky top-0 z-20">
      <ViewTransition name={`letrero-${negocio}`} share="letrero" default="none">
        <header className="bg-letrero text-sobre-letrero">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-1 px-3 sm:gap-x-4 sm:px-6 md:h-16 md:flex-nowrap">
            <Menu
              etiqueta={`Cambiar de negocio (ahora: ${info.nombre})`}
              claseBoton="-ml-1 flex h-12 items-center gap-2 sm:gap-2.5 rounded-control px-2 focus-visible:outline-sobre-letrero hover:bg-sobre-letrero/10"
              claseLista="left-0 top-[3.25rem] w-72"
              boton={<><Icono aria-hidden className="size-6" strokeWidth={1.75} /><span className="letra-letrero text-lg sm:text-xl">{info.nombre}</span><ChevronDown aria-hidden className="size-4" /></>}
            >
              {cerrar => (
                <>
                  {INFO_NEGOCIOS.map(n => {
                    const I = n.icono
                    return (
                      <Link key={n.id} role="menuitem" href={`/${n.id}/vender`} onClick={cerrar} className={ITEM}>
                        <I aria-hidden className="size-5 text-texto-2" />
                        <span className="flex-1">{n.nombre}</span>
                        {n.id === negocio && <Check aria-label="actual" className="size-4 text-acento" />}
                      </Link>
                    )
                  })}
                  <Link role="menuitem" href="/" onClick={cerrar} className={`${ITEM} mt-1 border-t border-borde text-texto-2`}>Volver a la portada</Link>
                </>
              )}
            </Menu>

            <nav aria-label="Secciones" className="order-last -mx-3 flex w-[calc(100%+1.5rem)] overflow-x-auto px-0.5 [scrollbar-width:none] sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-4 md:order-none md:mx-0 md:h-full md:w-auto md:flex-1 md:overflow-visible md:px-0">
              {secciones.map(s => {
                const href = `/${negocio}/${s.ruta}`
                const actual = ruta === href
                return (
                  <Link
                    key={s.ruta}
                    href={href}
                    aria-current={actual ? 'page' : undefined}
                    className={`flex h-11 shrink-0 items-center border-b-[3px] border-t-[3px] border-t-transparent px-1.5 text-sm -outline-offset-4 focus-visible:outline-sobre-letrero max-sm:flex-1 max-sm:justify-center sm:px-3 sm:text-[15px] md:h-full lg:px-3.5 ${actual ? 'border-b-sobre-letrero font-bold' : 'border-b-transparent font-medium hover:border-b-sobre-letrero/40'}`}
                  >
                    {s.nombre}
                  </Link>
                )
              })}
            </nav>

            <p className="ml-auto max-w-[5.5rem] text-right text-xs font-medium leading-tight sm:max-w-none sm:text-sm">Demo — datos de ejemplo</p>
            <Menu
              etiqueta="Más opciones"
              claseBoton="-mr-2 grid size-11 place-items-center rounded-control focus-visible:outline-sobre-letrero hover:bg-sobre-letrero/10"
              claseLista="right-0 top-12 w-56"
              boton={<Ellipsis aria-hidden className="size-5" />}
            >
              {cerrar => (
                <button type="button" role="menuitem" onClick={() => { cerrar(); setConfirmando(true) }} className={ITEM}>
                  <RotateCcw aria-hidden className="size-4 text-texto-2" /> Reiniciar demo
                </button>
              )}
            </Menu>
          </div>
        </header>
      </ViewTransition>
      {sinConexion && (
        <p role="alert" className="bg-peligro-suave px-4 py-2 text-center text-sm font-semibold text-peligro">
          Sin conexión con el servidor de la demo. El carrito se queda aquí mientras vuelve.
        </p>
      )}
      <Confirmar
        abierto={confirmando}
        titulo="¿Reiniciar la demo?"
        texto="Se borran las ventas, los cierres de caja, los abonos y las cuentas de las mesas de los cuatro negocios. El inventario vuelve a como estaba al inicio."
        confirmar="Sí, reiniciar"
        alConfirmar={reiniciarDemo}
        alCancelar={() => setConfirmando(false)}
      />
    </div>
  )
}
