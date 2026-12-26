import { parsearPesos } from './vender/lineas'

interface Props {
  etiqueta: string
  valor: string
  onCambio: (texto: string) => void
}

/** Campo de plata: acepta 85000, 85.000 o $ 85.000 y pone los puntos mientras se escribe. */
export function CampoPesos({ etiqueta, valor, onCambio }: Props) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{etiqueta}</span>
      <input
        inputMode="numeric"
        autoComplete="off"
        value={valor}
        onChange={ev => onCambio(/\d/.test(ev.target.value) ? new Intl.NumberFormat('es-CO').format(parsearPesos(ev.target.value)) : '')}
        placeholder="0"
        className="campo letra-visor mt-1 h-12 w-full px-3 text-right text-xl placeholder:text-texto-2"
      />
    </label>
  )
}
