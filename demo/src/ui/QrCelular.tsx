'use client'

import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { QrCode, X } from 'lucide-react'

/** En escritorio: muestra un QR con la URL de esta página para abrirla en el celular. */
export function QrCelular() {
  const [abierto, setAbierto] = useState(false)
  const [qr, setQr] = useState('')
  const [url, setUrl] = useState('')
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const u = window.location.origin + window.location.pathname
    setUrl(u)
    QRCode.toDataURL(u, { margin: 1, width: 360 }).then(setQr).catch(() => setQr(''))
    const alTecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { setAbierto(false); boton.current?.focus() } }
    window.addEventListener('keydown', alTecla)
    return () => window.removeEventListener('keydown', alTecla)
  }, [abierto])

  return (
    <div className="relative hidden md:block">
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto(a => !a)}
        className="flex h-10 items-center gap-2 rounded-control border border-borde-control bg-superficie px-3 text-sm font-medium hover:border-acento"
      >
        <QrCode aria-hidden className="size-4" /> Ver en el celular
      </button>
      {abierto && (
        <div className="absolute right-0 top-12 z-10 w-72 rounded-panel border border-borde bg-superficie p-4 shadow-lg">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium">Escanéalo con la cámara del celular</p>
            <button type="button" aria-label="Cerrar" onClick={() => setAbierto(false)} className="-m-1 grid size-8 place-items-center rounded-control text-texto-2 hover:bg-panel"><X aria-hidden className="size-4" /></button>
          </div>
          {qr
            ? <img src={qr} alt="QR para abrir el inventario en el celular" className="mt-3 aspect-square w-full rounded-control" />
            : <div className="mt-3 aspect-square w-full animate-pulse rounded-control bg-panel" />}
          <p className="mt-2 break-all text-xs text-texto-2">{url}</p>
        </div>
      )}
    </div>
  )
}
