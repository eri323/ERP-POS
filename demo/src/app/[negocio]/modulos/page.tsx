import {
  BadgePercent, Bike, CalendarClock, ChefHat, FileText, Gift, Globe, HandCoins, Lock, MessageCircle, PackagePlus,
  PackageCheck, ReceiptText, ScanText, Shirt, Store, Tag, Truck, Users, Wine, Wrench, Calculator,
} from 'lucide-react'

const DESTACADOS = [
  { nombre: 'Resumen por WhatsApp', icono: MessageCircle, frase: 'Cada noche te llega cuánto se vendió, cómo cerró la caja y qué se está acabando.' },
  { nombre: 'Cuentas por pagar', icono: ReceiptText, frase: 'Mira desde el celular a qué proveedor le debes, cuánto y qué día vence.' },
  { nombre: 'Fiado y cartera', icono: HandCoins, frase: 'Quién te debe, cuánto ha abonado y a quién toca recordarle por WhatsApp.' },
  { nombre: 'Conexión con tu contador', icono: Calculator, frase: 'Ventas, compras y gastos pasan al programa contable, como Siigo o Alegra, sin digitarlos otra vez.' },
  { nombre: 'Varias sedes', icono: Store, frase: 'Inventario y ventas por tienda, y traslados de mercancía entre ellas.' },
  { nombre: 'Distribución al por mayor', icono: Truck, frase: 'Si surtes a otros negocios: pedidos, rutas, despachos y precios por cliente.' },
]

const OTROS = [
  { nombre: 'Lectura de facturas con IA', icono: ScanText, frase: 'Le tomas foto a la factura del proveedor, revisas y el inventario entra.' },
  { nombre: 'Pedido sugerido', icono: PackagePlus, frase: 'Qué comprar y cuánto, según lo que has vendido.' },
  { nombre: 'Vencimientos y lotes', icono: CalendarClock, frase: 'Avisa qué está por vencerse antes de perderlo.' },
  { nombre: 'Domicilios', icono: Bike, frase: 'Dirección, domiciliario y estado de cada entrega.' },
  { nombre: 'Tienda en línea', icono: Globe, frase: 'Un catálogo web con el mismo inventario de la caja.' },
  { nombre: 'Servicio técnico', icono: Wrench, frase: 'Cada reparación con sus repuestos, su costo y su entrega.' },
  { nombre: 'Separados', icono: PackageCheck, frase: 'Aparta un producto y registra los abonos.' },
  { nombre: 'Comisiones', icono: BadgePercent, frase: 'Cuánto le corresponde a cada vendedor.' },
  { nombre: 'Clientes frecuentes', icono: Gift, frase: 'Puntos y promociones para que vuelvan.' },
  { nombre: 'Cotizaciones', icono: FileText, frase: 'Envías la cotización y la conviertes en venta.' },
  { nombre: 'Etiquetas', icono: Tag, frase: 'Imprime códigos de barras y precios.' },
  { nombre: 'Tallas y colores', icono: Shirt, frase: 'Inventario de ropa y calzado por talla y color.' },
  { nombre: 'Recetas e insumos', icono: Wine, frase: 'Vendes un coctel y se descuenta el licor que usaste.' },
  { nombre: 'Comandas', icono: ChefHat, frase: 'El pedido de la mesa llega directo a la cocina o a la barra.' },
  { nombre: 'Nómina electrónica', icono: Users, frase: 'La nómina de los empleados, transmitida a la DIAN.' },
]

export default function Modulos() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-3xl font-semibold">Lo que se le puede agregar</h1>
      <p className="mt-2 max-w-[60ch] text-lg text-texto-2">
        La caja, el inventario y la factura electrónica ya están. Esto se suma cuando el negocio lo necesita.
      </p>
      <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-panel px-3 py-1 text-sm font-medium text-texto-2">
        <Lock aria-hidden className="size-3.5" />Se desarrollan bajo pedido
      </p>

      <section aria-labelledby="destacados" className="mt-10">
        <h2 id="destacados" className="text-xl font-semibold">Para tener el negocio en la mano</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {DESTACADOS.map(({ nombre, icono: Icono, frase }) => (
            <li key={nombre} className="tarjeta entrar flex gap-4 p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-control bg-acento-suave text-acento ring-1 ring-acento/10"><Icono aria-hidden className="size-5" /></span>
              <div>
                <h3 className="text-lg font-semibold">{nombre}</h3>
                <p className="mt-1 text-texto-2">{frase}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="otros" className="mt-12">
        <h2 id="otros" className="text-xl font-semibold">Según tu tipo de negocio</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {OTROS.map(({ nombre, icono: Icono, frase }) => (
            <li key={nombre} className="flex gap-3">
              <Icono aria-hidden className="mt-0.5 size-5 shrink-0 text-acento" />
              <div>
                <h3 className="font-semibold">{nombre}</h3>
                <p className="mt-0.5 text-sm text-texto-2">{frase}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
