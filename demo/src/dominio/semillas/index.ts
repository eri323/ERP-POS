import { BASE_INICIAL } from '../caja'
import { OPCIONALES } from '../modulos'
import type { EstadoDemo, EstadoNegocio, Negocio } from '../tipos'
import { sembrarCelulares } from './celulares'
import { sembrarClientes } from './clientes'
import { sembrarDiscoteca } from './discoteca'
import { sembrarLicoreria } from './licoreria'
import { sembrarMinimercado } from './minimercado'
import type { SemillaNegocio } from './util'

/** La caja arranca abierta para que la demo pueda vender desde el primer segundo. */
function completar(negocio: Negocio, semilla: SemillaNegocio, ahora: Date): EstadoNegocio {
  return {
    ...semilla,
    modulos: [...OPCIONALES[negocio].inicia],
    caja: { turno: { numero: 1, base: BASE_INICIAL, abiertaEn: ahora.toISOString(), movimientos: [] }, cierres: [] },
    clientes: sembrarClientes(ahora),
  }
}

export function crearEstadoInicial(ahora: Date = new Date()): EstadoDemo {
  return {
    version: 1,
    negocios: {
      celulares: completar('celulares', sembrarCelulares(ahora), ahora),
      licoreria: completar('licoreria', sembrarLicoreria(), ahora),
      minimercado: completar('minimercado', sembrarMinimercado(), ahora),
      discoteca: completar('discoteca', sembrarDiscoteca(), ahora),
    },
  }
}
