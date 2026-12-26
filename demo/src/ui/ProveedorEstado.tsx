'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { Resumen } from '@/dominio/tablero'
import type { EstadoNegocio, Negocio } from '@/dominio/tipos'
import type { LineaUI } from './vender/lineas'

const CADA_MS = 2000

interface Respuesta {
  version: number
  negocio: EstadoNegocio
  resumen: Resumen
  facturaSimulada: boolean
}

interface Contexto {
  negocio: Negocio
  estado: EstadoNegocio | null
  resumen: Resumen | null
  facturaSimulada: boolean
  sinConexion: boolean
  recargar: () => Promise<void>
  /** El carrito vive aquí para que no se pierda al pasar por Caja o Inventario a mitad de una venta. */
  carrito: LineaUI[]
  setCarrito: React.Dispatch<React.SetStateAction<LineaUI[]>>
}

const ContextoEstado = createContext<Contexto | null>(null)

/**
 * Lee el estado de la demo una sola vez para todas las pantallas y lo vuelve a pedir cada 2 s.
 * Se reemplaza cuando la versión CAMBIA (no solo cuando sube): reiniciar el servidor la baja.
 */
export function ProveedorEstado({ negocio, children }: { negocio: Negocio; children: React.ReactNode }) {
  const [datos, setDatos] = useState<Respuesta | null>(null)
  const [sinConexion, setSinConexion] = useState(false)
  const [carrito, setCarrito] = useState<LineaUI[]>([])
  const version = useRef<number | null>(null)
  const pedido = useRef(0)
  const recibido = useRef(0)

  const recargar = useCallback(async () => {
    const mio = ++pedido.current
    try {
      const r = await fetch(`/api/estado?negocio=${negocio}`, { cache: 'no-store' })
      if (!r.ok) throw new Error(String(r.status))
      const b = (await r.json()) as Respuesta
      if (mio < recibido.current) return // llegó tarde: ya hay una respuesta más nueva
      recibido.current = mio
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
    const primero = setTimeout(recargar, 0)
    const id = setInterval(recargar, CADA_MS)
    const alReiniciar = () => { setCarrito([]); recargar() }
    window.addEventListener('demo:reiniciada', alReiniciar)
    return () => { clearTimeout(primero); clearInterval(id); window.removeEventListener('demo:reiniciada', alReiniciar) }
  }, [recargar])

  const valor = useMemo<Contexto>(() => ({
    negocio,
    estado: datos?.negocio ?? null,
    resumen: datos?.resumen ?? null,
    facturaSimulada: datos?.facturaSimulada ?? true,
    sinConexion,
    recargar,
    carrito,
    setCarrito,
  }), [negocio, datos, sinConexion, recargar, carrito])

  return <ContextoEstado value={valor}>{children}</ContextoEstado>
}

export function useEstadoDemo(): Contexto {
  const c = useContext(ContextoEstado)
  if (!c) throw new Error('useEstadoDemo se usa dentro de ProveedorEstado')
  return c
}

/** Llama una acción del servidor, refresca el estado y devuelve el error listo para mostrar (o null). */
export function useAccion(ruta: string) {
  const { negocio, recargar } = useEstadoDemo()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const enviar = useCallback(async (cuerpo: object): Promise<boolean> => {
    setEnviando(true)
    setError('')
    try {
      const r = await fetch(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ negocio, ...cuerpo }) })
      if (!r.ok) {
        setError((await r.json().catch(() => null))?.error ?? 'No se pudo guardar. Intenta de nuevo.')
        return false
      }
      await recargar()
      return true
    } catch {
      setError('Sin conexión con el servidor de la demo. Intenta de nuevo.')
      return false
    } finally {
      setEnviando(false)
    }
  }, [ruta, negocio, recargar])
  return { enviar, enviando, error, setError }
}
