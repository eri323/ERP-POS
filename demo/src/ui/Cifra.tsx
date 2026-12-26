import { formatearPesos } from '@/dominio/plata'

/**
 * Plata que cambia en vivo. Solo se mueven los dígitos que cambiaron, contados desde la derecha:
 * así se nota si subió en miles o en millones. Para un lector de pantalla es una sola cifra.
 */
export function Cifra({ valor }: { valor: number }) {
  const texto = formatearPesos(valor)
  return (
    <span role="img" aria-label={texto}>
      {[...texto].map((c, i) => <span key={`${texto.length - i}-${c}`} className="digito">{c}</span>)}
    </span>
  )
}
