'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, TriangleAlert } from 'lucide-react'
import type { EstadoNegocio, Negocio, Producto } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { useEstadoDemo } from './useEstadoDemo'
import { QrCelular } from './QrCelular'

const kg = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function existencias(p: Producto, n: EstadoNegocio): { texto: string; bajo: boolean } {
  if (p.control === 'sin_inventario') return { texto: 'No se cuenta', bajo: false }
  if (p.control === 'serial') {
    const c = n.seriales.filter(s => s.productoId === p.id && s.estado === 'en_stock').length
    return { texto: `${c} ${c === 1 ? 'equipo' : 'equipos'}`, bajo: c < p.stockMinimo }
  }
  const s = n.stock[p.id] ?? 0
  return { texto: p.control === 'peso' ? `${kg.format(s)} kg` : `${s} ${s === 1 ? 'unidad' : 'unidades'}`, bajo: s < p.stockMinimo }
}

export function Inventario({ negocio }: { negocio: Negocio }) {
  const { estado, resumen, version, sinConexion } = useEstadoDemo(negocio)
  const [busqueda, setBusqueda] = useState('')
  // Resalta el total solo cuando cambia por una venta, no en la primera carga.
  const primera = useRef<number | null>(null)
  useEffect(() => { if (version && primera.current === null) primera.current = version }, [version])
  const resaltar = primera.current !== null && version !== primera.current

  const filas = useMemo(() => {
    if (!estado) return []
    const q = sinTildes(busqueda.trim())
    return estado.productos
      .filter(p => !q || sinTildes(`${p.nombre} ${p.categoria} ${p.codigoBarras ?? ''}`).includes(q))
      .map(p => ({ p, ...existencias(p, estado) }))
  }, [estado, busqueda])

  if (!estado || !resumen) {
    return <main aria-busy="true" className="mx-auto w-full max-w-5xl p-4"><div className="h-28 animate-pulse rounded-panel bg-panel" /></main>
  }

  const maxTop = Math.max(1, ...resumen.top.map(t => t.unidades))

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-x-10 gap-y-8 px-4 py-5 sm:px-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:py-8">
      <div className="flex flex-col gap-8">
        <section aria-labelledby="hoy">
          <div className="flex items-center justify-between gap-3">
            <h1 id="hoy" className="text-sm font-medium text-texto-2">Vendido hoy</h1>
            <span className="flex items-center gap-2 text-xs text-texto-2">
              <span aria-hidden className={`size-2 rounded-full ${sinConexion ? 'bg-peligro' : 'bg-exito'}`} />
              {sinConexion ? 'Sin conexión' : 'En vivo'}
            </span>
          </div>
          <p key={version} data-testid="vendido-hoy" aria-live="polite" className={`cifra -mx-1 ${resaltar ? 'linea-nueva' : ''} mt-1 rounded-control px-1 text-3xl font-bold`}>
            {formatearPesos(resumen.totalVendido)}
          </p>
          <p className="mt-1 text-texto-2">{resumen.numeroVentas} {resumen.numeroVentas === 1 ? 'venta' : 'ventas'}</p>
        </section>

        {resumen.bajos.length > 0 && (
          <section aria-labelledby="bajos" className="rounded-panel border border-aviso/40 bg-aviso-suave p-4">
            <h2 id="bajos" className="flex items-center gap-2 font-semibold text-aviso"><TriangleAlert aria-hidden className="size-4" />Por acabarse</h2>
            <ul className="mt-2 divide-y divide-aviso/20">
              {resumen.bajos.map(b => (
                <li key={b.productoId} className="flex justify-between gap-3 py-2">
                  <span>{b.nombre}</span>
                  <span className="cifra shrink-0 text-texto-2">quedan <strong className="text-texto">{kg.format(b.stock)}</strong>, mínimo {kg.format(b.minimo)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="top">
          <h2 id="top" className="font-semibold">Lo más vendido hoy</h2>
          {resumen.top.length === 0
            ? <p className="mt-2 text-texto-2">Todavía no hay ventas hoy. Haz una desde la caja y aparece aquí.</p>
            : (
              <ol className="mt-3 flex flex-col gap-3">
                {resumen.top.map(t => (
                  <li key={t.nombre}>
                    <div className="flex justify-between gap-3 text-sm"><span>{t.nombre}</span><span className="cifra text-texto-2">{kg.format(t.unidades)}</span></div>
                    <div aria-hidden className="mt-1 h-1.5 rounded-full bg-panel">
                      <div className="h-full rounded-full bg-acento" style={{ width: `${(t.unidades / maxTop) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
        </section>
      </div>

      <section aria-labelledby="existencias" className="flex flex-col">
        <div className="flex items-center justify-between gap-3">
          <h2 id="existencias" className="font-semibold">Existencias</h2>
          <QrCelular />
        </div>
        <div className="relative mt-3">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-texto-2" />
          <input
            type="search"
            aria-label="Buscar en existencias"
            value={busqueda}
            onChange={ev => setBusqueda(ev.target.value)}
            placeholder="Buscar producto"
            className="h-11 w-full rounded-control border border-borde-control bg-superficie pl-9 pr-3"
          />
        </div>
        <ul aria-label="Existencias" className="mt-2 divide-y divide-borde">
          {filas.map(({ p, texto, bajo }) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block truncate">{p.nombre}</span>
                <span className="block text-xs text-texto-2">{p.categoria}</span>
              </span>
              <span className={`cifra shrink-0 ${bajo ? 'font-semibold text-aviso' : ''} ${p.control === 'sin_inventario' ? 'text-sm text-texto-2' : ''}`}>{texto}</span>
            </li>
          ))}
          {filas.length === 0 && <li className="py-6 text-center text-texto-2">Nada coincide con «{busqueda}».</li>}
        </ul>
      </section>
    </main>
  )
}
