'use client'

import type { EstadoNegocio, Producto } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { franjasEan13 } from '../barras'
import { agruparImei } from './lineas'

/** Uno de cada categoría por vuelta, para que se vea la variedad del negocio. */
export function surtido(productos: Producto[], cuantos: number): Producto[] {
  const grupos = [...new Set(productos.map(p => p.categoria))].map(c => productos.filter(p => p.categoria === c))
  const lista: Producto[] = []
  for (let i = 0; lista.length < Math.min(cuantos, productos.length); i++) {
    for (const g of grupos) if (g[i] && lista.length < cuantos) lista.push(g[i])
  }
  return lista
}

function Barras({ codigo }: { codigo: string }) {
  const franjas = franjasEan13(codigo)
  if (!franjas) return <span className="block font-mono text-xs text-texto-2">{codigo}</span>
  return (
    <span className="block">
      <svg aria-hidden viewBox="0 0 95 20" preserveAspectRatio="none" className="block h-6 w-full" shapeRendering="crispEdges">
        {[...franjas].map((f, i) => (f === '1' ? <rect key={i} x={i} width={1} height={20} fill="currentColor" /> : null))}
      </svg>
      <span className="mt-1 block font-mono text-[11px] leading-none text-texto-2">{codigo}</span>
    </span>
  )
}

interface Props {
  estado: EstadoNegocio
  cuantos: number
  onElegir: (codigo: string) => void
}

/** Etiquetas de góndola: en la demo no hay lector, así que tocar una etiqueta equivale a escanearla. */
export function Etiquetas({ estado, cuantos, onElegir }: Props) {
  const vendido = estado.modulos.includes('retoma') ? estado.seriales.find(s => s.estado === 'vendido') : undefined
  return (
    <section aria-labelledby="etiquetas">
      <h2 id="etiquetas" className="text-lg font-semibold">Escanea el primer producto</h2>
      <p className="mt-1 text-texto-2">¿No tienes lector a la mano? Toca una etiqueta y entra igual.</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {surtido(estado.productos, cuantos).map(p => (
          <li key={p.id} className="flex">
            <button type="button" onClick={() => onElegir(p.codigoBarras ?? p.nombre)} className="tarjeta flex w-full flex-col p-3.5 text-left transition-colors duration-100 hover:border-acento hover:bg-acento-suave">
              <span className="line-clamp-2 min-h-[2.5em] text-[15px] font-medium leading-tight">{p.nombre}</span>
              <span className="letra-visor mb-3 mt-1.5 text-2xl leading-none">
                {formatearPesos(p.presentaciones[0].precio)}
                {p.control === 'peso' && <span className="text-base"> / kg</span>}
              </span>
              <span className="mt-auto">
                {p.codigoBarras ? <Barras codigo={p.codigoBarras} /> : <span className="block text-sm text-texto-2">Se vende por IMEI</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {vendido && (
        <button type="button" onClick={() => onElegir(vendido.imei)} aria-label="Un iPhone que ya se vendió" className="mt-3 flex min-h-11 flex-wrap items-center gap-x-3 rounded-control border border-peligro/50 px-3.5 py-2 text-left font-medium text-peligro transition-colors duration-100 hover:bg-peligro-suave">
          Un iPhone que ya se vendió <span className="font-mono text-sm">{agruparImei(vendido.imei)}</span>
        </button>
      )}
    </section>
  )
}
