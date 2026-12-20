import type { Negocio } from '@/dominio/tipos'
import { Mesas } from '@/ui/vender/Mesas'
import { PuntoDeVenta } from '@/ui/vender/PuntoDeVenta'

export default async function Vender({ params }: { params: Promise<{ negocio: string }> }) {
  const { negocio } = await params
  if (negocio === 'discoteca') return <Mesas />
  return <PuntoDeVenta key={negocio} negocio={negocio as Negocio} />
}
