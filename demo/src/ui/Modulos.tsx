'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { OPCIONALES } from '@/dominio/modulos'
import type { ModuloOpcional, Negocio } from '@/dominio/tipos'
import { Cargando } from './Cargando'
import { infoNegocio } from './negocios'
import { useAccion, useEstadoDemo } from './ProveedorEstado'

const OPCIONAL: Record<ModuloOpcional, { nombre: string; frase: string }> = {
  fiado: { nombre: 'Fiado', frase: 'Cuentas por cliente con cupo y abonos. Al prenderlo aparece en la barra y como forma de pago.' },
  retoma: { nombre: 'Retoma', frase: 'Recibe un equipo usado como parte de pago. Aparece al cobrar.' },
}

const SIGUIENTE: Record<Negocio, { nombre: string; frase: string }[]> = {
  celulares: [
    { nombre: 'Servicio técnico', frase: 'Cada reparación con su equipo, repuestos, costo y fecha de entrega.' },
    { nombre: 'Separados', frase: 'Apartar un equipo por IMEI y recibir abonos hasta completarlo.' },
    { nombre: 'Compras a proveedores', frase: 'Entrar mercancía con sus IMEI y saber cuánto costó cada uno.' },
  ],
  licoreria: [
    { nombre: 'Compras a proveedores', frase: 'Entrar cajas y que el inventario quede en botellas.' },
    { nombre: 'Domicilios', frase: 'Dirección, quién lo lleva y si ya pagaron.' },
    { nombre: 'Pedido sugerido', frase: 'Qué pedir antes del fin de semana, según lo vendido.' },
  ],
  minimercado: [
    { nombre: 'Balanza conectada', frase: 'Leer la etiqueta que imprime la balanza, con el peso adentro.' },
    { nombre: 'Vencimientos', frase: 'Avisar qué lácteos y panes vencen esta semana.' },
    { nombre: 'Compras a proveedores', frase: 'Entrar la factura del proveedor y actualizar costos.' },
  ],
  discoteca: [
    { nombre: 'Comandas a la barra', frase: 'Lo que pide la mesa le llega a quien prepara.' },
    { nombre: 'Recetas', frase: 'Vender un mojito y descontar el ron que lleva.' },
    { nombre: 'Dividir la cuenta', frase: 'Que cada uno en la mesa pague lo suyo.' },
  ],
}

const PARA_TODOS = [
  { nombre: 'Guardar los datos', frase: 'Hoy todo vive en la memoria: al apagar la demo se pierde.' },
  { nombre: 'Usuarios y permisos', frase: 'Que el vendedor cobre y solo el dueño vea o cambie lo demás.' },
]

export function Modulos() {
  const { estado, negocio, facturaSimulada } = useEstadoDemo()
  const { enviar, enviando, error } = useAccion('/api/modulos')
  if (!estado) return <Cargando />

  const nombre = infoNegocio(negocio).nombre.toLowerCase()
  const fijos = [
    negocio === 'discoteca'
      ? { ruta: 'vender', nombre: 'Mesas', frase: 'Cuentas abiertas por mesa que se cobran al final.' }
      : { ruta: 'vender', nombre: 'Vender', frase: 'Lector o teclado, pago dividido y vueltas.' },
    { ruta: 'caja', nombre: 'Caja', frase: 'Abrir con base, anotar gastos, contar y cerrar.' },
    { ruta: 'ventas', nombre: 'Ventas', frase: 'Ver la tirilla de cada venta y anular con motivo.' },
    { ruta: 'inventario', nombre: 'Inventario', frase: 'Lo que queda y lo que hay que reponer, también en el celular.' },
  ]

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 content-start gap-x-12 gap-y-10 p-4 sm:p-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:py-8">
      <h1 className="text-2xl font-semibold lg:col-span-2">Qué tiene la demo de {nombre} y qué le falta</h1>

      <div className="flex flex-col gap-10">
        <section aria-labelledby="funciona">
          <h2 id="funciona" className="text-lg font-semibold text-exito">Ya funciona</h2>
          <ul className="mt-3 divide-y divide-borde border-y border-borde">
            {fijos.map(m => (
              <li key={m.nombre}>
                <Link href={`/${negocio}/${m.ruta}`} className="group flex items-center gap-4 py-3 hover:text-acento">
                  <span className="flex-1"><span className="font-semibold">{m.nombre}</span><span className="block text-texto-2">{m.frase}</span></span>
                  <ArrowRight aria-hidden className="size-5 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="opcionales">
          <h2 id="opcionales" className="text-lg font-semibold">Se prende si el negocio lo usa</h2>
          <ul className="mt-3 divide-y divide-borde border-y border-borde">
            {OPCIONALES[negocio].puede.map(id => {
              const activo = estado.modulos.includes(id)
              return (
                <li key={id} className="flex items-center gap-4 py-3">
                  <span id={`mod-${id}`} className="flex-1"><span className="font-semibold">{OPCIONAL[id].nombre}</span><span className="block text-texto-2">{OPCIONAL[id].frase}</span></span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={activo}
                    aria-label={OPCIONAL[id].nombre}
                    aria-describedby={`mod-${id}`}
                    disabled={enviando}
                    onClick={() => enviar({ modulo: id, activo: !activo })}
                    className="flex h-11 shrink-0 items-center gap-2.5 rounded-control px-1 font-medium"
                  >
                    {activo ? 'Prendido' : 'Apagado'}
                    <span aria-hidden className={`flex h-7 w-12 items-center rounded-full border p-0.5 transition-colors duration-150 ${activo ? 'border-acento bg-acento' : 'border-borde-control bg-panel'}`}>
                      <span className={`size-5 rounded-full transition-transform duration-150 ease-out-quart ${activo ? 'translate-x-[1.25rem] bg-sobre-acento' : 'bg-borde-control'}`} />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {error && <p role="alert" className="mt-2 font-medium text-peligro">{error}</p>}
        </section>
      </div>

      <div className="flex flex-col gap-10">
        <section aria-labelledby="simulado">
          <h2 id="simulado" className="text-lg font-semibold text-aviso">{facturaSimulada ? 'Es simulado' : 'Está en pruebas'}</h2>
          <p className="mt-3 border-y border-borde py-3">
            <span className="font-semibold">Factura electrónica</span>
            <span className="block text-texto-2">
              {facturaSimulada
                ? 'Muestra cómo sería, pero no se conecta con Factus ni llega a la DIAN.'
                : 'Se envía al ambiente de Factus que esté configurado. Falta validarla para uso real.'}
            </span>
          </p>
        </section>

        <section aria-labelledby="falta">
          <h2 id="falta" className="text-lg font-semibold">Falta construirlo</h2>
          <ul className="mt-3 divide-y divide-borde border-y border-borde">
            {[...SIGUIENTE[negocio], ...PARA_TODOS].map(m => (
              <li key={m.nombre} className="py-3"><span className="font-semibold">{m.nombre}</span><span className="block text-texto-2">{m.frase}</span></li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
