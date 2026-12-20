import { crearEstadoInicial } from '@/dominio/semillas'
import type { EstadoDemo } from '@/dominio/tipos'

// Un solo proceso Node guarda el estado de la presentación en memoria.
// Se cuelga de globalThis para sobrevivir a la recarga en caliente de `next dev`.
const g = globalThis as unknown as { __estadoDemo?: EstadoDemo }

function estado(): EstadoDemo {
  g.__estadoDemo ??= crearEstadoInicial()
  return g.__estadoDemo
}

export function leerEstado(): EstadoDemo {
  return estado()
}

/** Todo o nada: aplica `fn` sobre un clon y solo si no lanza reemplaza el estado y sube la versión. */
export function mutar<T>(fn: (e: EstadoDemo) => T): T {
  const clon = structuredClone(estado())
  const resultado = fn(clon)
  clon.version += 1
  g.__estadoDemo = clon
  return resultado
}

/** Vuelve al estado sembrado. La versión sigue subiendo para que las pantallas abiertas se enteren. */
export function reiniciar(): void {
  const anterior = g.__estadoDemo?.version ?? 0
  const nuevo = crearEstadoInicial()
  nuevo.version = anterior + 1
  g.__estadoDemo = nuevo
}
