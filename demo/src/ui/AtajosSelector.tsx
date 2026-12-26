'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { INFO_NEGOCIOS } from './negocios'

type VentanaConTecla = Window & { __teclaPortada?: string }

// Corre apenas llega el HTML: guarda la tecla de quien no espera a que la página termine de cargar.
const GUARDAR_TECLA = `addEventListener('keydown',function(e){if(!e.ctrlKey&&!e.metaKey&&!e.altKey)window.__teclaPortada=e.key})`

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
  return <script dangerouslySetInnerHTML={{ __html: GUARDAR_TECLA }} />
}
