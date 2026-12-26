/*
 * Cuerpo de POST /v2/bills/validate de Factus.
 * Fuente: https://developers.factus.com.co/facturas/crear-y-validar/,
 * /tablas-de-referencia/tablas/ y /facturas/ejemplos/estandar-consumidor-final/ (leídas el 2026-12-20).
 * - items[].price: por unidad, SIN impuestos ni descuentos, máximo dos decimales.
 * - items[].quantity: string, máximo dos decimales.
 * - items[].taxes: [{ code: "01" (IVA), rate: "19.00" }].
 * - payment_details[]: payment_form "1" contado; payment_method_code 10 efectivo, 47 transferencia,
 *   48 tarjeta crédito (no hay código genérico de tarjeta), ZZZ otro.
 * - Consumidor final: identification_document_code "13", identification "22222222222", names "Consumidor Final".
 * El impuesto al consumo de licores NO se envía: en la demo es solo ilustrativo (spec §8).
 */
import type { MedioPago, Venta } from '@/dominio/tipos'
import { ErrorFactura } from './errores'

const METODO: Record<Exclude<MedioPago, 'fiado'>, string> = { efectivo: '10', tarjeta: '48', transferencia: '47', retoma: 'ZZZ' }
const dos = (n: number) => n.toFixed(2)

export function construirPayload(venta: Venta, rangoId?: number): object {
  // El efectivo se reporta neto de vueltas para que la suma de pagos sea igual al total.
  let vueltas = venta.vueltas
  const pagos = venta.pagos.map(p => {
    // Fiado es venta a crédito: pide plazo y comprador identificado, y eso todavía no se ha hecho.
    if (p.medio === 'fiado') throw new ErrorFactura('Las ventas fiadas todavía no se pueden facturar con Factus')
    let monto = p.monto
    if (p.medio === 'efectivo' && vueltas > 0) {
      const quita = Math.min(vueltas, monto)
      monto -= quita
      vueltas -= quita
    }
    return { payment_form: '1', payment_method_code: METODO[p.medio], amount: dos(monto) }
  }).filter(p => Number(p.amount) > 0)

  return {
    reference_code: `${venta.negocio.slice(0, 3).toUpperCase()}-${venta.numero}-${venta.id.slice(0, 8)}`,
    document: '01',
    ...(rangoId ? { numbering_range_id: rangoId } : {}),
    operation_type: '10',
    payment_details: pagos,
    customer: { identification_document_code: '13', identification: '22222222222', names: 'Consumidor Final' },
    items: venta.lineas.map(l => ({
      code_reference: l.productoId,
      name: l.nombre,
      quantity: dos(Math.round(l.cantidad * 100) / 100),
      discount_rate: '0.00',
      price: dos(Math.round((l.precioUnitario / (1 + l.tarifaIva / 100)) * 100) / 100),
      unit_measure_code: '94',
      standard_code: '999',
      taxes: [{ code: '01', rate: dos(l.tarifaIva) }],
    })),
  }
}
