import { ViewTransition } from 'react'
import Link from 'next/link'
import type { Negocio } from '@/dominio/tipos'
import { AtajosSelector } from '@/ui/AtajosSelector'
import { INFO_NEGOCIOS } from '@/ui/negocios'

/** Lo que sale impreso en cada local: ahí se ve en qué se diferencian. */
const MUESTRAS: Record<Negocio, { detalle: string; valor?: string }[]> = {
  celulares: [
    { detalle: 'iPhone 15 128 GB', valor: '3.899.000' },
    { detalle: 'IMEI 35 390211 000100' },
    { detalle: 'Garantía 12 meses' },
    { detalle: 'Vidrio templado', valor: '25.000' },
    { detalle: 'Recibe retoma', valor: '−800.000' },
    { detalle: 'PAGA', valor: '3.124.000' },
  ],
  licoreria: [
    { detalle: 'Aguardiente 750 ml' },
    { detalle: '1 caja x12', valor: '594.000' },
    { detalle: 'Cerveza lata 330 ml' },
    { detalle: '2 six-pack', valor: '43.000' },
    { detalle: 'Salen 24 unidades' },
    { detalle: 'TOTAL', valor: '637.000' },
  ],
  minimercado: [
    { detalle: 'Arroz blanco 1 kg', valor: '4.900' },
    { detalle: 'Leche entera 1,1 L', valor: '4.800' },
    { detalle: 'Aguacate Hass' },
    { detalle: '0,75 kg × 6.900', valor: '5.175' },
    { detalle: 'Fiado a Carmen' },
    { detalle: 'QUEDA DEBIENDO', valor: '14.875' },
  ],
  discoteca: [
    { detalle: 'Mesa 3' },
    { detalle: 'Desde 9:40 p. m.' },
    { detalle: '2 mojito', valor: '56.000' },
    { detalle: '1 botella tequila', valor: '320.000' },
    { detalle: 'Cuenta abierta' },
    { detalle: 'VA EN', valor: '376.000' },
  ],
}

export default function Selector() {
  return (
    <main className="flex min-h-dvh flex-col">
      <AtajosSelector />
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 px-5 py-7 sm:px-8 lg:py-9">
        <h1 className="letra-letrero text-[2.25rem] leading-none sm:text-[3rem]">¿Qué negocio tienes?</h1>
        <p className="max-w-[52ch] text-texto-2">
          Es un solo sistema que cambia con cada tienda. Esta demo usa datos inventados y no guarda nada al apagarse.
        </p>
      </div>

      <ol aria-label="Tipos de negocio" className="grid flex-1 sm:grid-cols-2 lg:grid-cols-4">
        {INFO_NEGOCIOS.map(n => {
          const Icono = n.icono
          return (
            <li key={n.id} data-negocio={n.id} className="flex">
              <ViewTransition name={`letrero-${n.id}`} share="letrero" default="none">
                <Link
                  href={`/${n.id}/vender`}
                  aria-keyshortcuts={n.tecla}
                  className="group relative flex w-full flex-col overflow-hidden bg-letrero text-sobre-letrero -outline-offset-8 focus-visible:outline-sobre-letrero"
                >
                  <span className="flex flex-col gap-2 p-5 sm:p-7">
                    <span className="flex items-center justify-between">
                      <Icono aria-hidden className="size-7" strokeWidth={1.75} />
                      <kbd className="tecla hidden lg:inline-grid">{n.tecla}</kbd>
                    </span>
                    <span className="letra-letrero mt-1 text-[1.75rem] leading-tight lg:text-[clamp(1.5rem,2.5vw,2.75rem)]">{n.nombre}</span>
                    <span className="max-w-[34ch] leading-snug">{n.frase}</span>
                  </span>
                  <span aria-hidden className="mt-auto hidden px-7 pt-6 sm:block">
                    <span className="papel block translate-y-4 px-4 pb-12 pt-5 font-mono text-[13px] leading-7 xl:px-5 xl:text-sm xl:leading-8 transition-transform duration-200 ease-out-quart group-hover:translate-y-0 group-focus-visible:translate-y-0">
                      {MUESTRAS[n.id].map(m => (
                        <span key={m.detalle} className="flex justify-between gap-3 last:mt-2 last:border-t last:border-dashed last:border-borde last:pt-2 last:font-bold">
                          <span className="truncate">{m.detalle}</span>
                          {m.valor && <span>{m.valor}</span>}
                        </span>
                      ))}
                    </span>
                  </span>
                </Link>
              </ViewTransition>
            </li>
          )
        })}
      </ol>
    </main>
  )
}
