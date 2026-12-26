import { Music, ShoppingBasket, Smartphone, Wine, type LucideIcon } from 'lucide-react'
import type { MedioPago, Negocio } from '@/dominio/tipos'

export interface InfoNegocio {
  id: Negocio
  nombre: string
  tecla: string
  icono: LucideIcon
  frase: string
}

export const INFO_NEGOCIOS: InfoNegocio[] = [
  { id: 'celulares', nombre: 'Celulares', tecla: '1', icono: Smartphone, frase: 'Cada equipo va por su IMEI, y uno vendido no se vende dos veces.' },
  { id: 'licoreria', nombre: 'Licorería', tecla: '2', icono: Wine, frase: 'Vende por botella, six-pack o caja, y el inventario cuadra en unidades.' },
  { id: 'minimercado', nombre: 'Minimercado', tecla: '3', icono: ShoppingBasket, frase: 'Pasa productos con el lector, pesa la fruta y lleva el fiado.' },
  { id: 'discoteca', nombre: 'Discoteca', tecla: '4', icono: Music, frase: 'Cuentas abiertas por mesa toda la noche, que se cobran al final.' },
]

export function infoNegocio(id: Negocio): InfoNegocio {
  return INFO_NEGOCIOS.find(n => n.id === id)!
}

export const NOMBRE_MEDIO: Record<MedioPago, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
  retoma: 'Retoma',
  fiado: 'Fiado',
}
