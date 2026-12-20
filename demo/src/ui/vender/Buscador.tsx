'use client'

import { forwardRef, useId, useMemo, useState } from 'react'
import { Barcode, Search } from 'lucide-react'
import type { Control, EstadoNegocio, LineaCarrito, Producto } from '@/dominio/tipos'
import { buscarParaVender, parsearCantidad } from '@/dominio/vender'
import { formatearPesos } from '@/dominio/plata'
import { agruparImei } from './lineas'

interface Props {
  estado: EstadoNegocio
  imeisEnCarrito: string[]
  onAgregar: (linea: LineaCarrito, control: Control) => void
  onEnfocar: () => void
}

type Pendiente = { tipo: 'peso' | 'imei'; producto: Producto } | null

export const Buscador = forwardRef<HTMLInputElement, Props>(function Buscador({ estado, imeisEnCarrito, onAgregar, onEnfocar }, ref) {
  const [texto, setTexto] = useState('')
  const [activo, setActivo] = useState(0)
  const [pendiente, setPendiente] = useState<Pendiente>(null)
  const [kg, setKg] = useState('')
  const [aviso, setAviso] = useState('')
  const idLista = useId()

  const resultados = useMemo(() => buscarParaVender(estado, texto), [estado, texto])
  const verLista = texto.trim().length > 0 && resultados.length > 0

  function cerrarPendiente() {
    setPendiente(null)
    setKg('')
    onEnfocar()
  }

  function seleccionar(i: number) {
    const r = resultados[i]
    if (!r) {
      setAviso(texto.trim() ? `No encontramos «${texto.trim()}». Revisa el código o busca por nombre.` : '')
      return
    }
    const p = estado.productos.find(x => x.id === r.productoId)!
    setTexto('')
    setActivo(0)
    setAviso('')
    if (r.imei) return onAgregar({ productoId: p.id, presentacionId: r.presentacionId, cantidad: 1, imei: r.imei }, p.control)
    if (p.control === 'serial') return setPendiente({ tipo: 'imei', producto: p })
    if (p.control === 'peso') return setPendiente({ tipo: 'peso', producto: p })
    onAgregar({ productoId: p.id, presentacionId: r.presentacionId, cantidad: 1 }, p.control)
  }

  function alTeclear(ev: React.KeyboardEvent<HTMLInputElement>) {
    if (ev.key === 'ArrowDown' && verLista) { setActivo(a => (a + 1) % resultados.length); ev.preventDefault() }
    if (ev.key === 'ArrowUp' && verLista) { setActivo(a => (a - 1 + resultados.length) % resultados.length); ev.preventDefault() }
    if (ev.key === 'Enter') { seleccionar(activo); ev.preventDefault() }
    if (ev.key === 'Escape') { setTexto(''); setAviso('') }
  }

  function agregarPeso() {
    if (!pendiente) return
    const cantidad = parsearCantidad(kg)
    if (cantidad === null) return setAviso('Escribe los kilos, por ejemplo 0,75')
    onAgregar({ productoId: pendiente.producto.id, presentacionId: pendiente.producto.presentaciones[0].id, cantidad }, 'peso')
    setAviso('')
    cerrarPendiente()
  }

  const imeisDisponibles = pendiente?.tipo === 'imei'
    ? estado.seriales.filter(s => s.productoId === pendiente.producto.id && s.estado === 'en_stock' && !imeisEnCarrito.includes(s.imei))
    : []

  return (
    <div className="relative">
      <label htmlFor="buscador" className="mb-2 flex items-center gap-2 text-sm font-medium text-texto-2">
        <Barcode aria-hidden className="size-4" /> Escanea o busca un producto
      </label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-texto-2" />
        <input
          ref={ref}
          id="buscador"
          role="combobox"
          aria-expanded={verLista}
          aria-controls={idLista}
          aria-activedescendant={verLista ? `${idLista}-${activo}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          autoFocus
          value={texto}
          onChange={ev => { setTexto(ev.target.value); setActivo(0); setAviso('') }}
          onKeyDown={alTeclear}
          placeholder={estado.seriales.length ? 'Código de barras, IMEI o nombre' : 'Código de barras o nombre'}
          className="campo h-14 w-full rounded-panel pl-12 pr-4 text-base sm:pr-24 sm:text-lg placeholder:text-texto-2/70"
        />
        <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 items-center gap-1.5 text-xs text-texto-2 sm:flex">
          <kbd className="tecla">Enter</kbd> agrega
        </span>
      </div>

      {verLista && (
        <ul id={idLista} role="listbox" aria-label="Resultados" className="flotante menu-abrir absolute inset-x-0 top-full z-10 mt-2 max-h-80 overflow-auto p-1.5">
          {resultados.map((r, i) => {
            const p = estado.productos.find(x => x.id === r.productoId)!
            return (
              <li
                key={`${r.productoId}-${r.imei ?? ''}`}
                id={`${idLista}-${i}`}
                role="option"
                aria-selected={i === activo}
                onMouseDown={ev => { ev.preventDefault(); seleccionar(i) }}
                onMouseEnter={() => setActivo(i)}
                className={`flex cursor-pointer items-center justify-between gap-4 rounded-control px-3 py-2.5 transition-colors duration-100 ${i === activo ? 'bg-acento-suave text-texto' : ''}`}
              >
                <span>
                  {r.etiqueta}
                  {r.imei && <span className="ml-2 font-mono text-sm text-texto-2">{agruparImei(r.imei)}</span>}
                </span>
                <span className="cifra font-medium text-texto-2">{formatearPesos(p.presentaciones[0].precio)}{p.control === 'peso' ? ' / kg' : ''}</span>
              </li>
            )
          })}
        </ul>
      )}

      {pendiente?.tipo === 'peso' && (
        <div className="entrar mt-3 flex flex-wrap items-center gap-3 rounded-panel border border-acento/30 bg-acento-suave p-4">
          <label htmlFor="kg" className="font-medium">¿Cuántos kg de {pendiente.producto.nombre}?</label>
          <input
            id="kg"
            autoFocus
            inputMode="decimal"
            aria-label={`kg de ${pendiente.producto.nombre}`}
            value={kg}
            onChange={ev => setKg(ev.target.value)}
            onKeyDown={ev => { if (ev.key === 'Enter') agregarPeso(); if (ev.key === 'Escape') cerrarPendiente() }}
            placeholder="0,75"
            className="campo cifra h-10 w-28 rounded-control px-3 text-right"
          />
          <button type="button" onClick={agregarPeso} className="boton-primario h-10 rounded-control px-4 font-semibold">Agregar</button>
          <button type="button" onClick={cerrarPendiente} className="h-10 rounded-control px-3 text-texto-2 transition-colors hover:bg-superficie hover:text-texto">Cancelar</button>
        </div>
      )}

      {pendiente?.tipo === 'imei' && (
        <div className="entrar mt-3 rounded-panel border border-acento/30 bg-acento-suave p-4" onKeyDown={ev => { if (ev.key === 'Escape') cerrarPendiente() }}>
          <p className="font-medium">Escanea el IMEI de la caja o elige uno de {pendiente.producto.nombre}:</p>
          {imeisDisponibles.length === 0
            ? <p className="mt-2 text-texto-2">No quedan equipos de este modelo en la tienda.</p>
            : (
              <div role="listbox" aria-label="IMEI disponibles" className="mt-2 flex flex-wrap gap-2">
                {imeisDisponibles.map((s, i) => (
                  <button
                    key={s.imei}
                    type="button"
                    role="option"
                    aria-selected={false}
                    autoFocus={i === 0}
                    onClick={() => { onAgregar({ productoId: s.productoId, presentacionId: pendiente.producto.presentaciones[0].id, cantidad: 1, imei: s.imei }, 'serial'); cerrarPendiente() }}
                    className="boton-secundario h-10 rounded-control px-3 font-mono text-sm"
                  >
                    {agruparImei(s.imei)}
                  </button>
                ))}
              </div>
            )}
          <button type="button" onClick={cerrarPendiente} className="mt-3 h-9 rounded-control px-2 text-sm text-texto-2 transition-colors hover:bg-superficie hover:text-texto">Cancelar</button>
        </div>
      )}

      {aviso && <p role="status" className="mt-2 text-sm text-aviso">{aviso}</p>}
    </div>
  )
})
