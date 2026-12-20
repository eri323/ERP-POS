'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Resumen } from '@/dominio/tablero'
import type { EstadoNegocio, FacturaEmitida, Negocio } from '@/dominio/tipos'

const CADA_MS = 2000

interface Respuesta {
  version: number
  negocio: EstadoNegocio
  resumen: Resumen
  ultimaFactura: FacturaEmitida | null
}

/**
 * Lee el estado de la demo del servidor y lo vuelve a pedir cada 2 s.
 * Se reemplaza cuando la versión CAMBIA (no solo cuando sube): reiniciar también la cambia.
 */
export function useEstadoDemo(negocio: Negocio) {
  const [datos, setDatos] = useState<Respuesta | null>(null)
  const [sinConexion, setSinConexion] = useState(false)
  const version = useRef<number | null>(null)

  const recargar = useCallback(async () => {
    try {
      const r = await fetch(`/api/estado?negocio=${negocio}`, { cache: 'no-store' })
      if (!r.ok) throw new Error(String(r.status))
      const b = (await r.json()) as Respuesta
      setSinConexion(false)
      if (b.version !== version.current) {
        version.current = b.version
        setDatos(b)
      }
    } catch {
      setSinConexion(true)
    }
  }, [negocio])

  useEffect(() => {
    version.current = null
    recargar()
    const id = setInterval(recargar, CADA_MS)
    const alReiniciar = () => recargar()
    window.addEventListener('demo:reiniciada', alReiniciar)
    return () => { clearInterval(id); window.removeEventListener('demo:reiniciada', alReiniciar) }
  }, [recargar])

  return {
    estado: datos?.negocio ?? null,
    resumen: datos?.resumen ?? null,
    ultimaFactura: datos?.ultimaFactura ?? undefined,
    version: datos?.version ?? 0,
    sinConexion,
    recargar,
  }
}
