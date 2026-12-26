'use client'

import { useEffect, useRef, useState } from 'react'

interface Props {
  etiqueta: string
  boton: React.ReactNode
  claseBoton: string
  claseLista: string
  children: (cerrar: () => void) => React.ReactNode
}

/** Menú desplegable: flechas para moverse, Escape o clic afuera para cerrar, y el foco vuelve al botón. */
export function Menu({ etiqueta, boton, claseBoton, claseLista, children }: Props) {
  const [abierto, setAbierto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const refBoton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const items = () => [...(raiz.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    items()[0]?.focus()
    const alClic = (ev: MouseEvent) => { if (!raiz.current?.contains(ev.target as Node)) setAbierto(false) }
    const alTecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { setAbierto(false); refBoton.current?.focus() }
      if (ev.key === 'Tab') setAbierto(false)
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        const lista = items()
        const i = lista.indexOf(document.activeElement as HTMLElement)
        lista[(i + (ev.key === 'ArrowDown' ? 1 : -1) + lista.length) % lista.length]?.focus()
        ev.preventDefault()
      }
    }
    document.addEventListener('mousedown', alClic)
    document.addEventListener('keydown', alTecla)
    return () => { document.removeEventListener('mousedown', alClic); document.removeEventListener('keydown', alTecla) }
  }, [abierto])

  return (
    <div ref={raiz} className="relative">
      <button ref={refBoton} type="button" aria-haspopup="menu" aria-expanded={abierto} aria-label={etiqueta} onClick={() => setAbierto(a => !a)} className={claseBoton}>
        {boton}
      </button>
      {abierto && <div role="menu" aria-label={etiqueta} className={`flotante menu-abrir absolute z-30 p-1.5 ${claseLista}`}>{children(() => setAbierto(false))}</div>}
    </div>
  )
}
