import type { EstadoNegocio } from '../tipos'
import { sembrar } from './util'

export function sembrarMinimercado(): EstadoNegocio {
  const { productos, stock } = sembrar('minimercado', [
    { id: 'min-arroz', nombre: 'Arroz blanco 1 kg', categoria: 'Granos', precio: 4900, codigo: '7707000000011', stock: 80, minimo: 20, iva: 0 },
    { id: 'min-frijol', nombre: 'Fríjol rojo 500 g', categoria: 'Granos', precio: 6200, codigo: '7707000000028', stock: 40, minimo: 10, iva: 0 },
    { id: 'min-aceite', nombre: 'Aceite vegetal 1 L', categoria: 'Despensa', precio: 11900, codigo: '7707000000035', stock: 36, minimo: 10 },
    { id: 'min-azucar', nombre: 'Azúcar 1 kg', categoria: 'Despensa', precio: 4600, codigo: '7707000000042', stock: 50, minimo: 15, iva: 5 },
    { id: 'min-cafe', nombre: 'Café molido 250 g', categoria: 'Despensa', precio: 13500, codigo: '7707000000059', stock: 22, minimo: 8, iva: 5 },
    { id: 'min-panela', nombre: 'Panela 500 g', categoria: 'Despensa', precio: 3200, codigo: '7707000000066', stock: 30, minimo: 10, iva: 0 },
    { id: 'min-leche', nombre: 'Leche entera 1,1 L', categoria: 'Lácteos', precio: 4800, codigo: '7707000000073', stock: 45, minimo: 20, iva: 0 },
    { id: 'min-huevos', nombre: 'Huevos AA x30', categoria: 'Lácteos', precio: 17900, codigo: '7707000000080', stock: 12, minimo: 6, iva: 0 },
    { id: 'min-queso', nombre: 'Queso campesino 500 g', categoria: 'Lácteos', precio: 12500, codigo: '7707000000097', stock: 4, minimo: 6, iva: 0 },
    { id: 'min-pan', nombre: 'Pan tajado 600 g', categoria: 'Panadería', precio: 7200, codigo: '7707000000103', stock: 18, minimo: 6, iva: 0 },
    { id: 'min-gaseosa', nombre: 'Gaseosa cola 1,5 L', categoria: 'Bebidas', precio: 6500, codigo: '7707000000110', stock: 48, minimo: 12 },
    { id: 'min-agua', nombre: 'Agua sin gas 600 ml', categoria: 'Bebidas', precio: 2200, codigo: '7707000000127', stock: 60, minimo: 24 },
    { id: 'min-jabon', nombre: 'Jabón de loza 500 g', categoria: 'Aseo', precio: 5900, codigo: '7707000000134', stock: 25, minimo: 8 },
    { id: 'min-papel', nombre: 'Papel higiénico x4', categoria: 'Aseo', precio: 8900, codigo: '7707000000141', stock: 30, minimo: 10 },
    { id: 'min-detergente', nombre: 'Detergente en polvo 1 kg', categoria: 'Aseo', precio: 12900, codigo: '7707000000158', stock: 3, minimo: 6 },
    { id: 'min-papas', nombre: 'Papas fritas 115 g', categoria: 'Mecato', precio: 4500, codigo: '7707000000165', stock: 40, minimo: 12 },
    { id: 'min-chocolatina', nombre: 'Chocolatina 30 g', categoria: 'Mecato', precio: 2000, codigo: '7707000000172', stock: 70, minimo: 20 },
    { id: 'min-banano', nombre: 'Banano', categoria: 'Fruver', precio: 3200, codigo: '2000000000015', control: 'peso', stock: 25, minimo: 8, iva: 0 },
    { id: 'min-tomate', nombre: 'Tomate chonto', categoria: 'Fruver', precio: 4800, codigo: '2000000000022', control: 'peso', stock: 18, minimo: 6, iva: 0 },
    { id: 'min-papa', nombre: 'Papa pastusa', categoria: 'Fruver', precio: 2900, codigo: '2000000000039', control: 'peso', stock: 40, minimo: 10, iva: 0 },
    { id: 'min-aguacate', nombre: 'Aguacate Hass', categoria: 'Fruver', precio: 6900, codigo: '2000000000046', control: 'peso', stock: 12, minimo: 4, iva: 0 },
  ])
  return { productos, stock, seriales: [], ventas: [], mesas: [] }
}
