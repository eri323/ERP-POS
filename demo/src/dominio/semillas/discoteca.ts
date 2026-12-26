import type { Mesa } from '../tipos'
import { sembrar, type SemillaNegocio } from './util'

export function sembrarDiscoteca(): SemillaNegocio {
  const { productos, stock } = sembrar('discoteca', [
    { id: 'dis-cover', nombre: 'Cover', categoria: 'Entrada', precio: 20000, codigo: 'COVER', control: 'sin_inventario' },
    { id: 'dis-aguardiente', nombre: 'Botella aguardiente 750 ml', categoria: 'Botellas', precio: 120000, codigo: 'B001', stock: 40, minimo: 10 },
    { id: 'dis-ron', nombre: 'Botella ron 8 años 750 ml', categoria: 'Botellas', precio: 180000, codigo: 'B002', stock: 24, minimo: 6 },
    { id: 'dis-whisky', nombre: 'Botella whisky 12 años 750 ml', categoria: 'Botellas', precio: 380000, codigo: 'B003', stock: 10, minimo: 4 },
    { id: 'dis-tequila', nombre: 'Botella tequila reposado', categoria: 'Botellas', precio: 320000, codigo: 'B004', stock: 3, minimo: 4 },
    { id: 'dis-cerveza', nombre: 'Cerveza', categoria: 'Cerveza', precio: 9000, codigo: 'C001', stock: 300, minimo: 72, extras: [{ nombre: 'Balde x6', factor: 6, precio: 48000 }] },
    { id: 'dis-mojito', nombre: 'Mojito', categoria: 'Cocteles', precio: 28000, codigo: 'K001', control: 'sin_inventario' },
    { id: 'dis-margarita', nombre: 'Margarita', categoria: 'Cocteles', precio: 30000, codigo: 'K002', control: 'sin_inventario' },
    { id: 'dis-gintonic', nombre: 'Gin tonic', categoria: 'Cocteles', precio: 32000, codigo: 'K003', control: 'sin_inventario' },
    { id: 'dis-shot', nombre: 'Shot de tequila', categoria: 'Shots', precio: 15000, codigo: 'S001', control: 'sin_inventario' },
    { id: 'dis-agua', nombre: 'Agua 600 ml', categoria: 'Sin alcohol', precio: 6000, codigo: 'A001', stock: 80, minimo: 24 },
    { id: 'dis-energizante', nombre: 'Bebida energizante', categoria: 'Sin alcohol', precio: 12000, codigo: 'A002', stock: 30, minimo: 12 },
    { id: 'dis-gaseosa', nombre: 'Gaseosa para mezclar 1,5 L', categoria: 'Sin alcohol', precio: 14000, codigo: 'A003', stock: 25, minimo: 10 },
  ])
  const mesas: Mesa[] = Array.from({ length: 8 }, (_, i) => ({ id: `mesa-${i + 1}`, nombre: `Mesa ${i + 1}`, cuenta: [] }))
  return { productos, stock, seriales: [], ventas: [], mesas }
}
