import '@/styles/globals.css'
import { AppShell } from '@/components/layout/app-shell'

export const metadata = {
  title: 'GestionaDTE - Gestión de Documentos Tributarios Electrónicos',
  description: 'MVP local para gestión de DTE simulados',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  )
}
