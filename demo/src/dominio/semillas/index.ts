import type { EstadoDemo } from '../tipos'
import { sembrarCelulares } from './celulares'
import { sembrarDiscoteca } from './discoteca'
import { sembrarLicoreria } from './licoreria'
import { sembrarMinimercado } from './minimercado'

export function crearEstadoInicial(ahora: Date = new Date()): EstadoDemo {
  return {
    version: 1,
    negocios: {
      celulares: sembrarCelulares(ahora),
      licoreria: sembrarLicoreria(),
      minimercado: sembrarMinimercado(),
      discoteca: sembrarDiscoteca(),
    },
  }
}
