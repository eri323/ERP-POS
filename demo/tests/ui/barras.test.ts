import { expect, test } from 'vitest'
import { franjasEan13 } from '@/ui/barras'

test('dibuja un EAN-13 y rechaza lo que no lo es', () => {
  // 4 → paridad LGLLGG para 003994; 155486 va con los patrones R.
  expect(franjasEan13('4003994155486')).toBe([
    '101',
    '0001101', '0100111', '0111101', '0001011', '0010111', '0011101',
    '01010',
    '1100110', '1001110', '1001110', '1011100', '1001000', '1010000',
    '101',
  ].join(''))
  expect(franjasEan13('K001')).toBeNull()
})
