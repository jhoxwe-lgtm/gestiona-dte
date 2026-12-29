export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6 text-center">
        <h1 className="text-3xl font-bold">GestionaDTE</h1>
        <p className="text-slate-600">
          Gestión de Documentos Tributarios ELECTRÓNICOS - MVP
        </p>
        <div className="border rounded-lg p-4">
          <h2 className="font-medium mb-2">Estado del sistema</h2>
          <ul className="text-sm text-slate-500 space-y-1">
            <li>✅ Documentación de Fase 0 disponible</li>
            <li>⏳ Conexión a base de datos pendiente</li>
            <li>⏳ Configuración de Prisma pendiente</li>
          </ul>
        </div>
        <div className="border-t pt-4 text-xs text-slate-400">
          <p>Simulación tributaria - Sin validez legal</p>
        </div>
      </div>
    </main>
  )
}