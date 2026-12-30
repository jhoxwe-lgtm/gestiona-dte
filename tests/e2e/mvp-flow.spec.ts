import { expect, test } from '@playwright/test'

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminDte2026!'

const uniqueSuffix = Date.now().toString().slice(-6)
const testSku = `E2E-${uniqueSuffix}`
const testProductName = `Producto E2E ${uniqueSuffix}`

test.describe('Flujo completo MVP GestionaDTE (E2E)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.locator('#login-username').fill(ADMIN_USERNAME)
    await page.locator('#login-password').fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await expect(page).toHaveURL('/')
  })

  test('1. Dashboard conectado + cabeceras de seguridad + banner de simulación', async ({
    page,
  }) => {
    const response = await page.goto('/')
    expect(response?.status()).toBe(200)
    expect(response?.headers()['x-content-type-options']).toBe('nosniff')
    expect(response?.headers()['x-frame-options']).toBe('SAMEORIGIN')

    await expect(
      page.getByText('Entorno de simulación:', { exact: false })
    ).toBeVisible()
    await expect(page.getByText('Conectado')).toBeVisible()
  })

  test('2. Flujo completo: Producto -> Inventario -> Venta -> Facturación Mock -> PDF -> Persistencia', async ({
    page,
  }) => {
    // 2.1 Crear producto con stock bajo inicial (stock 2, mínimo 3)
    await page.goto('/productos')
    await page.getByRole('button', { name: '+ Nuevo producto' }).click()
    await page.locator('#prod-nombre').fill(testProductName)
    await page.locator('#prod-sku').fill(testSku)
    await page.locator('#prod-precio').fill('1190')
    await page.locator('#prod-iva').selectOption('AFECTO')
    await page.locator('#prod-stock-inicial').fill('2')
    await page.locator('#prod-stock-min').fill('3')
    await page.getByRole('button', { name: 'Crear producto' }).click()

    await expect(page.getByText(testProductName)).toBeVisible()
    await expect(page.getByText('Stock bajo').first()).toBeVisible()

    // 2.2 Registrar entrada de inventario (+5 -> stock 7)
    await page.goto('/inventario')
    await expect(page.getByText(testProductName).first()).toBeVisible()
    const selectProd = page.locator('#inv-producto')
    const prodOptionValue = await selectProd
      .locator('option', { hasText: testSku })
      .getAttribute('value')
    expect(prodOptionValue).toBeTruthy()
    await selectProd.selectOption(prodOptionValue!)
    await page.locator('#inv-cantidad').fill('5')
    await page.locator('#inv-motivo').fill(`Reposición E2E ${uniqueSuffix}`)
    await page.getByRole('button', { name: 'Registrar entrada' }).click()
    await expect(
      page.getByText('Entrada registrada. Stock actual: 7 unidades.')
    ).toBeVisible()

    // 2.3 Realizar una venta de 2 unidades (stock 7 -> 5, total $2.380)
    await page.goto('/ventas')
    await page.getByLabel('Buscar producto para vender').fill(testSku)
    await page.getByRole('button', { name: 'Agregar' }).first().click()
    await page.getByRole('button', { name: `Aumentar ${testProductName}` }).click()
    await expect(page.getByText('$2.380').first()).toBeVisible()
    await page.getByRole('button', { name: 'Confirmar venta' }).click()

    await expect(
      page.getByText(/Venta V-\d{6} confirmada por \$2\.380\./)
    ).toBeVisible()
    await expect(page.getByText('Stock: 5')).toBeVisible()

    // 2.4 Facturar la venta usando autocompletado de cliente demo (12345678-5)
    await page.goto('/facturacion')
    await page.locator('#rec-rut').fill('12.345.678-5')
    await page.getByRole('button', { name: 'Buscar RUT' }).click()
    await expect(
      page.getByText('Cliente autocompletado: Empresa Demo Ltda')
    ).toBeVisible()

    await page
      .getByRole('button', { name: 'Emitir factura simulada' })
      .click()

    await expect(
      page.getByText(/Factura registrada en estado EMITIDA/)
    ).toBeVisible()

    // 2.5 Ir al detalle de la factura emitida y verificar descarga de PDF (%PDF-)
    await page.getByRole('link', { name: 'Ver factura →' }).click()
    await expect(page.getByText('EMITIDA')).toBeVisible()
    await expect(page.getByText('MOCK-')).toBeVisible()

    const downloadLink = page.getByRole('link', { name: 'Descargar PDF' })
    await expect(downloadLink).toBeVisible()
    const pdfHref = await downloadLink.getAttribute('href')
    expect(pdfHref).toMatch(/^\/api\/facturas\/.+\/pdf\?download=1$/)

    const pdfResponse = await page.request.get(pdfHref!)
    expect(pdfResponse.status()).toBe(200)
    expect(pdfResponse.headers()['content-type']).toBe('application/pdf')
    expect(pdfResponse.headers()['content-disposition']).toContain('attachment')
    const pdfBuffer = await pdfResponse.body()
    expect(pdfBuffer.subarray(0, 5).toString('utf8')).toBe('%PDF-')

    // 2.6 Recargar y comprobar persistencia en historial
    await page.reload()
    await expect(page.getByText('PDF_GENERADO')).toBeVisible()

    // 2.7 Desactivar el producto de prueba para dejar catálogo limpio
    await page.goto('/productos')
    await page.getByLabel('Buscar por nombre o SKU').fill(testSku)
    await page.getByRole('button', { name: 'Buscar' }).click()
    await page.getByRole('button', { name: 'Desactivar' }).first().click()
    await expect(
      page.getByText('No se encontraron productos con los filtros actuales.')
    ).toBeVisible()
  })

  test('3. Validación de RUT inválido en /clientes muestra error claro', async ({
    page,
  }) => {
    await page.goto('/clientes')
    await page.getByRole('button', { name: '+ Nuevo cliente' }).click()
    await page.locator('#cli-rut').fill('12.345.678-9')
    await page.locator('#cli-razon').fill('Empresa Inválida')
    await page.locator('#cli-giro').fill('Giro')
    await page.locator('#cli-comuna').fill('Santiago')
    await page.locator('#cli-dir').fill('Calle 1')
    await page.getByRole('button', { name: 'Crear cliente' }).click()

    await expect(
      page.getByText('El RUT ingresado no es válido (módulo 11).')
    ).toBeVisible()
  })

  test('4. Tema oscuro por defecto y persistencia de cambio de tema en localStorage', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.getByRole('button', { name: 'Activar tema claro' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    await page.getByRole('button', { name: 'Activar tema oscuro' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  })
})
