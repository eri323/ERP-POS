const hora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' })

/** `9:40 p. m.`, en hora de Colombia. */
export function formatearHora(iso: string): string {
  return hora.format(new Date(iso))
}

/** `hoy`, `ayer` o `hace 12 días`. */
export function haceCuanto(iso: string, ahora: number): string {
  const dias = Math.floor((ahora - new Date(iso).getTime()) / 86_400_000)
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`
}
