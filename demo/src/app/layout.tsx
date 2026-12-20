import type { Metadata, Viewport } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' })
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-mono-jb' })

export const metadata: Metadata = {
  title: 'ERP POS · Demo',
  description: 'Demo de ventas de ERP POS: punto de venta, inventario y factura electrónica.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={`${inter.variable} ${mono.variable}`}>
      <body className="min-h-dvh bg-fondo text-texto">{children}</body>
    </html>
  )
}
