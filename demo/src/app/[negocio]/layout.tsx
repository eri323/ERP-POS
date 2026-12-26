import { notFound } from 'next/navigation'
import { NEGOCIOS } from '@/dominio/tipos'
import { esNegocio } from '@/servidor/http'
import { BarraSuperior } from '@/ui/BarraSuperior'
import { ProveedorEstado } from '@/ui/ProveedorEstado'

// Las páginas quedan listas de antemano: cambiar de sección es inmediato.
export function generateStaticParams() {
  return NEGOCIOS.map(negocio => ({ negocio }))
}

export default async function LayoutNegocio({ children, params }: { children: React.ReactNode; params: Promise<{ negocio: string }> }) {
  const { negocio } = await params
  if (!esNegocio(negocio)) notFound()
  return (
    <div data-negocio={negocio} className="flex min-h-dvh flex-col bg-fondo text-texto">
      <ProveedorEstado key={negocio} negocio={negocio}>
        <BarraSuperior />
        <div className="flex flex-1 flex-col">{children}</div>
      </ProveedorEstado>
    </div>
  )
}
