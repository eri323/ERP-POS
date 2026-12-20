import type { Negocio } from '@/dominio/tipos'
import { PuntoDeVenta } from '@/ui/vender/PuntoDeVenta'

export default async function Vender({ params }: { params: Promise<{ negocio: string }> }) {
  const { negocio } = await params
  return <PuntoDeVenta key={negocio} negocio={negocio as Negocio} />
}
