import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'ERP POS · Demo',
  description: 'Demo de ventas de ERP POS: punto de venta, inventario y factura electrónica.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO">
      <body className="min-h-dvh bg-fondo text-texto">{children}</body>
    </html>
  )
}
