'use client'

import { useEffect, useRef } from 'react'

interface Props {
  abierto: boolean
  titulo: string
  texto: string
  confirmar: string
  alConfirmar: () => void
  alCancelar: () => void
}

/** Confirmación de una acción que borra datos. Usa <dialog> nativo: atrapa el foco y cierra con Escape. */
export function Confirmar({ abierto, titulo, texto, confirmar, alConfirmar, alCancelar }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="confirmar-titulo"
      aria-describedby="confirmar-texto"
      onCancel={ev => { ev.preventDefault(); alCancelar() }}
      className="flotante m-auto w-[min(28rem,calc(100vw-2rem))] p-6 text-texto backdrop:bg-texto/40 backdrop:backdrop-blur-sm"
    >
      <h2 id="confirmar-titulo" className="text-lg font-semibold">{titulo}</h2>
      <p id="confirmar-texto" className="mt-2 text-texto-2">{texto}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={alCancelar} autoFocus className="boton-secundario h-10 rounded-control px-4 font-semibold">Cancelar</button>
        <button type="button" onClick={alConfirmar} className="h-10 rounded-control bg-peligro px-4 font-semibold text-sobre-acento shadow-[inset_0_1px_0_oklch(1_0_0/0.18),0_1px_2px_oklch(0.2_0.02_285/0.12)] transition-[filter,transform] hover:brightness-110 active:scale-[0.985]">{confirmar}</button>
      </div>
    </dialog>
  )
}
