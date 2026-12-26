'use client'

import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { QrCode, X } from 'lucide-react'

/** En escritorio: muestra un QR con la dirección de esta página para abrirla en el celular. */
export function QrCelular() {
  const [abierto, setAbierto] = useState<{ url: string; qr: string } | null>(null)
  const boton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const alTecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { setAbierto(null); boton.current?.focus() } }
    window.addEventListener('keydown', alTecla)
    return () => window.removeEventListener('keydown', alTecla)
  }, [abierto])

  async function alternar() {
    if (abierto) return setAbierto(null)
    const url = window.location.origin + window.location.pathname
    setAbierto({ url, qr: await QRCode.toDataURL(url, { margin: 1, width: 360 }) })
  }

  const esLocal = abierto !== null && /\/\/(localhost|127\.)/.test(abierto.url)

  return (
    <div className="relative hidden md:block">
      <button ref={boton} type="button" aria-expanded={abierto !== null} onClick={alternar} className="boton-secundario flex h-11 items-center gap-2 px-3">
        <QrCode aria-hidden className="size-4" /> Ver en el celular
      </button>
      {abierto && (
        <div className="flotante menu-abrir absolute right-0 top-[3.25rem] z-10 w-72 p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium">Escanéalo con la cámara del celular</p>
            <button type="button" aria-label="Cerrar" onClick={() => { setAbierto(null); boton.current?.focus() }} className="boton-quieto -m-2 grid size-11 shrink-0 place-items-center"><X aria-hidden className="size-4" /></button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- es un data: URL generado aquí */}
          <img src={abierto.qr} alt="QR para abrir el inventario en el celular" className="mt-3 aspect-square w-full rounded-control" />
          <p className="mt-2 break-all text-sm text-texto-2">{abierto.url}</p>
          {esLocal && <p className="mt-2 text-sm font-medium text-aviso">Con «localhost» el celular no llega. Abre la demo con la IP de este computador y vuelve a generar el QR.</p>}
        </div>
      )}
    </div>
  )
}
