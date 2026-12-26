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

// Corre apenas llega el HTML: en la portada, guarda la tecla de quien no espera a que cargue (ver AtajosSelector).
const GUARDAR_TECLA = `addEventListener('keydown',function(e){if(location.pathname==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)window.__teclaPortada=e.key})`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={`${archivo.variable} ${mono.variable}`}>
      <body className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: GUARDAR_TECLA }} />
        {children}
      </body>
    </html>
  )
}
