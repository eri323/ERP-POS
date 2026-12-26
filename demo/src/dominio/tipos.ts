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

export type MedioPago = 'efectivo' | 'tarjeta' | 'transferencia' | 'retoma' | 'fiado'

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
  /** Quién queda debiendo, si parte del pago fue fiado. */
  clienteId?: string
  /** Número del turno de caja en que se cobró. */
  turno?: number
  factura?: FacturaEmitida
  /** Una venta no se borra: se anula, con motivo. */
  anulada?: { motivo: string; en: string }
}

export interface Mesa {
  id: string
  nombre: string
  cuenta: LineaCarrito[]
  abiertaEn?: string
}

/** Módulos que se prenden o se apagan por negocio. Los demás vienen siempre. */
export type ModuloOpcional = 'fiado' | 'retoma'

export interface MovimientoCaja {
  tipo: 'entra' | 'sale'
  monto: number
  motivo: string
  en: string
}

export interface Turno {
  numero: number
  base: number
  abiertaEn: string
  movimientos: MovimientoCaja[]
}

export interface CierreCaja {
  numero: number
  abiertaEn: string
  cerradaEn: string
  esperado: number
  contado: number
  /** contado − esperado: positivo sobra, negativo falta. */
  diferencia: number
}

export interface Caja {
  /** null: la caja está cerrada y no se puede vender. */
  turno: Turno | null
  cierres: CierreCaja[]
}

export interface MovimientoFiado {
  tipo: 'compra' | 'abono' | 'anulacion'
  monto: number
  en: string
  ventaNumero?: number
}

export interface Cliente {
  id: string
  nombre: string
  /** Hasta cuánto se le fía. */
  cupo: number
  movimientos: MovimientoFiado[]
}

export interface EstadoNegocio {
  productos: Producto[]
  /** productoId → unidades base (kg si es por peso). Sin entrada para serial y sin_inventario. */
  stock: Record<string, number>
  seriales: UnidadSerial[]
  ventas: Venta[]
  mesas: Mesa[]
  modulos: ModuloOpcional[]
  caja: Caja
  clientes: Cliente[]
}

export interface EstadoDemo {
  version: number
  negocios: Record<Negocio, EstadoNegocio>
  ultimaFactura?: FacturaEmitida
}

/** Error de negocio con un mensaje listo para mostrarle al usuario. */
export class ErrorDemo extends Error {}
