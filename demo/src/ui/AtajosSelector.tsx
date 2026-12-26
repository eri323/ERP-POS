'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { INFO_NEGOCIOS } from './negocios'

/** La tecla que guardó el script de app/layout.tsx si alguien la pulsó antes de que cargara la página. */
type VentanaConTecla = Window & { __teclaPortada?: string }

/** En la portada, las teclas 1 a 4 entran al negocio. */
export function AtajosSelector() {
  const router = useRouter()
  useEffect(() => {
    const ventana = window as VentanaConTecla
    const entrar = (tecla?: string) => {
      const n = INFO_NEGOCIOS.find(x => x.tecla === tecla)
      if (n) router.push(`/${n.id}/vender`)
    }
    entrar(ventana.__teclaPortada)
    ventana.__teclaPortada = undefined
    const alPresionar = (ev: KeyboardEvent) => {
      if (!ev.ctrlKey && !ev.metaKey && !ev.altKey) entrar(ev.key)
      ventana.__teclaPortada = undefined
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [router])
  return null
}
