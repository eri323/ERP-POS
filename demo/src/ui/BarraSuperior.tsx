'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { Check, ChevronDown, Ellipsis, RotateCcw } from 'lucide-react'
import type { Negocio } from '@/dominio/tipos'
import { Confirmar } from './Confirmar'
import { INFO_NEGOCIOS, infoNegocio } from './negocios'
import { useMenu } from './useMenu'

const SECCIONES: { ruta: string; nombre: string; corto?: string }[] = [
  { ruta: 'vender', nombre: 'Vender' },
  { ruta: 'inventario', nombre: 'Inventario' },
  { ruta: 'modulos', nombre: 'Lo que se le puede agregar', corto: 'Agregar' },
]

export function BarraSuperior({ negocio }: { negocio: Negocio }) {
  const ruta = usePathname()
  const router = useRouter()
  const info = infoNegocio(negocio)
  const Icono = info.icono
  const cambio = useMenu()
  const mas = useMenu()
  const [confirmando, setConfirmando] = useState(false)

  async function reiniciarDemo() {
    await fetch('/api/reiniciar', { method: 'POST' })
    setConfirmando(false)
    router.refresh()
    window.dispatchEvent(new Event('demo:reiniciada'))
  }

  return (
    <header className="sticky top-0 z-20 border-b border-borde bg-panel">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-2 px-4 sm:gap-x-4 md:h-14 md:flex-nowrap">
        <div ref={cambio.raiz} className="relative py-2 md:py-0">
          <button
            ref={cambio.boton}
            type="button"
            aria-haspopup="menu"
            aria-expanded={cambio.abierto}
            aria-label={`Cambiar de negocio (ahora: ${info.nombre})`}
            onClick={() => cambio.setAbierto(!cambio.abierto)}
            className="flex h-10 items-center gap-2 rounded-control px-2 font-semibold hover:bg-borde/50"
          >
            <span className="grid size-7 place-items-center rounded-control bg-acento text-sobre-acento"><Icono aria-hidden className="size-4" /></span>
            <span className="hidden sm:inline">{info.nombre}</span>
            <ChevronDown aria-hidden className="size-4 text-texto-2" />
          </button>
          {cambio.abierto && (
            <div role="menu" className="absolute left-0 top-12 w-64 rounded-panel border border-borde bg-superficie p-1 shadow-lg">
              {INFO_NEGOCIOS.map(n => {
                const I = n.icono
                return (
                  <Link
                    key={n.id}
                    role="menuitem"
                    href={`/${n.id}/vender`}
                    onClick={() => cambio.setAbierto(false)}
                    data-negocio={n.id}
                    className="flex h-11 items-center gap-3 rounded-control px-3 hover:bg-acento-suave focus-visible:bg-acento-suave"
                  >
                    <I aria-hidden className="size-4 text-acento" />
                    <span className="flex-1">{n.nombre}</span>
                    {n.id === negocio && <Check aria-label="actual" className="size-4 text-texto-2" />}
                  </Link>
                )
              })}
              <div className="my-1 border-t border-borde" />
              <Link role="menuitem" href="/" onClick={() => cambio.setAbierto(false)} className="flex h-11 items-center rounded-control px-3 text-texto-2 hover:bg-panel">Ver todos los negocios</Link>
            </div>
          )}
        </div>

        <nav aria-label="Secciones" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {SECCIONES.map(s => {
            const href = `/${negocio}/${s.ruta}`
            const actual = ruta === href
            return (
              <Link
                key={s.ruta}
                href={href}
                aria-current={actual ? 'page' : undefined}
                className={`flex h-10 shrink-0 items-center rounded-control px-3 text-sm font-medium ${actual ? 'bg-superficie text-texto shadow-[inset_0_-2px_0_var(--acento)]' : 'text-texto-2 hover:bg-borde/50 hover:text-texto'}`}
              >
                {s.corto
                  ? <><span className="sm:hidden">{s.corto}</span><span className="hidden sm:inline">{s.nombre}</span></>
                  : s.nombre}
              </Link>
            )
          })}
        </nav>


        <div ref={mas.raiz} className="relative md:order-last">
          <button
            ref={mas.boton}
            type="button"
            aria-haspopup="menu"
            aria-expanded={mas.abierto}
            aria-label="Más opciones"
            onClick={() => mas.setAbierto(!mas.abierto)}
            className="grid size-10 place-items-center rounded-control text-texto-2 hover:bg-borde/50 hover:text-texto"
          >
            <Ellipsis aria-hidden className="size-5" />
          </button>
          {mas.abierto && (
            <div role="menu" className="absolute right-0 top-12 w-56 rounded-panel border border-borde bg-superficie p-1 shadow-lg">
              <button
                type="button"
                role="menuitem"
                onClick={() => { mas.setAbierto(false); setConfirmando(true) }}
                className="flex h-11 w-full items-center gap-3 rounded-control px-3 text-left hover:bg-panel focus-visible:bg-panel"
              >
                <RotateCcw aria-hidden className="size-4 text-texto-2" /> Reiniciar demo
              </button>
            </div>
          )}
        </div>

        <p className="order-last -mx-4 w-[calc(100%+2rem)] border-t border-aviso/30 bg-aviso-suave px-4 py-1 text-center text-xs font-medium text-aviso md:order-none md:mx-0 md:w-auto md:shrink-0 md:rounded-control md:border md:border-aviso/40 md:px-2.5">
          Demo — datos de ejemplo
        </p>
      </div>

      <Confirmar
        abierto={confirmando}
        titulo="¿Reiniciar la demo?"
        texto="Se borran las ventas, las cuentas de las mesas y las facturas de los cuatro negocios. El inventario vuelve a como estaba al inicio."
        confirmar="Sí, reiniciar"
        alConfirmar={reiniciarDemo}
        alCancelar={() => setConfirmando(false)}
      />
    </header>
  )
}
