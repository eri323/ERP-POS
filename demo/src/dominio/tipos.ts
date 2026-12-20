export type Negocio = 'celulares' | 'licoreria' | 'minimercado' | 'discoteca'
export const NEGOCIOS: Negocio[] = ['celulares', 'licoreria', 'minimercado', 'discoteca']

export type Control = 'cantidad' | 'serial' | 'peso' | 'sin_inventario'
export type TarifaIva = 0 | 5 | 19

/** factor: unidades base que descuenta del inventario (Caja x12 → 12). Precio en pesos enteros, IVA incluido. */
export interface Presentacion {
  id: string
  nombre: string
  factor: number
  precio: number
}

export interface Producto {
  id: string
  negocio: Negocio
  nombre: string
  categoria: string
  codigoBarras?: string
  control: Control
  tarifaIva: TarifaIva
  /** Mínimo 1. La primera es la de venta por defecto. */
  presentaciones: Presentacion[]
  stockMinimo: number
  /** Pesos por unidad. Solo licorería, solo informativo: no se cobra aparte ni va en la factura. */
  impConsumoIlustrativo?: number
  /** Solo productos con serial. */
  garantiaMeses?: number
}

export interface UnidadSerial {
  imei: string
  productoId: string
  estado: 'en_stock' | 'vendido'
  vendidaEn?: string
}

export interface LineaCarrito {
  productoId: string
  presentacionId: string
  /** Unidades de la presentación, o kg si el producto es por peso. */
  cantidad: number
  imei?: string
}

export interface LineaVenta extends LineaCarrito {
  nombre: string
  precioUnitario: number
  total: number
  base: number
  iva: number
  tarifaIva: TarifaIva
  garantiaHasta?: string
}

export type MedioPago = 'efectivo' | 'tarjeta' | 'transferencia' | 'retoma'

export interface Pago {
  medio: MedioPago
  monto: number
}

export interface FacturaEmitida {
  numero: string
  cufe: string
  qrUrl: string
  urlPublica: string
  emitidaEn: string
  simulada: boolean
}

export interface Venta {
  id: string
  negocio: Negocio
  numero: number
  fecha: string
  lineas: LineaVenta[]
  pagos: Pago[]
  total: number
  vueltas: number
  mesaId?: string
  factura?: FacturaEmitida
}

export interface Mesa {
  id: string
  nombre: string
  cuenta: LineaCarrito[]
  abiertaEn?: string
}

export interface EstadoNegocio {
  productos: Producto[]
  /** productoId → unidades base (kg si es por peso). Sin entrada para serial y sin_inventario. */
  stock: Record<string, number>
  seriales: UnidadSerial[]
  ventas: Venta[]
  mesas: Mesa[]
}

export interface EstadoDemo {
  version: number
  negocios: Record<Negocio, EstadoNegocio>
  ultimaFactura?: FacturaEmitida
}

/** Error de negocio con un mensaje listo para mostrarle al usuario. */
export class ErrorDemo extends Error {}
