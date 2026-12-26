'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { debeDesde, saldoDe } from '@/dominio/fiado'
import { formatearPesos } from '@/dominio/plata'
import type { Cliente, MovimientoFiado } from '@/dominio/tipos'
import { formatearFecha } from '@/dominio/vender'
import { CampoPesos } from './CampoPesos'
import { Cargando } from './Cargando'
import { haceCuanto } from './fechas'
import { useAccion, useEstadoDemo } from './ProveedorEstado'
import { parsearPesos } from './vender/lineas'
import { Visor } from './Visor'

const DIAS_VIEJA = 30

export function Fiado() {
  const { estado, negocio } = useEstadoDemo()
  const [elegido, setElegido] = useState<string | null>(null)
  const [ahora] = useState(() => Date.now())
  if (!estado) return <Cargando />
  if (!estado.modulos.includes('fiado')) {
    return (
      <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
        <h1 className="text-2xl font-semibold">El fiado está apagado</h1>
        <p className="mt-2 text-texto-2">Las cuentas que ya existían se conservan. <Link href={`/${negocio}/modulos`} className="font-semibold text-acento underline underline-offset-4">Prenderlo en Módulos</Link></p>
      </main>
    )
  }

  const clientes = estado.clientes.toSorted((a, b) => saldoDe(b) - saldoDe(a))
  const cliente = clientes.find(c => c.id === elegido) ?? clientes[0]
  const total = clientes.reduce((s, c) => s + Math.max(0, saldoDe(c)), 0)

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 content-start items-start gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
      <section aria-labelledby="titulo-fiado" className={elegido ? 'hidden lg:block' : ''}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h1 id="titulo-fiado" className="text-2xl font-semibold">Fiado</h1>
          <p className="text-texto-2">Te deben <span data-testid="te-deben" className="cifra font-semibold text-texto">{formatearPesos(total)}</span></p>
        </div>
        <ul aria-label="Clientes" className="tarjeta mt-4 divide-y divide-borde overflow-hidden">
          {clientes.map(c => {
            const saldo = saldoDe(c)
            const desde = debeDesde(c)
            const vieja = desde !== null && ahora - new Date(desde).getTime() > DIAS_VIEJA * 86_400_000
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setElegido(c.id)}
                  aria-current={c.id === cliente.id ? 'true' : undefined}
                  className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3 text-left -outline-offset-2 hover:bg-acento-suave ${c.id === cliente.id ? 'lg:bg-acento-suave' : ''}`}
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{c.nombre}</span>
                    <span className={`block text-sm ${vieja ? 'font-semibold text-peligro' : 'text-texto-2'}`}>{desde ? `Lo más viejo es de ${haceCuanto(desde, ahora)}` : 'Al día'}</span>
                  </span>
                  <span className="text-right">
                    <span className={`letra-visor block text-xl ${saldo > 0 ? '' : 'text-texto-2'}`}>{formatearPesos(Math.max(0, saldo))}</span>
                    <span className="cifra text-sm text-texto-2">cupo {formatearPesos(c.cupo)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-sm text-texto-2">Para fiar, elige «Fiado» al cobrar una venta.</p>
      </section>
      <CuentaCliente key={cliente.id} cliente={cliente} oculto={!elegido} onVolver={() => setElegido(null)} />
    </main>
  )
}

const NOMBRE_MOVIMIENTO: Record<MovimientoFiado['tipo'], string> = { compra: 'Fiado', abono: 'Abono', anulacion: 'Venta anulada' }

function CuentaCliente({ cliente, oculto, onVolver }: { cliente: Cliente; oculto: boolean; onVolver: () => void }) {
  const saldo = Math.max(0, saldoDe(cliente))
  const [monto, setMonto] = useState('')
  const [medio, setMedio] = useState<'efectivo' | 'transferencia'>('efectivo')
  const { enviar, enviando, error } = useAccion('/api/fiado')

  return (
    <section aria-label={`Cuenta de ${cliente.nombre}`} className={`flex flex-col gap-4 ${oculto ? 'hidden lg:flex' : ''}`}>
      <button type="button" onClick={onVolver} className="boton-quieto flex h-11 items-center gap-2 self-start px-2 lg:hidden"><ArrowLeft aria-hidden className="size-4" /> Volver a los clientes</button>
      <Visor etiqueta={`${cliente.nombre} debe`} valor={saldo} testId="saldo" />
      {saldo > 0 && (
        <form onSubmit={async ev => { ev.preventDefault(); if (await enviar({ clienteId: cliente.id, monto: parsearPesos(monto), medio })) setMonto('') }} className="tarjeta flex flex-col gap-3 p-4">
          <h2 className="font-semibold">Recibir un abono</h2>
          <div role="radiogroup" aria-label="Medio del abono" className="grid grid-cols-2 gap-1.5">
            {([['efectivo', 'Efectivo'], ['transferencia', 'Transferencia']] as const).map(([id, nombre]) => (
              <button key={id} type="button" role="radio" aria-checked={medio === id} onClick={() => setMedio(id)} className={`h-11 ${medio === id ? 'boton-primario' : 'boton-secundario'}`}>{nombre}</button>
            ))}
          </div>
          <CampoPesos etiqueta="¿Cuánto abona?" valor={monto} onCambio={setMonto} />
          {error && <p role="alert" className="font-medium text-peligro">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setMonto(new Intl.NumberFormat('es-CO').format(saldo))} className="boton-secundario h-11">Paga todo</button>
            <button type="submit" disabled={enviando || monto === ''} className="boton-primario h-11">Guardar abono</button>
          </div>
          {medio === 'efectivo' && <p className="text-sm text-texto-2">El efectivo entra a la caja del turno.</p>}
        </form>
      )}
      <ul aria-label="Movimientos de la cuenta" className="divide-y divide-borde border-y border-borde">
        {cliente.movimientos.toReversed().map((m, i) => (
          <li key={i} className="flex justify-between gap-4 py-2">
            <span>{NOMBRE_MOVIMIENTO[m.tipo]}{m.ventaNumero && `, venta ${m.ventaNumero}`} <span className="text-sm text-texto-2">{formatearFecha(m.en)}</span></span>
            <span className={`cifra font-medium ${m.tipo === 'compra' ? '' : 'text-exito'}`}>{m.tipo === 'compra' ? '+ ' : '− '}{formatearPesos(m.monto)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
