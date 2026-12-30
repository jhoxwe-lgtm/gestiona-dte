'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { formatRutDisplay } from '@/lib/rut'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  createCustomerAction,
  toggleCustomerStatusAction,
  updateCustomerAction,
} from './actions'

export interface CustomerItem {
  id: string
  rut: string
  razonSocial: string
  giro: string
  direccion: string
  comuna: string
  correo: string | null
  telefono: string | null
  activo: boolean
}

interface CustomersManagerProps {
  customers: CustomerItem[]
  initialSearch: string
  initialIncludeInactive: boolean
}

export function CustomersManager({
  customers,
  initialSearch,
  initialIncludeInactive,
}: CustomersManagerProps) {
  const router = useRouter()
  const [search, setSearch] = useState(initialSearch)
  const [includeInactive, setIncludeInactive] = useState(initialIncludeInactive)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<CustomerItem | null>(null)

  const [rut, setRut] = useState('')
  const [razonSocial, setRazonSocial] = useState('')
  const [giro, setGiro] = useState('')
  const [direccion, setDireccion] = useState('')
  const [comuna, setComuna] = useState('')
  const [correo, setCorreo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [isPending, startTransition] = useTransition()

  function openNew() {
    setEditing(null)
    setRut('')
    setRazonSocial('')
    setGiro('')
    setDireccion('')
    setComuna('')
    setCorreo('')
    setTelefono('')
    setErrorMsg(null)
    setFieldErrors({})
    setShowForm(true)
  }

  function openEdit(c: CustomerItem) {
    setEditing(c)
    setRut(c.rut)
    setRazonSocial(c.razonSocial)
    setGiro(c.giro)
    setDireccion(c.direccion)
    setComuna(c.comuna)
    setCorreo(c.correo ?? '')
    setTelefono(c.telefono ?? '')
    setErrorMsg(null)
    setFieldErrors({})
    setShowForm(true)
  }

  function applyFilters(nextSearch: string, nextInactive: boolean) {
    const params = new URLSearchParams()
    if (nextSearch.trim()) params.set('q', nextSearch.trim())
    if (nextInactive) params.set('inactivos', '1')
    const qs = params.toString()
    router.push(qs ? `/clientes?${qs}` : '/clientes')
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    setFieldErrors({})

    startTransition(async () => {
      const payload = {
        rut,
        razonSocial,
        giro,
        direccion,
        comuna,
        correo: correo || null,
        telefono: telefono || null,
      }
      const res = editing
        ? await updateCustomerAction({ ...payload, id: editing.id })
        : await createCustomerAction(payload)

      if (!res.ok) {
        setErrorMsg(res.error.message)
        if (res.error.fieldErrors) setFieldErrors(res.error.fieldErrors)
        return
      }

      setShowForm(false)
      setEditing(null)
      router.refresh()
    })
  }

  function handleToggle(c: CustomerItem) {
    setErrorMsg(null)
    startTransition(async () => {
      const res = await toggleCustomerStatusAction({
        id: c.id,
        activo: !c.activo,
      })
      if (!res.ok) {
        setErrorMsg(res.error.message)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clientes</h1>
          <p className="text-sm text-slate-500">
            Registro de receptores con validación y normalización de RUT (módulo 11).
          </p>
        </div>
        <Button onClick={openNew}>+ Nuevo cliente</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editing ? 'Editar cliente' : 'Nuevo cliente'}</CardTitle>
            <CardDescription>
              El RUT se normaliza sin puntos y se valida el dígito verificador localmente.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cli-rut">RUT *</Label>
                  <Input
                    id="cli-rut"
                    value={rut}
                    onChange={(e) => setRut(e.target.value)}
                    placeholder="Ej. 12.345.678-5"
                    required
                  />
                  {fieldErrors.rut?.[0] && (
                    <p className="text-xs text-red-600">{fieldErrors.rut[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cli-razon">Razón social *</Label>
                  <Input
                    id="cli-razon"
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cli-giro">Giro *</Label>
                  <Input
                    id="cli-giro"
                    value={giro}
                    onChange={(e) => setGiro(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cli-comuna">Comuna *</Label>
                  <Input
                    id="cli-comuna"
                    value={comuna}
                    onChange={(e) => setComuna(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="cli-dir">Dirección *</Label>
                  <Input
                    id="cli-dir"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cli-correo">Correo (opcional)</Label>
                  <Input
                    id="cli-correo"
                    type="email"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cli-tel">Teléfono (opcional)</Label>
                  <Input
                    id="cli-tel"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={isPending}>
                  {isPending
                    ? 'Guardando...'
                    : editing
                      ? 'Guardar cambios'
                      : 'Crear cliente'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              applyFilters(search, includeInactive)
            }}
            className="flex flex-col md:flex-row gap-3 md:items-center"
          >
            <div className="flex-1 flex gap-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por RUT o razón social..."
                aria-label="Buscar cliente"
              />
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => {
                  setIncludeInactive(e.target.checked)
                  applyFilters(search, e.target.checked)
                }}
              />
              Mostrar inactivos
            </label>
          </form>

          {customers.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No se encontraron clientes.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>RUT</TableHead>
                  <TableHead>Razón social</TableHead>
                  <TableHead>Giro</TableHead>
                  <TableHead>Comuna</TableHead>
                  <TableHead>Correo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id} className={!c.activo ? 'opacity-60' : ''}>
                    <TableCell className="font-mono text-xs whitespace-nowrap">
                      {formatRutDisplay(c.rut)}
                    </TableCell>
                    <TableCell className="font-medium">{c.razonSocial}</TableCell>
                    <TableCell className="text-xs text-slate-600">{c.giro}</TableCell>
                    <TableCell className="text-xs">{c.comuna}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {c.correo ?? '—'}
                    </TableCell>
                    <TableCell>
                      {c.activo ? (
                        <Badge variant="success">Activo</Badge>
                      ) : (
                        <Badge variant="secondary">Inactivo</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2 whitespace-nowrap">
                      <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant={c.activo ? 'destructive' : 'secondary'}
                        disabled={isPending}
                        onClick={() => handleToggle(c)}
                      >
                        {c.activo ? 'Desactivar' : 'Activar'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
