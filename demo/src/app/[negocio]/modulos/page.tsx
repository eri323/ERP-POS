import { Bike, Globe, HandCoins, Lock, ScanText, Store, Users } from 'lucide-react'

const MODULOS = [
  { nombre: 'Fiado y cartera', icono: HandCoins, frase: 'Cuentas por cobrar por cliente, abonos y recordatorios por WhatsApp.' },
  { nombre: 'Domicilios', icono: Bike, frase: 'Pedidos para entregar, con dirección, domiciliario y estado del envío.' },
  { nombre: 'Varias sedes', icono: Store, frase: 'Inventario y ventas por tienda, y traslados de mercancía entre ellas.' },
  { nombre: 'Nómina electrónica', icono: Users, frase: 'La nómina de los empleados, transmitida a la DIAN cada mes.' },
  { nombre: 'Lectura de facturas de proveedor con IA', icono: ScanText, frase: 'Le tomas foto a la factura del proveedor y el inventario entra solo.' },
  { nombre: 'Tienda en línea', icono: Globe, frase: 'Un catálogo web que vende con el mismo inventario de la caja.' },
]

export default function Modulos() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-3xl font-semibold">Lo que se le puede agregar</h1>
      <p className="mt-2 max-w-[60ch] text-lg text-texto-2">
        La caja, el inventario y la factura electrónica ya están. Esto se suma cuando el negocio lo necesita.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {MODULOS.map(m => {
          const Icono = m.icono
          return (
            <li key={m.nombre} className="tarjeta entrar flex gap-4 p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-control bg-acento-suave text-acento ring-1 ring-acento/10"><Icono aria-hidden className="size-5" /></span>
              <div>
                <h2 className="font-semibold">{m.nombre}</h2>
                <p className="mt-1 text-texto-2">{m.frase}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-0.5 text-xs font-medium text-texto-2"><Lock aria-hidden className="size-3.5" />Disponible bajo pedido</p>
              </div>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
