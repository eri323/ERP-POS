import { ErrorDemo, type EstadoNegocio, type ModuloOpcional, type Negocio } from './tipos'

/** Con qué módulos opcionales arranca cada negocio y cuáles tiene sentido ofrecerle. */
export const OPCIONALES: Record<Negocio, { inicia: ModuloOpcional[]; puede: ModuloOpcional[] }> = {
  celulares: { inicia: ['retoma'], puede: ['retoma', 'fiado'] },
  licoreria: { inicia: [], puede: ['fiado'] },
  minimercado: { inicia: ['fiado'], puede: ['fiado'] },
  discoteca: { inicia: [], puede: ['fiado'] },
}

export function cambiarModulo(n: EstadoNegocio, negocio: Negocio, modulo: ModuloOpcional, activo: boolean): ModuloOpcional[] {
  if (!OPCIONALES[negocio].puede.includes(modulo)) throw new ErrorDemo('Ese módulo no aplica para este negocio')
  n.modulos = OPCIONALES[negocio].puede.filter(m => (m === modulo ? activo : n.modulos.includes(m)))
  return n.modulos
}
