'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { INFO_NEGOCIOS } from './negocios'

/** En el selector, las teclas 1 a 4 entran al negocio. */
export function AtajosSelector() {
  const router = useRouter()
  useEffect(() => {
    const alPresionar = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return
      const n = INFO_NEGOCIOS.find(x => x.tecla === ev.key)
      if (n) router.push(`/${n.id}/vender`)
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [router])
  return null
}
