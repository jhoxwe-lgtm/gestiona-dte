import '@/styles/globals.css'
import { Inter } from 'next/font/google'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

export const metadata = {
  title: 'GestionaDTE - Gestión de Documentos Tributarios ELECTRÓNICOS',
  description: 'MVP para generación de DTE simulados',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <body className={inter.variable + ' min-h-screen bg-slate-50'}>
        {children}
      </body>
    </html>
  )
}