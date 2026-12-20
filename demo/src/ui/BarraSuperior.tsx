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
    <header className="sticky top-0 z-20 border-b border-borde bg-superficie/85 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-2 px-4 sm:gap-x-4 sm:px-6 md:h-16 md:flex-nowrap">
        <div ref={cambio.raiz} className="relative py-2 md:py-0">
          <button
            ref={cambio.boton}
            type="button"
            aria-haspopup="menu"
            aria-expanded={cambio.abierto}
            aria-label={`Cambiar de negocio (ahora: ${info.nombre})`}
            onClick={() => cambio.setAbierto(!cambio.abierto)}
            className="-ml-1.5 flex h-11 items-center gap-2.5 rounded-control px-1.5 pr-2.5 font-semibold transition-colors hover:bg-panel"
          >
            <span className="grid size-8 place-items-center rounded-[9px] bg-acento text-sobre-acento shadow-[inset_0_1px_0_oklch(1_0_0/0.2),0_2px_6px_-2px_var(--acento)]"><Icono aria-hidden className="size-4" strokeWidth={2} /></span>
            <span className="hidden text-left leading-tight sm:block">
              <span className="block text-[15px]">{info.nombre}</span>
              <span className="block text-xs font-normal text-texto-2">Tienda de ejemplo</span>
            </span>
            <ChevronDown aria-hidden className="hidden size-4 text-texto-2 sm:block" />
          </button>
          {cambio.abierto && (
            <div role="menu" className="flotante menu-abrir absolute left-0 top-[3.25rem] w-72 p-1.5">
              <p className="px-3 pb-1 pt-2 text-xs font-medium text-texto-2">Cambiar de negocio</p>
              {INFO_NEGOCIOS.map(n => {
                const I = n.icono
                return (
                  <Link
                    key={n.id}
                    role="menuitem"
                    href={`/${n.id}/vender`}
                    onClick={() => cambio.setAbierto(false)}
                    data-negocio={n.id}
                    className="flex h-11 items-center gap-3 rounded-control px-2 font-medium transition-colors hover:bg-acento-suave focus-visible:bg-acento-suave"
                  >
                    <span className="grid size-7 place-items-center rounded-lg bg-acento-suave text-acento"><I aria-hidden className="size-4" /></span>
                    <span className="flex-1">{n.nombre}</span>
                    {n.id === negocio && <Check aria-label="actual" className="size-4 text-acento" />}
                  </Link>
                )
              })}
              <div className="my-1.5 border-t border-borde" />
              <Link role="menuitem" href="/" onClick={() => cambio.setAbierto(false)} className="flex h-10 items-center rounded-control px-3 text-sm text-texto-2 transition-colors hover:bg-panel hover:text-texto">Ver todos los negocios</Link>
            </div>
          )}
        </div>

        <nav aria-label="Secciones" className="flex min-w-0 flex-1 items-center md:justify-center">
          <div className="flex w-full items-center gap-0.5 overflow-x-auto rounded-[12px] bg-panel p-1 md:w-auto">
          {SECCIONES.map(s => {
            const href = `/${negocio}/${s.ruta}`
            const actual = ruta === href
            return (
              <Link
                key={s.ruta}
                href={href}
                aria-current={actual ? 'page' : undefined}
                className={`flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-[9px] px-2 text-[13px] font-medium sm:px-3.5 sm:text-sm md:flex-none transition-[color,background-color,box-shadow] duration-200 ease-out-quart ${actual ? 'bg-superficie text-texto shadow-[var(--sombra-1)]' : 'text-texto-2 hover:text-texto'}`}
              >
                {s.corto
                  ? <><span className="sm:hidden">{s.corto}</span><span className="hidden sm:inline">{s.nombre}</span></>
                  : s.nombre}
              </Link>
            )
          })}
          </div>
        </nav>


        <div ref={mas.raiz} className="relative md:order-last">
          <button
            ref={mas.boton}
            type="button"
            aria-haspopup="menu"
            aria-expanded={mas.abierto}
            aria-label="Más opciones"
            onClick={() => mas.setAbierto(!mas.abierto)}
            className="grid size-10 place-items-center rounded-control text-texto-2 transition-colors hover:bg-panel hover:text-texto"
          >
            <Ellipsis aria-hidden className="size-5" />
          </button>
          {mas.abierto && (
            <div role="menu" className="flotante menu-abrir absolute right-0 top-12 w-56 p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => { mas.setAbierto(false); setConfirmando(true) }}
                className="flex h-10 w-full items-center gap-3 rounded-control px-3 text-left text-sm font-medium transition-colors hover:bg-panel focus-visible:bg-panel"
              >
                <RotateCcw aria-hidden className="size-4 text-texto-2" /> Reiniciar demo
              </button>
            </div>
          )}
        </div>

        <p className="order-last -mx-4 flex w-[calc(100%+2rem)] items-center justify-center gap-2 border-t border-aviso/30 bg-aviso-suave px-4 py-1 text-xs font-medium text-aviso sm:-mx-6 sm:w-[calc(100%+3rem)] md:order-none md:mx-0 md:h-8 md:w-auto md:shrink-0 md:rounded-full md:border md:border-aviso/30 md:px-3">
          <span aria-hidden className="size-1.5 rounded-full bg-aviso" />Demo — datos de ejemplo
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
