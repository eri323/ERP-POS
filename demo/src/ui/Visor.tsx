import { Cifra } from './Cifra'

interface Props {
  etiqueta: string
  valor: number
  nota?: React.ReactNode
  testId?: string
  /** En el celular va en una sola fila, para no tapar el carrito. */
  bajo?: boolean
}

/** La pantalla del total, como el visor de una registradora: el cliente la lee desde el otro lado del mostrador. */
export function Visor({ etiqueta, valor, nota, testId, bajo }: Props) {
  return (
    <div className={`rounded-panel bg-(--visor) px-4 py-3 text-(--sobre-visor) lg:px-5 lg:py-5 ${bajo ? 'max-lg:flex max-lg:items-center max-lg:justify-between max-lg:py-2.5' : ''}`}>
      <div className={`flex items-baseline justify-between gap-3 text-sm font-medium ${bajo ? 'max-lg:flex-col max-lg:gap-0' : ''}`}>
        <span>{etiqueta}</span>
        {nota && <span className="cifra">{nota}</span>}
      </div>
      <p data-testid={testId} className={`letra-visor text-right leading-none ${bajo ? 'text-[2.125rem]' : 'mt-1 text-[2.5rem]'} whitespace-nowrap lg:mt-3 lg:text-[3.5rem]`}><Cifra valor={valor} /></p>
    </div>
  )
}
