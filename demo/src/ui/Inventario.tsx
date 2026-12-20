'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Boxes, PackageSearch, Receipt, Search, TrendingUp, TriangleAlert, Trophy, Wallet } from 'lucide-react'
import type { EstadoNegocio, Negocio, Producto } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { useEstadoDemo } from './useEstadoDemo'
import { QrCelular } from './QrCelular'

const kg = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

type Nivel = 'bien' | 'bajo' | 'agotado' | 'sin_control'

interface Existencia { texto: string; cantidad: number; nivel: Nivel }

function existencias(p: Producto, n: EstadoNegocio): Existencia {
  if (p.control === 'sin_inventario') return { texto: 'No se cuenta', cantidad: 0, nivel: 'sin_control' }
  const c = p.control === 'serial'
    ? n.seriales.filter(s => s.productoId === p.id && s.estado === 'en_stock').length
    : n.stock[p.id] ?? 0
  const texto = p.control === 'serial'
    ? `${c} ${c === 1 ? 'equipo' : 'equipos'}`
    : p.control === 'peso' ? `${kg.format(c)} kg` : `${c} ${c === 1 ? 'unidad' : 'unidades'}`
  const nivel: Nivel = c <= 0 ? 'agotado' : c < p.stockMinimo ? 'bajo' : 'bien'
  return { texto, cantidad: c, nivel }
}

const ETIQUETA: Record<Nivel, string> = { bien: 'Bien', bajo: 'Por acabarse', agotado: 'Agotado', sin_control: 'Sin conteo' }
const TONO: Record<Nivel, string> = {
  bien: 'bg-exito-suave text-exito',
  bajo: 'bg-aviso-suave text-aviso',
  agotado: 'bg-peligro-suave text-peligro',
  sin_control: 'bg-panel text-texto-2',
}
const BARRA: Record<Nivel, string> = { bien: 'bg-acento/60', bajo: 'bg-aviso', agotado: 'bg-peligro', sin_control: 'bg-borde' }

type Filtro = 'todos' | 'alerta'

