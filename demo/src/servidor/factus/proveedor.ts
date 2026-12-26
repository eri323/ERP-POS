import type { FacturaEmitida, Venta } from '@/dominio/tipos'
import { crearProveedorReal } from './real'
import { crearProveedorSimulado } from './simulado'

export interface ProveedorFactura {
  emitir(venta: Venta): Promise<FacturaEmitida>
}

export { ErrorFactura } from './errores'

const g = globalThis as unknown as { __proveedorFactura?: ProveedorFactura }

export function facturaSimulada(): boolean {
  return process.env.FACTUS_MODO !== 'real'
}

/** Real si FACTUS_MODO=real; si no, simulado. Se crea una vez para reutilizar el token. */
export function obtenerProveedor(): ProveedorFactura {
  if (g.__proveedorFactura) return g.__proveedorFactura
  const env = process.env
  g.__proveedorFactura = !facturaSimulada()
    ? crearProveedorReal({
        url: env.FACTUS_URL || 'https://api-sandbox.factus.com.co',
        clientId: env.FACTUS_CLIENT_ID ?? '',
        clientSecret: env.FACTUS_CLIENT_SECRET ?? '',
        usuario: env.FACTUS_USUARIO ?? '',
        clave: env.FACTUS_CLAVE ?? '',
        rangoId: env.FACTUS_RANGO_ID ? Number(env.FACTUS_RANGO_ID) : undefined,
      })
    : crearProveedorSimulado()
  return g.__proveedorFactura
}
