import type { FacturaEmitida, Venta } from '@/dominio/tipos'
import type { ProveedorFactura } from './proveedor'

/** Sin credenciales de Factus: devuelve una factura marcada como simulada tras una espera visible. */
export function crearProveedorSimulado(demoraMs = 1200): ProveedorFactura {
  return {
    async emitir(venta: Venta): Promise<FacturaEmitida> {
      await new Promise(r => setTimeout(r, demoraMs))
      const hex = Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
      return {
        numero: `SIM-${venta.negocio.slice(0, 3).toUpperCase()}-${venta.numero}`,
        cufe: `SIMULADA-${hex}`,
        qrUrl: '',
        urlPublica: '',
        emitidaEn: new Date().toISOString(),
        simulada: true,
      }
    },
  }
}
