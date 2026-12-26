'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import type { EstadoNegocio, Producto } from '@/dominio/tipos'
import { formatearPesos } from '@/dominio/plata'
import { Cargando } from './Cargando'
import { useEstadoDemo } from './ProveedorEstado'
import { QrCelular } from './QrCelular'
import { Visor } from './Visor'

const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })
const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

type Nivel = 'bien' | 'bajo' | 'agotado' | 'sin_control'

function existencias(p: Producto, n: EstadoNegocio): { texto: string; cantidad: number; nivel: Nivel } {
  if (p.control === 'sin_inventario') return { texto: 'No se cuenta', cantidad: 0, nivel: 'sin_control' }
  const c = p.control === 'serial'
    ? n.seriales.filter(s => s.productoId === p.id && s.estado === 'en_stock').length
    : n.stock[p.id] ?? 0
  const texto = p.control === 'serial'
    ? `${c} ${c === 1 ? 'equipo' : 'equipos'}`
    : p.control === 'peso' ? `${numero.format(c)} kg` : `${c} ${c === 1 ? 'unidad' : 'unidades'}`
  return { texto, cantidad: c, nivel: c <= 0 ? 'agotado' : c < p.stockMinimo ? 'bajo' : 'bien' }
}

const ESTANTE: Record<Nivel, string> = { bien: 'bg-acento', bajo: 'bg-aviso', agotado: 'bg-peligro', sin_control: '' }

/** Cuánto queda frente al mínimo. La raya marca el mínimo: si la barra no la alcanza, hay que pedir. */
function Estante({ cantidad, minimo, nivel }: { cantidad: number; minimo: number; nivel: Nivel }) {
  const tope = minimo * 3
  return (
    <span aria-hidden className="relative block h-2 w-full bg-panel">
      <span className={`block h-full origin-left transition-transform duration-500 ease-out-quart ${ESTANTE[nivel]}`} style={{ transform: `scaleX(${Math.min(1, cantidad / tope)})` }} />
      <span className="absolute -inset-y-1 left-1/3 w-0.5 bg-texto" />
    </span>
  )
}

export function Inventario() {
  const { estado, resumen, sinConexion } = useEstadoDemo()
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState<string | null>(null)
  const [soloReponer, setSoloReponer] = useState(false)

  const todas = useMemo(() => (estado ? estado.productos.map(p => ({ p, ...existencias(p, estado) })) : []), [estado])
  const categorias = useMemo(() => [...new Set(todas.map(f => f.p.categoria))], [todas])
  const reponer = todas.filter(f => f.nivel === 'bajo' || f.nivel === 'agotado').length
  const filas = useMemo(() => {
    const q = sinTildes(busqueda.trim())
    return todas
      .filter(f => !q || sinTildes(`${f.p.nombre} ${f.p.categoria} ${f.p.codigoBarras ?? ''}`).includes(q))
      .filter(f => !categoria || f.p.categoria === categoria)
      .filter(f => !soloReponer || f.nivel === 'bajo' || f.nivel === 'agotado')
  }, [todas, busqueda, categoria, soloReponer])

  if (!estado || !resumen) return <Cargando />

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 content-start items-start gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="flex flex-col gap-6 lg:order-last">
        <div>
          <Visor
            etiqueta="Vendido hoy"
            valor={resumen.totalVendido}
            nota={`${resumen.numeroVentas} ${resumen.numeroVentas === 1 ? 'venta' : 'ventas'}`}
            testId="vendido-hoy"
          />
          <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
            <p className="text-sm text-texto-2">{sinConexion ? 'Sin conexión: puede estar atrasado.' : 'Se actualiza solo con cada venta.'}</p>
            <QrCelular />
          </div>
        </div>

        <section aria-labelledby="bajos">
          <h2 id="bajos" className="text-lg font-semibold">Por acabarse</h2>
          {resumen.bajos.length === 0
            ? <p className="mt-1 text-texto-2">Todo está por encima del mínimo.</p>
            : (
              <ul className="mt-2 divide-y divide-borde border-y border-borde">
                {resumen.bajos.map(b => (
                  <li key={b.productoId} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="min-w-0">{b.nombre}</span>
                    <span className="cifra shrink-0 text-right"><strong className="text-aviso">quedan {numero.format(b.stock)}</strong> <span className="text-sm text-texto-2">de {numero.format(b.minimo)}</span></span>
                  </li>
                ))}
              </ul>
            )}
        </section>

        <section aria-labelledby="top" className="hidden lg:block">
          <h2 id="top" className="text-lg font-semibold">Lo más vendido hoy</h2>
          {resumen.top.length === 0
            ? <p className="mt-1 text-texto-2">Haz una venta y aparece aquí.</p>
            : (
              <ol className="mt-2 divide-y divide-borde border-y border-borde">
                {resumen.top.map(t => (
                  <li key={t.nombre} className="flex justify-between gap-3 py-2.5"><span className="min-w-0">{t.nombre}</span><span className="cifra font-semibold">{numero.format(t.unidades)}</span></li>
                ))}
              </ol>
            )}
        </section>
      </div>

      <section aria-labelledby="existencias" className="min-w-0">
        <h1 id="existencias" className="text-2xl font-semibold">Inventario</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <div className="relative min-w-60 flex-1">
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-texto-2" />
            <input type="search" aria-label="Buscar en existencias" value={busqueda} onChange={ev => setBusqueda(ev.target.value)} placeholder="Producto o código" className="campo h-11 w-full pl-10 pr-3 placeholder:text-texto-2" />
          </div>
          <select aria-label="Categoría" value={categoria ?? ''} onChange={ev => setCategoria(ev.target.value || null)} className="campo h-11 max-w-full px-2.5">
            <option value="">Todas las categorías</option>
            {categorias.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <button type="button" aria-pressed={soloReponer} onClick={() => setSoloReponer(s => !s)} className={`h-11 px-3.5 ${soloReponer ? 'boton-primario' : 'boton-secundario'}`}>Para reponer ({reponer})</button>
        </div>

        <ul aria-label="Existencias" className="tarjeta mt-4 divide-y divide-borde">
          {filas.map(({ p, texto, cantidad, nivel }) => (
            <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_10rem_7.5rem]">
              <span className="min-w-0">
                <span className="block font-medium">{p.nombre}</span>
                <span className="cifra block text-sm text-texto-2">{p.categoria}, {formatearPesos(p.presentaciones[0].precio)}{p.control === 'peso' ? ' / kg' : ''}</span>
              </span>
              <span className="order-last col-span-2 md:order-none md:col-span-1">
                {nivel !== 'sin_control' && p.stockMinimo > 0 && <Estante cantidad={cantidad} minimo={p.stockMinimo} nivel={nivel} />}
              </span>
              <span className="text-right">
                <span className={`cifra block ${nivel === 'sin_control' ? 'text-texto-2' : 'font-semibold'}`}>{texto}</span>
                {nivel === 'bajo' && <span className="block text-sm font-semibold text-aviso">Bajo el mínimo</span>}
                {nivel === 'agotado' && <span className="block text-sm font-semibold text-peligro">Agotado</span>}
              </span>
            </li>
          ))}
          {filas.length === 0 && <li className="px-4 py-10 text-center text-texto-2">{busqueda ? `Nada coincide con «${busqueda}».` : 'No hay productos con este filtro.'}</li>}
        </ul>
      </section>
    </main>
  )
}
