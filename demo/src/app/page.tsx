import Link from 'next/link'
import { ArrowRight, FileCheck2, Smartphone, Zap } from 'lucide-react'
import { AtajosSelector } from '@/ui/AtajosSelector'
import { INFO_NEGOCIOS } from '@/ui/negocios'

const PUNTOS = [
  { icono: Zap, texto: 'Vende con el teclado y el lector' },
  { icono: FileCheck2, texto: 'Factura electrónica ante la DIAN' },
  { icono: Smartphone, texto: 'El inventario, en vivo en el celular' },
]

export default function Selector() {
  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      {/* Luz de fondo muy tenue: da profundidad sin volverse decoración. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(60rem_28rem_at_15%_-10%,oklch(0.46_0.16_292/0.09),transparent_70%)]" />

      <main className="mx-auto grid min-h-dvh max-w-6xl content-center gap-12 px-6 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <AtajosSelector />
        <div className="entrar self-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-borde bg-superficie px-3 py-1 text-sm font-medium text-texto-2 shadow-[var(--sombra-1)]">
            <span aria-hidden className="size-1.5 rounded-full bg-aviso" />
            ERP POS · Demo con datos de ejemplo
          </p>
          <h1 className="mt-5 text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl">¿Qué negocio tienes?</h1>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-texto-2">
            El mismo sistema se acomoda a cada negocio: cambian el catálogo, la forma de vender y lo que ves.
            Vende, factura ante la DIAN y mira el inventario desde el celular.
          </p>
          <ul className="mt-8 flex flex-col gap-3">
            {PUNTOS.map(({ icono: Icono, texto }) => (
              <li key={texto} className="flex items-center gap-3 text-sm font-medium">
                <span className="grid size-8 place-items-center rounded-lg border border-borde bg-superficie text-texto-2 shadow-[var(--sombra-1)]"><Icono aria-hidden className="size-4" /></span>
                {texto}
              </li>
            ))}
          </ul>
        </div>

        <ol className="flex flex-col gap-3" aria-label="Tipos de negocio">
          {INFO_NEGOCIOS.map((n, i) => {
            const Icono = n.icono
            return (
              <li key={n.id} data-negocio={n.id} className="entrar" style={{ animationDelay: `${40 + i * 40}ms` }}>
                <Link
                  href={`/${n.id}/vender`}
                  aria-keyshortcuts={n.tecla}
                  className="tarjeta group grid grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-4 sm:gap-5 sm:px-5 sm:py-5 transition-[border-color,box-shadow,transform] duration-200 ease-out-quart hover:-translate-y-0.5 hover:border-acento/40 hover:shadow-[var(--sombra-2)] active:translate-y-0"
                >
                  <span className="grid size-12 place-items-center rounded-2xl sm:size-14 bg-acento text-sobre-acento shadow-[inset_0_1px_0_oklch(1_0_0/0.2),0_6px_16px_-6px_var(--acento)]">
                    <Icono aria-hidden className="size-7" strokeWidth={1.75} />
                  </span>
                  <span>
                    <span className="block text-xl font-semibold tracking-tight">{n.nombre}</span>
                    <span className="mt-1 block text-texto-2">{n.frase}</span>
                  </span>
                  <span className="flex items-center gap-3 text-texto-2">
                    <kbd className="tecla hidden sm:inline-grid">{n.tecla}</kbd>
                    <span className="grid size-9 place-items-center rounded-full bg-panel transition-colors duration-200 ease-out-quart group-hover:bg-acento group-hover:text-sobre-acento">
                      <ArrowRight aria-hidden className="size-4 transition-transform duration-200 ease-out-quart group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </main>
    </div>
  )
}
