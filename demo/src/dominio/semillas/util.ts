import type { Control, EstadoNegocio, Negocio, Presentacion, Producto, TarifaIva } from '../tipos'

/** Completa un IMEI de 14 dígitos con su dígito de verificación (Luhn). */
export function conLuhn(cuerpo14: string): string {
  let suma = 0
  for (let i = 0; i < 14; i++) {
    let d = Number(cuerpo14[13 - i])
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9 }
    suma += d
  }
  return cuerpo14 + String((10 - (suma % 10)) % 10)
}

/** Lo propio de cada negocio. Caja, clientes y módulos los pone crearEstadoInicial. */
export type SemillaNegocio = Omit<EstadoNegocio, 'modulos' | 'caja' | 'clientes'>

interface Def {
  id: string
  nombre: string
  categoria: string
  precio: number
  codigo?: string
  control?: Control
  iva?: TarifaIva
  stock?: number
  minimo?: number
  extras?: Omit<Presentacion, 'id'>[]
  unidad?: string
  impConsumo?: number
  garantiaMeses?: number
}

/** Arma productos y stock de un negocio a partir de definiciones cortas. */
export function sembrar(negocio: Negocio, defs: Def[]): Pick<EstadoNegocio, 'productos' | 'stock'> {
  const productos: Producto[] = []
  const stock: Record<string, number> = {}
  for (const d of defs) {
    const control = d.control ?? 'cantidad'
    const presentaciones: Presentacion[] = [
      { id: `${d.id}-u`, nombre: d.unidad ?? (control === 'peso' ? 'kg' : 'Unidad'), factor: 1, precio: d.precio },
      ...(d.extras ?? []).map((x, i) => ({ ...x, id: `${d.id}-p${i + 1}` })),
    ]
    productos.push({
      id: d.id,
      negocio,
      nombre: d.nombre,
      categoria: d.categoria,
      codigoBarras: d.codigo,
      control,
      tarifaIva: d.iva ?? 19,
      presentaciones,
      stockMinimo: d.minimo ?? 0,
      impConsumoIlustrativo: d.impConsumo,
      garantiaMeses: d.garantiaMeses,
    })
    if (control === 'cantidad' || control === 'peso') stock[d.id] = d.stock ?? 0
  }
  return { productos, stock }
}
