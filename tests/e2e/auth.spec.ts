import { expect, test } from '@playwright/test'

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminDte2026!'

test.describe('Autenticación y seguridad de sesión (E2E)', () => {
  test('1. Redirige a /login sin sesión y bloquea endpoints protegidos con 401', async ({
    page,
    request,
  }) => {
    await page.goto('/ventas')
    await expect(page).toHaveURL(/\/login\?next=%2Fventas/)
    await expect(page.getByText('Acceso al sistema')).toBeVisible()

    const pdfResponse = await request.get('/api/facturas/00000000-0000-0000-0000-000000000000/pdf')
    expect(pdfResponse.status()).toBe(401)
  })

  test('2. Muestra error con credenciales inválidas y permite login + Remember me + logout', async ({
    page,
  }) => {
    await page.goto('/login')

    // Verificar cambio de tema oscuro/claro en /login
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('button', { name: 'Activar tema claro' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.getByRole('button', { name: 'Activar tema oscuro' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Intento inválido
    await page.locator('#login-username').fill(ADMIN_USERNAME)
    await page.locator('#login-password').fill('ClaveMala123')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await expect(
      page.getByText('Usuario o contraseña incorrectos.')
    ).toBeVisible()

    // Login válido marcando Remember me
    await page.locator('#login-remember').check()
    await page.locator('#login-password').fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()

    await expect(page).toHaveURL('/')
    await expect(
      page.getByRole('heading', { name: 'Panel general' })
    ).toBeVisible()

    // Logout manual y verificación de usuario recordado
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL(/\/login\?reason=logout/)
    await expect(page.locator('#login-username')).toHaveValue(ADMIN_USERNAME)
    await expect(page.locator('#login-remember')).toBeChecked()
  })
})
