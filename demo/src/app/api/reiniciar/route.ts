import { reiniciar } from '@/servidor/almacen'

export const dynamic = 'force-dynamic'

export async function POST() {
  reiniciar()
  return new Response(null, { status: 204 })
}