export function Inventario({ negocio }: { negocio: Negocio }) {
  const { estado, resumen, version, sinConexion } = useEstadoDemo(negocio)
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  // Resalta el total solo cuando cambia por una venta, no en la primera carga.
  const primera = useRef<number | null>(null)
  useEffect(() => { if (version && primera.current === null) primera.current = version }, [version])
  const resaltar = primera.current !== null && version !== primera.current

  const todas = useMemo(() => (estado ? estado.productos.map(p => ({ p, ...existencias(p, estado) })) : []), [estado])
  const categorias = useMemo(() => [...new Set(todas.map(f => f.p.categoria))], [todas])
  const enAlerta = todas.filter(f => f.nivel === 'bajo' || f.nivel === 'agotado').length

  const filas = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    return todas
      .filter(f => !q || sinTildes(`${f.p.nombre} ${f.p.categoria} ${f.p.codigoBarras ?? ''}`).includes(q))
      .filter(f => !categoria || f.p.categoria === categoria)
      .filter(f => filtro === 'todos' || f.nivel === 'bajo' || f.nivel === 'agotado')
  }, [todas, busqueda, categoria, filtro])

  if (!estado || !resumen) {
    return (
      <main aria-busy="true" className="mx-auto grid w-full max-w-7xl gap-4 p-4 sm:p-6 lg:p-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="h-32 animate-pulse rounded-panel bg-panel" />)}</div>
        <div className="h-96 animate-pulse rounded-panel bg-panel/60" />
      </main>
    )
  }

  const maxTop = Math.max(1, ...resumen.top.map(t => t.unidades))
  const ticket = resumen.numeroVentas ? Math.round(resumen.totalVendido / resumen.numeroVentas) : 0

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 md:py-8 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Inventario</h1>
          <p className="mt-1 text-texto-2">Lo que se vendió hoy y lo que queda en la tienda.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`flex h-8 items-center gap-2 rounded-full px-3 text-xs font-semibold ${sinConexion ? 'bg-peligro-suave text-peligro' : 'bg-exito-suave text-exito'}`}>
            <span aria-hidden className="relative flex size-2">
              {!sinConexion && <span className="absolute inset-0 animate-ping rounded-full bg-exito opacity-60" />}
              <span className={`relative size-2 rounded-full ${sinConexion ? 'bg-peligro' : 'bg-exito'}`} />
            </span>
            {sinConexion ? 'Sin conexión' : 'En vivo'}
          </span>
          <QrCelular />
        </div>
      </header>

      {/* Indicadores: cada uno sale de un dato real del día, nada de adorno. */}
      <section aria-label="Resumen del día" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <section aria-labelledby="hoy" className="tarjeta entrar col-span-2 flex flex-col justify-between gap-4 overflow-hidden p-5 lg:col-span-1">
          <div className="flex items-center justify-between gap-3">
            <h2 id="hoy" className="text-sm font-medium text-texto-2">Vendido hoy</h2>
            <span className="grid size-9 place-items-center rounded-control bg-acento text-sobre-acento shadow-[inset_0_1px_0_oklch(1_0_0/0.2),0_4px_12px_-4px_var(--acento)]"><Wallet aria-hidden className="size-4" /></span>
          </div>
          <div>
            <p key={version} data-testid="vendido-hoy" aria-live="polite" className={`cifra -mx-1 rounded-control px-1 text-3xl font-bold tracking-tight whitespace-nowrap ${resaltar ? 'linea-nueva' : ''}`}>
              {formatearPesos(resumen.totalVendido)}
            </p>
            <p className="mt-1 text-sm text-texto-2">{resumen.numeroVentas} {resumen.numeroVentas === 1 ? 'venta' : 'ventas'}</p>
          </div>
        </section>
        <Indicador className="col-span-2 sm:col-span-1" icono={Receipt} titulo="Ticket promedio" valor={ticket ? formatearPesos(ticket) : '—'} detalle="Por cada venta de hoy" />
        <Indicador icono={Boxes} titulo="Productos" valor={String(todas.length)} detalle={`En ${categorias.length} ${categorias.length === 1 ? 'categoría' : 'categorías'}`} />
        <Indicador
          icono={TriangleAlert}
          titulo="Para reponer"
          valor={String(enAlerta)}
          detalle={enAlerta ? 'Bajo el mínimo o agotados' : 'Todo sobre el mínimo'}
          tono={enAlerta ? 'aviso' : 'exito'}
        />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="existencias" className="tarjeta flex min-w-0 flex-col overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-borde p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="existencias" className="flex items-center gap-2 font-semibold">
                Existencias
                <span className="cifra rounded-full bg-panel px-2 py-0.5 text-xs font-medium text-texto-2">{filas.length}</span>
              </h2>
              <div role="group" aria-label="Mostrar" className="flex rounded-[11px] bg-panel p-1 text-sm">
                {([['todos', 'Todos'], ['alerta', `Para reponer · ${enAlerta}`]] as const).map(([id, nombre]) => (
                  <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}
                    className={`h-8 rounded-lg px-3 font-medium transition-[background-color,color,box-shadow] duration-150 ${filtro === id ? 'bg-superficie text-texto shadow-[var(--sombra-1)]' : 'text-texto-2 hover:text-texto'}`}>
                    {nombre}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-texto-2" />
              <input
                type="search"
                aria-label="Buscar en existencias"
                value={busqueda}
                onChange={ev => setBusqueda(ev.target.value)}
                placeholder="Buscar producto o código"
                className="campo h-11 w-full rounded-control pl-10 pr-3"
              />
            </div>
            {categorias.length > 1 && (
              <div role="group" aria-label="Categorías" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-0.5">
                {[null, ...categorias].map(c => {
                  const activa = categoria === c
                  return (
                    <button key={c ?? 'todas'} type="button" aria-pressed={activa} onClick={() => setCategoria(c)}
                      className={`h-8 shrink-0 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 ${activa ? 'border-acento bg-acento text-sobre-acento' : 'border-borde bg-superficie text-texto-2 hover:border-acento/50 hover:text-texto'}`}>
                      {c ?? 'Todas'}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <ul aria-label="Existencias" className="divide-y divide-borde">
            {filas.map(({ p, texto, cantidad, nivel }) => {
              const tope = Math.max(p.stockMinimo * 2, cantidad, 1)
              return (
                <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 transition-[background-color] hover:bg-fondo">
                  <span aria-hidden className="grid size-10 place-items-center rounded-control bg-acento-suave text-sm font-semibold text-acento">
                    {p.nombre.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 font-medium sm:line-clamp-1">{p.nombre}</span>
                    <span className="mt-0.5 flex items-center gap-2 text-xs text-texto-2">
                      <span className="truncate">{p.categoria}</span>
                      {nivel !== 'sin_control' && p.stockMinimo > 0 && <span className="hidden shrink-0 sm:inline">· mínimo {kg.format(p.stockMinimo)}</span>}
                    </span>
                    {nivel !== 'sin_control' && (
                      <span aria-hidden className="mt-2 block h-1.5 max-w-56 overflow-hidden rounded-full bg-panel">
                        <span className={`block h-full rounded-full ${BARRA[nivel]} transition-[width] duration-500 ease-out-quart`} style={{ width: `${Math.min(100, (cantidad / tope) * 100)}%` }} />
                      </span>
                    )}
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className={`cifra font-semibold ${nivel === 'sin_control' ? 'text-sm font-normal text-texto-2' : ''}`}>{texto}</span>
                    {(nivel === 'bajo' || nivel === 'agotado') && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONO[nivel]}`}>{ETIQUETA[nivel]}</span>}
                  </span>
                </li>
              )
            })}
            {filas.length === 0 && (
              <li className="flex flex-col items-center gap-3 px-5 py-12 text-center text-texto-2">
                <PackageSearch aria-hidden className="size-8" strokeWidth={1.5} />
                {busqueda ? <>Nada coincide con «{busqueda}».</> : 'No hay productos con este filtro.'}
              </li>
            )}
          </ul>
        </section>

        <div className="order-first flex flex-col gap-6 lg:order-none">
          <section aria-labelledby="bajos" className="tarjeta entrar overflow-hidden">
            <h2 id="bajos" className="flex items-center gap-2 border-b border-borde px-5 py-4 font-semibold">
              <span className="grid size-7 place-items-center rounded-lg bg-aviso-suave text-aviso"><TriangleAlert aria-hidden className="size-4" /></span>
              Por acabarse
            </h2>
            {resumen.bajos.length === 0
              ? <p className="px-5 py-6 text-sm text-texto-2">Nada por debajo del mínimo. Buen momento para no pedir.</p>
              : (
                <ul className="divide-y divide-borde">
                  {resumen.bajos.map(b => (
                    <li key={b.productoId} className="flex items-center justify-between gap-3 px-5 py-3">
                      <span className="min-w-0 truncate text-sm font-medium">{b.nombre}</span>
                      <span className="cifra shrink-0 text-right text-xs text-texto-2">
                        <strong className="block text-sm text-aviso">quedan {kg.format(b.stock)}</strong>
                        mínimo {kg.format(b.minimo)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
          </section>

          <section aria-labelledby="top" className="tarjeta overflow-hidden">
            <h2 id="top" className="flex items-center gap-2 border-b border-borde px-5 py-4 font-semibold">
              <span className="grid size-7 place-items-center rounded-lg bg-acento-suave text-acento"><Trophy aria-hidden className="size-4" /></span>
              Lo más vendido hoy
            </h2>
            {resumen.top.length === 0
              ? (
                <p className="flex flex-col items-center gap-2 px-5 py-8 text-center text-sm text-texto-2">
                  <TrendingUp aria-hidden className="size-6" strokeWidth={1.5} />
                  Todavía no hay ventas hoy. Haz una desde la caja y aparece aquí.
                </p>
              )
              : (
                <ol className="flex flex-col gap-4 p-5">
                  {resumen.top.map((t, i) => (
                    <li key={t.nombre} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2">
                      <span className={`cifra grid size-6 place-items-center rounded-full text-xs font-bold ${i === 0 ? 'bg-acento text-sobre-acento' : 'bg-panel text-texto-2'}`}>{i + 1}</span>
                      <span>
                        <span className="flex justify-between gap-3 text-sm"><span className="truncate font-medium">{t.nombre}</span><span className="cifra shrink-0 text-texto-2">{kg.format(t.unidades)}</span></span>
                        <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-panel">
                          <span className="block h-full rounded-full bg-acento transition-[width] duration-500 ease-out-quart" style={{ width: `${(t.unidades / maxTop) * 100}%` }} />
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
          </section>
        </div>
      </div>
    </main>
  )
}

function Indicador({ icono: Icono, titulo, valor, detalle, tono, className = '' }: {
  icono: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  titulo: string
  valor: string
  detalle: string
  tono?: 'aviso' | 'exito'
  className?: string
}) {
  const color = tono === 'aviso' ? 'bg-aviso-suave text-aviso' : tono === 'exito' ? 'bg-exito-suave text-exito' : 'bg-panel text-texto-2'
  return (
    <div className={`tarjeta entrar flex flex-col justify-between gap-4 p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-texto-2">{titulo}</h2>
        <span className={`grid size-9 place-items-center rounded-control ${color}`}><Icono aria-hidden className="size-4" /></span>
      </div>
      <div>
        <p className="cifra text-2xl font-bold tracking-tight whitespace-nowrap">{valor}</p>
        <p className="mt-1 text-sm text-texto-2">{detalle}</p>
      </div>
    </div>
  )
}
