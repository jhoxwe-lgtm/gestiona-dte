import '@/styles/globals.css'
import { getCurrentSession } from '@/lib/auth'
import { AppShell } from '@/components/layout/app-shell'

export const metadata = {
  title: 'GestionaDTE — Gestión de Documentos Tributarios Electrónicos',
  description: 'MVP local para gestión de DTE simulados',
}

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('gestiona-dte-theme');
    var theme = (stored === 'light' || stored === 'dark') ? stored : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
`

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getCurrentSession({ touch: false })

  return (
    <html lang="es" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased">
        <AppShell user={session?.user ?? null}>{children}</AppShell>
      </body>
    </html>
  )
}
