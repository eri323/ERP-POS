import type { EstadoNegocio } from '../tipos'
import { sembrar } from './util'

export function sembrarLicoreria(): EstadoNegocio {
  const { productos, stock } = sembrar('licoreria', [
    { id: 'lic-aguardiente', nombre: 'Aguardiente tradicional 750 ml', categoria: 'Aguardiente', precio: 52000, codigo: '7702049000011', stock: 48, minimo: 12, impConsumo: 9800, extras: [{ nombre: 'Caja x12', factor: 12, precio: 594000 }] },
    { id: 'lic-aguardiente-ss', nombre: 'Aguardiente sin azúcar 375 ml', categoria: 'Aguardiente', precio: 29000, codigo: '7702049000028', stock: 30, minimo: 12, impConsumo: 4900 },
    { id: 'lic-ron', nombre: 'Ron añejo 8 años 750 ml', categoria: 'Ron', precio: 78000, codigo: '7702049000035', stock: 20, minimo: 6, impConsumo: 11200, extras: [{ nombre: 'Caja x12', factor: 12, precio: 888000 }] },
    { id: 'lic-whisky', nombre: 'Whisky escocés 12 años 750 ml', categoria: 'Whisky', precio: 165000, codigo: '7702049000042', stock: 4, minimo: 6, impConsumo: 12600 },
    { id: 'lic-tequila', nombre: 'Tequila reposado 750 ml', categoria: 'Tequila', precio: 139000, codigo: '7702049000059', stock: 9, minimo: 4, impConsumo: 12900 },
    { id: 'lic-vodka', nombre: 'Vodka 750 ml', categoria: 'Vodka', precio: 69000, codigo: '7702049000066', stock: 2, minimo: 5, impConsumo: 11800 },
    { id: 'lic-vino-tinto', nombre: 'Vino tinto Cabernet 750 ml', categoria: 'Vino', precio: 48000, codigo: '7702049000073', stock: 26, minimo: 8, impConsumo: 2400, extras: [{ nombre: 'Caja x12', factor: 12, precio: 540000 }] },
    { id: 'lic-cerveza', nombre: 'Cerveza lager lata 330 ml', categoria: 'Cerveza', precio: 3900, codigo: '7702049000080', stock: 240, minimo: 48, extras: [{ nombre: 'Six-pack', factor: 6, precio: 21500 }, { nombre: 'Caja x24', factor: 24, precio: 82000 }] },
    { id: 'lic-cerveza-neg', nombre: 'Cerveza negra botella 330 ml', categoria: 'Cerveza', precio: 4500, codigo: '7702049000097', stock: 96, minimo: 24, extras: [{ nombre: 'Six-pack', factor: 6, precio: 25000 }] },
    { id: 'lic-hielo', nombre: 'Bolsa de hielo 2 kg', categoria: 'Complementos', precio: 6000, codigo: '7702049000103', stock: 35, minimo: 10, iva: 19 },
    { id: 'lic-soda', nombre: 'Soda 1,5 L', categoria: 'Complementos', precio: 5500, codigo: '7702049000110', stock: 28, minimo: 8 },
    { id: 'lic-limon', nombre: 'Limón tahití (malla)', categoria: 'Complementos', precio: 4500, codigo: '7702049000127', stock: 15, minimo: 5, iva: 0 },
  ])
  return { productos, stock, seriales: [], ventas: [], mesas: [] }
}
