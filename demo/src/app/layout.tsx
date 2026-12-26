import type { Metadata, Viewport } from 'next'
import { Archivo, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], display: 'swap', variable: '--font-archivo' })
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-mono-jb' })

export const metadata: Metadata = {
  title: 'ERP POS · Demo',
  description: 'Un punto de venta que cambia con cada tipo de tienda. Demo con datos inventados.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={`${archivo.variable} ${mono.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  )
}
