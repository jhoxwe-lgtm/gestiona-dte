import '@/styles/globals.css'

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
      <body className="min-h-screen bg-slate-50">
        {children}
      </body>
    </html>
  )
}