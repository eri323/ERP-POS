import { Music, ShoppingBasket, Smartphone, Wine, type LucideIcon } from 'lucide-react'
import type { Negocio } from '@/dominio/tipos'

export interface InfoNegocio {
  id: Negocio
  nombre: string
  tecla: string
  icono: LucideIcon
  frase: string
}

export const INFO_NEGOCIOS: InfoNegocio[] = [
  { id: 'celulares', nombre: 'Celulares', tecla: '1', icono: Smartphone, frase: 'Cada equipo por IMEI, con garantía y retoma. Un equipo vendido no se vende dos veces.' },
  { id: 'licoreria', nombre: 'Licorería', tecla: '2', icono: Wine, frase: 'Vende por botella, six-pack o caja, y el inventario cuadra en unidades.' },
  { id: 'minimercado', nombre: 'Minimercado', tecla: '3', icono: ShoppingBasket, frase: 'Pasa productos con el lector en segundos y vende fruta por peso.' },
  { id: 'discoteca', nombre: 'Discoteca', tecla: '4', icono: Music, frase: 'Cuentas abiertas por mesa toda la noche, y se cobran al final.' },
]

export function infoNegocio(id: Negocio): InfoNegocio {
  return INFO_NEGOCIOS.find(n => n.id === id)!
}
