'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  KeyRound,
  LockOpen,
  Pencil,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  createUserAction,
  resetUserPasswordAction,
  unlockUserAction,
  updateUserAction,
} from '../actions'
import { formatDateTimeCL, type SerializedAdminUser } from './admin-types'

export function UsersSection({
  users,
  currentAdminId,
}: {
  users: SerializedAdminUser[]
  currentAdminId: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [search, setSearch] = useState('')
  const [rolFilter, setRolFilter] = useState<'TODOS' | 'ADMIN' | 'VENDEDOR'>(
    'TODOS'
  )
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // Modal crear usuario
  const [createOpen, setCreateOpen] = useState(false)
  const [newUsername, setNewUsername] = useState('')
  const [newNombre, setNewNombre] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRol, setNewRol] = useState<'ADMIN' | 'VENDEDOR'>('VENDEDOR')
  const [newActivo, setNewActivo] = useState(true)

  // Modal editar usuario
  const [editingUser, setEditingUser] = useState<SerializedAdminUser | null>(null)
  const [editNombre, setEditNombre] = useState('')
  const [editRol, setEditRol] = useState<'ADMIN' | 'VENDEDOR'>('VENDEDOR')
  const [editActivo, setEditActivo] = useState(true)

  // Modal reset password
  const [resetUser, setResetUser] = useState<SerializedAdminUser | null>(null)
  const [resetPassword, setResetPassword] = useState('')

  const filteredUsers = users.filter((u) => {
    if (rolFilter !== 'TODOS' && u.rol !== rolFilter) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      u.username.toLowerCase().includes(q) ||
      u.nombre.toLowerCase().includes(q)
    )
  })

  function showResult(res: { ok: boolean; error?: string; message?: string }) {
    if (res.ok) {
      setFeedback({ type: 'success', text: res.message ?? 'Operación exitosa.' })
      router.refresh()
    } else {
      setFeedback({ type: 'error', text: res.error ?? 'Error al procesar.' })
    }
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const res = await createUserAction({
        username: newUsername,
        nombre: newNombre,
        password: newPassword,
        rol: newRol,
        activo: newActivo,
      })
      showResult(res)
      if (res.ok) {
        setCreateOpen(false)
        setNewUsername('')
        setNewNombre('')
        setNewPassword('')
        setNewRol('VENDEDOR')
        setNewActivo(true)
      }
    })
  }

  function openEditModal(user: SerializedAdminUser) {
    setEditingUser(user)
    setEditNombre(user.nombre)
    setEditRol(user.rol)
    setEditActivo(user.activo)
  }

  function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingUser) return
    startTransition(async () => {
      const res = await updateUserAction({
        id: editingUser.id,
        nombre: editNombre,
        rol: editRol,
        activo: editActivo,
      })
      showResult(res)
      if (res.ok) setEditingUser(null)
    })
  }

  function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!resetUser) return
    startTransition(async () => {
      const res = await resetUserPasswordAction({
        id: resetUser.id,
        newPassword: resetPassword,
      })
      showResult(res)
      if (res.ok) {
        setResetUser(null)
        setResetPassword('')
      }
    })
  }

  function handleUnlock(userId: string) {
    startTransition(async () => {
      const res = await unlockUserAction(userId)
      showResult(res)
    })
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[var(--status-success-border)] bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
              : 'border-[var(--accent-coral-border)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Usuarios y Roles</CardTitle>
            <CardDescription>
              Crea cuentas de Administrador o Vendedor, gestiona estados y desbloqueos.
            </CardDescription>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Crear usuario</span>
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por usuario o nombre..."
                className="pl-9"
              />
            </div>
            <div className="w-full sm:w-48">
              <Select
                value={rolFilter}
                onChange={(e) =>
                  setRolFilter(e.target.value as 'TODOS' | 'ADMIN' | 'VENDEDOR')
                }
                aria-label="Filtrar por rol"
              >
                <option value="TODOS">Todos los roles</option>
                <option value="ADMIN">Solo ADMIN</option>
                <option value="VENDEDOR">Solo VENDEDOR</option>
              </Select>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Sesiones</TableHead>
                <TableHead>Último ingreso</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-sm text-[var(--text-muted)]"
                  >
                    No se encontraron usuarios con esos filtros.
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((u) => {
                  const isLocked = u.isLocked
                  const isSelf = u.id === currentAdminId

                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {u.username}
                            {isSelf && (
                              <span className="ml-2 text-[11px] font-normal text-[var(--accent-primary)]">
                                (tú)
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {u.nombre}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={u.rol === 'ADMIN' ? 'neon' : 'secondary'}
                        >
                          {u.rol === 'ADMIN' && (
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          )}
                          {u.rol}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={u.activo ? 'success' : 'destructive'}>
                            {u.activo ? 'Activo' : 'Inactivo'}
                          </Badge>
                          {isLocked && (
                            <Badge variant="warning">Bloqueado</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {u.activeSessionsCount} activas
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-[var(--text-secondary)]">
                        {formatDateTimeCL(u.lastLoginAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isLocked && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => handleUnlock(u.id)}
                              title="Desbloquear cuenta"
                            >
                              <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Desbloquear</span>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isPending}
                            onClick={() => openEditModal(u)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Editar</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isPending}
                            onClick={() => {
                              setResetUser(u)
                              setResetPassword('')
                            }}
                            title="Cambiar contraseña"
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal Crear Usuario */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear nuevo usuario"
        description="Asigna el rol de Administrador o Vendedor. Solo el Administrador accede a /admin."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-username">Usuario</Label>
              <Input
                id="create-username"
                required
                minLength={3}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="ej. vendedor1"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-rol">Rol del sistema</Label>
              <Select
                id="create-rol"
                value={newRol}
                onChange={(e) =>
                  setNewRol(e.target.value as 'ADMIN' | 'VENDEDOR')
                }
              >
                <option value="VENDEDOR">VENDEDOR (Operación)</option>
                <option value="ADMIN">ADMIN (Control total)</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-nombre">Nombre completo</Label>
            <Input
              id="create-nombre"
              required
              minLength={2}
              value={newNombre}
              onChange={(e) => setNewNombre(e.target.value)}
              placeholder="ej. Camila Rojas"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-password">Contraseña inicial</Label>
            <Input
              id="create-password"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={newActivo}
              onChange={(e) => setNewActivo(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            <span>Cuenta activa inmediatamente</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCreateOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Creando...' : 'Crear usuario'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal Editar Usuario */}
      <Dialog
        open={editingUser !== null}
        onClose={() => setEditingUser(null)}
        title={`Editar usuario: ${editingUser?.username ?? ''}`}
        description="Modifica el nombre, el rol asignado o el estado de acceso."
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-nombre">Nombre completo</Label>
            <Input
              id="edit-nombre"
              required
              minLength={2}
              value={editNombre}
              onChange={(e) => setEditNombre(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-rol">Rol del sistema</Label>
            <Select
              id="edit-rol"
              value={editRol}
              onChange={(e) =>
                setEditRol(e.target.value as 'ADMIN' | 'VENDEDOR')
              }
            >
              <option value="VENDEDOR">VENDEDOR</option>
              <option value="ADMIN">ADMIN</option>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={editActivo}
              onChange={(e) => setEditActivo(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            <span>Cuenta activa (al desactivar se revocan sus sesiones)</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditingUser(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal Resetear Contraseña */}
      <Dialog
        open={resetUser !== null}
        onClose={() => setResetUser(null)}
        title={`Resetear contraseña: ${resetUser?.username ?? ''}`}
        description="Establece una nueva contraseña. Las sesiones activas de otros usuarios se revocarán."
      >
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">Nueva contraseña</Label>
            <Input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setResetUser(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Actualizando...' : 'Actualizar contraseña'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
