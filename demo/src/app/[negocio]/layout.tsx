import { notFound } from 'next/navigation'
import { esNegocio } from '@/servidor/http'
import { BarraSuperior } from '@/ui/BarraSuperior'

export default async function LayoutNegocio({ children, params }: { children: React.ReactNode; params: Promise<{ negocio: string }> }) {
  const { negocio } = await params
  if (!esNegocio(negocio)) notFound()
  return (
    <div data-negocio={negocio} className="flex min-h-dvh flex-col">
      <BarraSuperior negocio={negocio} />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  )
}
