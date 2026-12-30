'use client'

import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'

type Theme = 'dark' | 'light'
const STORAGE_KEY = 'gestiona-dte-theme'
const THEME_EVENT = 'gdte-theme-change'

function getSnapshot(): Theme {
  if (typeof window === 'undefined') return 'dark'
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // Ignorar acceso restringido a localStorage
  }
  const attr = document.documentElement.getAttribute('data-theme')
  return attr === 'light' ? 'light' : 'dark'
}

function getServerSnapshot(): Theme {
  return 'dark'
}

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener('storage', onStoreChange)
  window.addEventListener(THEME_EVENT, onStoreChange)
  return () => {
    window.removeEventListener('storage', onStoreChange)
    window.removeEventListener(THEME_EVENT, onStoreChange)
  }
}

export function ThemeToggle() {
  const activeTheme = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  )

  function selectTheme(next: Theme) {
    document.documentElement.setAttribute('data-theme', next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignorar errores de almacenamiento privado
    }
    window.dispatchEvent(new Event(THEME_EVENT))
  }

  return (
    <div
      role="group"
      aria-label="Selector de tema visual"
      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5"
    >
      <button
        type="button"
        onClick={() => selectTheme('dark')}
        aria-pressed={activeTheme === 'dark'}
        aria-label="Activar tema oscuro"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
          activeTheme === 'dark'
            ? 'bg-[var(--accent-primary)] text-white shadow-xs'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Oscuro</span>
      </button>

      <button
        type="button"
        onClick={() => selectTheme('light')}
        aria-pressed={activeTheme === 'light'}
        aria-label="Activar tema claro"
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] ${
          activeTheme === 'light'
            ? 'bg-[var(--accent-primary)] text-white shadow-xs'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Claro</span>
      </button>
    </div>
  )
}
