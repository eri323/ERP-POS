import type { FacturaEmitida, Venta } from '@/dominio/tipos'
import { construirPayload } from './payload'
import { ErrorFactura } from './errores'
import type { ProveedorFactura } from './proveedor'

export interface ConfigFactus {
  url: string
  clientId: string
  clientSecret: string
  usuario: string
  clave: string
  rangoId?: number
}

/** Lo que se lee de una respuesta de Factus. Todo es opcional: puede llegar vacía o con otra forma. */
interface RespuestaFactus {
  message?: unknown
  errors?: unknown
  data?: {
    number?: unknown
    cufe?: unknown
    links?: { qr?: unknown; public_url?: unknown }
    errors?: unknown
  }
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>

const ESPERA_MAX_MS = 15_000

export function crearProveedorReal(config: ConfigFactus, f: Fetch = fetch, reloj: () => number = Date.now): ProveedorFactura {
  let token: { valor: string; venceEn: number } | null = null

  async function llamar(url: string, init: RequestInit, signal: AbortSignal): Promise<Response> {
    try {
      return await f(url, { ...init, signal })
    } catch (err) {
      if (signal.aborted) throw new ErrorFactura('Factus no respondió a tiempo')
      throw err
    }
  }

  async function obtenerToken(signal: AbortSignal): Promise<string> {
    if (token && reloj() < token.venceEn) return token.valor
    const form = new FormData()
    form.set('grant_type', 'password')
    form.set('client_id', config.clientId)
    form.set('client_secret', config.clientSecret)
    form.set('username', config.usuario)
    form.set('password', config.clave)
    const r = await llamar(`${config.url}/oauth/token`, { method: 'POST', body: form, headers: { Accept: 'application/json' } }, signal)
    if (!r.ok) throw new ErrorFactura('Factus rechazó las credenciales')
    const b = await r.json() as { access_token: string; expires_in: number }
    // Se renueva un minuto antes de que venza.
    token = { valor: b.access_token, venceEn: reloj() + (b.expires_in - 60) * 1000 }
    return token.valor
  }

  async function emitirSinLimite(venta: Venta, signal: AbortSignal): Promise<FacturaEmitida> {
      const t = await obtenerToken(signal)
      const r = await llamar(`${config.url}/v2/bills/validate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(construirPayload(venta, config.rangoId)),
      }, signal)
      if (r.status === 401) token = null
      const b = await r.json().catch(() => null) as RespuestaFactus | null
      if (!r.ok) throw new ErrorFactura(mensajeDeError(b) ?? `Factus respondió ${r.status}`)
      const d = b?.data
      return {
        numero: String(d?.number ?? ''),
        cufe: String(d?.cufe ?? ''),
        qrUrl: String(d?.links?.qr ?? ''),
        urlPublica: String(d?.links?.public_url ?? ''),
        emitidaEn: new Date(reloj() || Date.now()).toISOString(),
        simulada: false,
      }
  }

  return {
    /** Un solo límite de 15 s para todo: token, envío y lectura de las respuestas. */
    async emitir(venta: Venta): Promise<FacturaEmitida> {
      const control = new AbortController()
      let temporizador: ReturnType<typeof setTimeout> | undefined
      const limite = new Promise<never>((_, rechazar) => {
        temporizador = setTimeout(() => { control.abort(); rechazar(new ErrorFactura('Factus no respondió a tiempo')) }, ESPERA_MAX_MS)
      })
      const trabajo = emitirSinLimite(venta, control.signal)
      trabajo.catch(() => {}) // si gana el límite, el rechazo tardío del trabajo no queda sin atender
      try {
        return await Promise.race([trabajo, limite])
      } finally {
        clearTimeout(temporizador)
      }
    },
  }
}

/** La forma del error no está documentada: se prueba message y luego data.errors. */
function mensajeDeError(b: RespuestaFactus | null): string | null {
  if (!b) return null
  if (typeof b.message === 'string' && b.message) return b.message
  const errores = b.data?.errors ?? b.errors
  if (errores && typeof errores === 'object') {
    const textos = Object.values(errores).flat().filter((x): x is string => typeof x === 'string')
    if (textos.length) return textos.join(' · ')
  }
  return null
}
