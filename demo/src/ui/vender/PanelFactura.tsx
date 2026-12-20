'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { CheckCircle2, ExternalLink, FileText, Loader2, RotateCw } from 'lucide-react'
import type { FacturaEmitida, Negocio } from '@/dominio/tipos'

type Estado =
  | { paso: 'listo' }
  | { paso: 'enviando' }
  | { paso: 'aceptada'; factura: FacturaEmitida; ejemplo?: boolean }
  | { paso: 'error'; mensaje: string; ultima: FacturaEmitida | null }

interface Props {
  negocio: Negocio
  ventaId: string
  facturaInicial?: FacturaEmitida
  onFacturada: () => void
}

export function PanelFactura({ negocio, ventaId, facturaInicial, onFacturada }: Props) {
  const [estado, setEstado] = useState<Estado>(facturaInicial ? { paso: 'aceptada', factura: facturaInicial } : { paso: 'listo' })

  async function emitir() {
    setEstado({ paso: 'enviando' })
    try {
      const r = await fetch('/api/factura', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ negocio, ventaId }) })
      const b = await r.json()
      if (!r.ok) return setEstado({ paso: 'error', mensaje: b.error ?? 'No se pudo emitir la factura', ultima: b.ultimaFactura ?? null })
      setEstado({ paso: 'aceptada', factura: b })
      onFacturada()
    } catch {
      setEstado({ paso: 'error', mensaje: 'Sin conexión con el servidor de la demo', ultima: null })
    }
  }

  if (estado.paso === 'listo') {
    return (
      <button type="button" autoFocus onClick={emitir} className="flex h-14 w-full items-center justify-center gap-2 rounded-panel bg-acento text-lg font-semibold text-sobre-acento hover:brightness-110">
        <FileText aria-hidden className="size-5" /> Emitir factura electrónica
      </button>
    )
  }

  if (estado.paso === 'enviando') {
    return (
      <p role="status" className="flex h-14 items-center justify-center gap-2 rounded-panel border border-borde bg-superficie font-medium">
        <Loader2 aria-hidden className="size-5 animate-spin text-acento" /> Enviando a la DIAN…
      </p>
    )
  }

  if (estado.paso === 'error') {
    return (
      <div className="flex flex-col gap-3 rounded-panel border border-peligro/40 bg-peligro-suave p-4">
        <p role="alert" className="font-semibold text-peligro">No se pudo emitir: {estado.mensaje}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={emitir} className="flex h-10 items-center gap-2 rounded-control bg-acento px-4 font-semibold text-sobre-acento"><RotateCw aria-hidden className="size-4" /> Reintentar</button>
          {estado.ultima && (
            <button type="button" onClick={() => setEstado({ paso: 'aceptada', factura: estado.ultima!, ejemplo: true })} className="h-10 rounded-control border border-borde-control bg-superficie px-4 font-medium">
              Mostrar una factura emitida antes
            </button>
          )}
        </div>
      </div>
    )
  }

  return <FacturaAceptada factura={estado.factura} ejemplo={estado.ejemplo} />
}

function FacturaAceptada({ factura, ejemplo }: { factura: FacturaEmitida; ejemplo?: boolean }) {
  const [qr, setQr] = useState('')
  useEffect(() => {
    if (factura.qrUrl) QRCode.toDataURL(factura.qrUrl, { margin: 1, width: 240 }).then(setQr).catch(() => setQr(''))
  }, [factura.qrUrl])

  return (
    <section aria-label="Factura electrónica" className="rounded-panel border border-exito/40 bg-superficie p-4">
      {ejemplo && <p className="mb-3 rounded-control bg-aviso-suave px-3 py-1.5 text-sm font-medium text-aviso">Ejemplo de una factura emitida antes</p>}
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-lg font-semibold text-exito"><CheckCircle2 aria-hidden className="size-5" />Aceptada</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-texto-2">Número</dt><dd className="font-mono">{factura.numero}</dd>
            <dt className="text-texto-2">CUFE</dt><dd className="break-all font-mono text-xs leading-5">{factura.cufe}</dd>
          </dl>
        </div>
        {qr
          ? <img src={qr} alt="Código QR de la factura en la DIAN" className="size-28 shrink-0 rounded-control border border-borde" />
          : <span className="grid size-28 shrink-0 place-items-center rounded-control border border-dashed border-borde-control p-2 text-center text-xs text-texto-2">Sin QR en factura simulada</span>}
      </div>
      {factura.simulada && <p className="mt-3 text-sm font-medium text-aviso">Factura simulada: sin conexión con Factus</p>}
      {factura.urlPublica && (
        <a href={factura.urlPublica} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex h-10 items-center gap-2 rounded-control border border-borde-control px-3 font-medium hover:border-acento">
          Ver en Factus <ExternalLink aria-hidden className="size-4" />
        </a>
      )}
    </section>
  )
}
