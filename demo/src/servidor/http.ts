import { ErrorDemo, NEGOCIOS, type Negocio } from '@/dominio/tipos'

export function esNegocio(x: unknown): x is Negocio {
  return typeof x === 'string' && (NEGOCIOS as string[]).includes(x)
}

export function json(cuerpo: unknown, status = 200): Response {
  return Response.json(cuerpo, { status })
}

export const negocioInvalido = () => json({ error: 'Negocio no existe' }, 400)
export const cuerpoInvalido = () => json({ error: 'Petición inválida' }, 400)

export async function leerJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json()
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** ErrorDemo → 422 con su mensaje. Cualquier otro error se relanza. */
export function errorDeNegocio(err: unknown): Response {
  if (err instanceof ErrorDemo) return json({ error: err.message }, 422)
  throw err
}
