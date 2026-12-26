const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const PARIDAD = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
const invertir = (b: string) => b.replace(/./g, x => (x === '0' ? '1' : '0'))
const alReves = (b: string) => [...b].reverse().join('')

/** Las 95 franjas de un EAN-13 ('1' es negro), o null si el código no tiene 13 dígitos. */
export function franjasEan13(codigo: string): string | null {
  if (!/^\d{13}$/.test(codigo)) return null
  const d = [...codigo].map(Number)
  const paridad = PARIDAD[d[0]]
  const izquierda = d.slice(1, 7).map((n, i) => (paridad[i] === 'L' ? L[n] : alReves(invertir(L[n])))).join('')
  const derecha = d.slice(7).map(n => invertir(L[n])).join('')
  return `101${izquierda}01010${derecha}101`
}
