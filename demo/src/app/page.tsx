import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { AtajosSelector } from '@/ui/AtajosSelector'
import { INFO_NEGOCIOS } from '@/ui/negocios'

export default function Selector() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-6xl content-center gap-12 px-6 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
      <AtajosSelector />
      <div className="self-center">
        <p className="text-sm font-medium text-texto-2">ERP POS · Demo con datos de ejemplo</p>
        <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight">¿Qué negocio tienes?</h1>
        <p className="mt-5 max-w-[46ch] text-lg text-texto-2">
          El mismo sistema se acomoda a cada negocio: cambian el catálogo, la forma de vender y lo que ves.
          Vende, factura ante la DIAN y mira el inventario desde el celular.
        </p>
      </div>

      <ol className="flex flex-col gap-3" aria-label="Tipos de negocio">
        {INFO_NEGOCIOS.map(n => {
          const Icono = n.icono
          return (
            <li key={n.id} data-negocio={n.id}>
              <Link
                href={`/${n.id}/vender`}
                aria-keyshortcuts={n.tecla}
                className="group grid grid-cols-[auto_1fr_auto] items-center gap-5 rounded-panel border border-borde bg-superficie px-5 py-5 transition-colors duration-200 ease-out-quart hover:border-acento hover:bg-acento-suave"
              >
                <span className="grid size-14 place-items-center rounded-panel bg-acento text-sobre-acento">
                  <Icono aria-hidden className="size-7" strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-xl font-semibold">{n.nombre}</span>
                  <span className="mt-1 block text-texto-2">{n.frase}</span>
                </span>
                <span className="flex items-center gap-3 text-texto-2">
                  <kbd className="rounded-control border border-borde-control px-2 py-0.5 font-mono text-sm">{n.tecla}</kbd>
                  <ArrowRight aria-hidden className="size-5 transition-transform duration-200 ease-out-quart group-hover:translate-x-1 group-hover:text-acento" />
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </main>
  )
}
