import { Mesas } from '@/ui/vender/Mesas'
import { PuntoDeVenta } from '@/ui/vender/PuntoDeVenta'

export default async function Vender({ params }: { params: Promise<{ negocio: string }> }) {
  const { negocio } = await params
  return negocio === 'discoteca' ? <Mesas /> : <PuntoDeVenta />
}
