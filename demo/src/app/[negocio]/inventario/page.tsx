import type { Negocio } from '@/dominio/tipos'
import { Inventario } from '@/ui/Inventario'

export default async function PaginaInventario({ params }: { params: Promise<{ negocio: string }> }) {
  const { negocio } = await params
  return <Inventario key={negocio} negocio={negocio as Negocio} />
}
