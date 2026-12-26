'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { CheckCircle2, ExternalLink, FileText, Loader2, RotateCw } from 'lucide-react'
import type { FacturaEmitida, Venta } from '@/dominio/tipos'
import { useEstadoDemo } from '../ProveedorEstado'

type Estado =
  | { paso: 'listo' }
  | { paso: 'enviando' }
  | { paso: 'aceptada'; factura: FacturaEmitida; ejemplo?: boolean }
  | { paso: 'error'; mensaje: string; ultima: FacturaEmitida | null }

export function PanelFactura({ venta }: { venta: Venta }) {
  const { negocio, facturaSimulada, recargar } = useEstadoDemo()
  const [estado, setEstado] = useState<Estado>(venta.factura ? { paso: 'aceptada', factura: venta.factura } : { paso: 'listo' })

  async function emitir() {
    setEstado({ paso: 'enviando' })
    try {
      const r = await fetch('/api/factura', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ negocio, ventaId: venta.id }) })
      const b = await r.json()
      if (!r.ok) return setEstado({ paso: 'error', mensaje: b.error ?? 'No se pudo emitir la factura', ultima: b.ultimaFactura ?? null })
      setEstado({ paso: 'aceptada', factura: b })
      recargar()
    } catch {
      setEstado({ paso: 'error', mensaje: 'Sin conexión con el servidor de la demo', ultima: null })
    }
  }

  if (estado.paso === 'listo') {
    return (
      <div>
        <button type="button" onClick={emitir} className="boton-secundario flex h-12 w-full items-center justify-center gap-2">
          <FileText aria-hidden className="size-5" /> Emitir factura electrónica
        </button>
        {facturaSimulada && <p className="mt-1.5 text-sm text-texto-2">En esta demo es simulada: no llega a la DIAN.</p>}
      </div>
    )
  }

  if (estado.paso === 'enviando') {
    return (
      <p role="status" className="flex h-12 items-center justify-center gap-2 font-medium">
        <Loader2 aria-hidden className="size-5 animate-spin text-acento" /> {facturaSimulada ? 'Simulando el envío a la DIAN…' : 'Enviando a la DIAN…'}
      </p>
    )
  }

  if (estado.paso === 'error') {
    return (
      <div className="flex flex-col gap-3 rounded-panel bg-peligro-suave p-4">
        <p role="alert" className="font-semibold text-peligro">No se pudo emitir: {estado.mensaje}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={emitir} className="boton-primario flex h-11 items-center gap-2 px-4"><RotateCw aria-hidden className="size-4" /> Reintentar</button>
          {estado.ultima && (
            <button type="button" onClick={() => setEstado({ paso: 'aceptada', factura: estado.ultima!, ejemplo: true })} className="boton-secundario h-11 px-4">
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
    <section aria-label="Factura electrónica" className="tarjeta p-4">
      {ejemplo && <p className="mb-3 font-medium text-aviso">Ejemplo de una factura emitida antes</p>}
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className={`flex items-center gap-1.5 font-semibold ${factura.simulada ? 'text-aviso' : 'text-exito'}`}>
            <CheckCircle2 aria-hidden className="size-5" />{factura.simulada ? 'Aceptada en la simulación' : 'Aceptada'}
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-texto-2">Número</dt><dd className="font-mono">{factura.numero}</dd>
            <dt className="text-texto-2">CUFE</dt><dd className="break-all font-mono text-xs leading-5">{factura.cufe}</dd>
          </dl>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- es un data: URL generado aquí */}
        {qr && <img src={qr} alt="Código QR de la factura en la DIAN" className="size-28 shrink-0 rounded-control" />}
      </div>
      {factura.simulada && <p className="mt-2 text-sm text-texto-2">Factura simulada: sin conexión con Factus</p>}
      {factura.urlPublica && (
        <a href={factura.urlPublica} target="_blank" rel="noopener noreferrer" className="boton-secundario mt-3 inline-flex h-11 items-center gap-2 px-3">
          Ver en Factus <ExternalLink aria-hidden className="size-4" />
        </a>
      )}
    </section>
  )
}
