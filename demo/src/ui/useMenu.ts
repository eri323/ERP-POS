'use client'

import { useEffect, useRef, useState } from 'react'

/** Menú desplegable simple: se cierra con Escape o al hacer clic afuera, y devuelve el foco al botón. */
export function useMenu() {
  const [abierto, setAbierto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const primero = raiz.current?.querySelector<HTMLElement>('[role="menuitem"]')
    primero?.focus()
    const alClic = (ev: MouseEvent) => { if (!raiz.current?.contains(ev.target as Node)) setAbierto(false) }
    const alTecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { setAbierto(false); boton.current?.focus() }
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        const items = [...(raiz.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
        const i = items.indexOf(document.activeElement as HTMLElement)
        const siguiente = items[(i + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]
        siguiente?.focus()
        ev.preventDefault()
      }
    }
    document.addEventListener('mousedown', alClic)
    document.addEventListener('keydown', alTecla)
    return () => { document.removeEventListener('mousedown', alClic); document.removeEventListener('keydown', alTecla) }
  }, [abierto])

  return { abierto, setAbierto, raiz, boton }
}
