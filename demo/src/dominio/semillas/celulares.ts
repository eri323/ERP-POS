import type { UnidadSerial, Venta } from '../tipos'
import { desglosarIva } from '../plata'
import { conLuhn, sembrar, type SemillaNegocio } from './util'

const equipos = [
  { id: 'cel-ip15', nombre: 'iPhone 15 128 GB', precio: 3899000, tac: '35390211' },
  { id: 'cel-ip14', nombre: 'iPhone 14 128 GB', precio: 3199000, tac: '35325311' },
  { id: 'cel-s24', nombre: 'Samsung Galaxy S24 256 GB', precio: 3499000, tac: '35209900' },
  { id: 'cel-a55', nombre: 'Samsung Galaxy A55 128 GB', precio: 1599000, tac: '35828172' },
  { id: 'cel-rn13', nombre: 'Xiaomi Redmi Note 13 256 GB', precio: 989000, tac: '86754307' },
]

export function sembrarCelulares(ahora: Date): SemillaNegocio {
  const { productos, stock } = sembrar('celulares', [
    ...equipos.map(e => ({ id: e.id, nombre: e.nombre, categoria: 'Equipos', precio: e.precio, control: 'serial' as const, garantiaMeses: 12, minimo: 2 })),
    { id: 'acc-cargador20', nombre: 'Cargador USB-C 20 W', categoria: 'Accesorios', precio: 69000, codigo: '7701234500017', stock: 24, minimo: 6 },
    { id: 'acc-cable1m', nombre: 'Cable USB-C a Lightning 1 m', categoria: 'Accesorios', precio: 39000, codigo: '7701234500024', stock: 40, minimo: 10 },
    { id: 'acc-vidrio', nombre: 'Vidrio templado 9H', categoria: 'Accesorios', precio: 25000, codigo: '7701234500031', stock: 60, minimo: 15 },
    { id: 'acc-forro', nombre: 'Forro silicona MagSafe', categoria: 'Accesorios', precio: 49000, codigo: '7701234500048', stock: 18, minimo: 6 },
    { id: 'acc-audif', nombre: 'Audífonos inalámbricos TWS', categoria: 'Accesorios', precio: 129000, codigo: '7701234500055', stock: 9, minimo: 4 },
    { id: 'acc-power', nombre: 'Power bank 10.000 mAh', categoria: 'Accesorios', precio: 89000, codigo: '7701234500062', stock: 3, minimo: 5 },
    { id: 'acc-soporte', nombre: 'Soporte de carro magnético', categoria: 'Accesorios', precio: 35000, codigo: '7701234500079', stock: 14, minimo: 4 },
    { id: 'acc-memoria', nombre: 'Memoria microSD 128 GB', categoria: 'Accesorios', precio: 59000, codigo: '7701234500086', stock: 11, minimo: 4 },
  ])

  const seriales: UnidadSerial[] = []
  equipos.forEach((e, i) => {
    for (let k = 0; k < 4; k++) {
      seriales.push({ imei: conLuhn(`${e.tac}${String(100 + i * 37 + k * 211).padStart(6, '0')}`), productoId: e.id, estado: 'en_stock' })
    }
  })

  // El momento estrella: un iPhone 14 vendido hace dos días.
  const hace2 = new Date(ahora.getTime() - 2 * 86400000)
  const vendido: UnidadSerial = { imei: conLuhn('35325311998877'), productoId: 'cel-ip14', estado: 'vendido', vendidaEn: hace2.toISOString() }
  seriales.push(vendido)
  const precio = 3199000
  const garantia = new Date(hace2); garantia.setMonth(garantia.getMonth() + 12)
  const venta: Venta = {
    id: '00000000-0000-4000-8000-000000000001',
    negocio: 'celulares',
    numero: 1,
    fecha: hace2.toISOString(),
    lineas: [{ productoId: 'cel-ip14', presentacionId: 'cel-ip14-u', cantidad: 1, imei: vendido.imei, nombre: 'iPhone 14 128 GB', precioUnitario: precio, total: precio, ...desglosarIva(precio, 19), tarifaIva: 19, garantiaHasta: garantia.toISOString() }],
    pagos: [{ medio: 'tarjeta', monto: precio }],
    total: precio,
    vueltas: 0,
  }

  return { productos, stock, seriales, ventas: [venta], mesas: [] }
}
