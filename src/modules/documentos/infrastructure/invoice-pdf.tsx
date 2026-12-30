import React from 'react'
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer'
import { formatClp } from '@/lib/money'
import { formatRutDisplay } from '@/lib/rut'
import { SequenceService } from '@/lib/sequence.service'
import {
  SIMULATION_BANNER_TEXT,
  SIMULATION_STAMP_TEXT,
} from '../domain/document.rules'

export interface InvoicePdfData {
  id: string
  folioSimulado: number
  tipoDocumento: string
  fechaEmisionEfectiva: Date
  timeZone: string
  emisor: {
    rut: string
    razonSocial: string
    giro: string
    direccion: string
    comuna: string
    correo: string
  }
  receptor: {
    rut: string
    razonSocial: string
    giro: string
    direccion: string
    comuna: string
    correo: string | null
    telefono: string | null
  }
  lines: {
    sku: string | null
    nombreProducto: string
    cantidad: number
    precioUnitario: number
    tipoIva: string
    total: number
  }[]
  totals: {
    neto: number
    iva: number
    exento: number
    total: number
  }
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 48,
    paddingHorizontal: 32,
    fontSize: 9,
    fontFamily: 'Helvetica',
    color: '#0f172a',
  },
  banner: {
    position: 'absolute',
    top: 10,
    left: 32,
    right: 32,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
    paddingVertical: 4,
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  bannerText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#92400e',
    letterSpacing: 0.4,
  },
  watermarkContainer: {
    position: 'absolute',
    top: 340,
    left: 40,
    right: 40,
    alignItems: 'center',
    opacity: 0.08,
  },
  watermarkText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#334155',
    textAlign: 'center',
    transform: 'rotate(-28deg)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 16,
    gap: 16,
  },
  issuerBox: {
    flex: 1,
  },
  issuerName: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  mutedLine: {
    fontSize: 8.5,
    color: '#475569',
    marginBottom: 1.5,
  },
  folioBox: {
    width: 195,
    borderWidth: 1.5,
    borderColor: '#334155',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
  },
  folioLabel: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#475569',
    marginBottom: 2,
  },
  folioType: {
    fontSize: 9.5,
    fontWeight: 'bold',
    marginBottom: 3,
    textAlign: 'center',
  },
  folioNumber: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 2,
  },
  folioSimTag: {
    fontSize: 7,
    color: '#b45309',
    fontWeight: 'bold',
  },
  receiverBox: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 3,
    padding: 9,
    marginBottom: 14,
    backgroundColor: '#f8fafc',
  },
  sectionTitle: {
    fontSize: 8,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    color: '#475569',
    marginBottom: 5,
  },
  receiverGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  receiverCol: {
    width: '50%',
    marginBottom: 2.5,
  },
  label: {
    fontWeight: 'bold',
    color: '#334155',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#94a3b8',
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: 'bold',
    fontSize: 8,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderColor: '#cbd5e1',
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontSize: 8.5,
  },
  colSku: { width: '14%' },
  colDesc: { width: '36%' },
  colQty: { width: '9%', textAlign: 'right' },
  colPrice: { width: '14%', textAlign: 'right' },
  colTax: { width: '11%', textAlign: 'center' },
  colTotal: { width: '16%', textAlign: 'right' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    gap: 16,
  },
  stampBox: {
    flex: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#64748b',
    padding: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  stampTitle: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: '#334155',
    textAlign: 'center',
    marginBottom: 4,
  },
  stampNote: {
    fontSize: 7.5,
    color: '#64748b',
    textAlign: 'center',
  },
  totalsBox: {
    width: 210,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    padding: 9,
  },
  totalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 3,
    fontSize: 9,
  },
  grandTotalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 5,
    borderTopWidth: 1,
    borderColor: '#334155',
    fontSize: 10.5,
    fontWeight: 'bold',
  },
  footer: {
    position: 'absolute',
    bottom: 14,
    left: 32,
    right: 32,
    borderTopWidth: 0.5,
    borderColor: '#cbd5e1',
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7.5,
    color: '#64748b',
  },
})

function InvoicePdfDocument({ data }: { data: InvoicePdfData }) {
  const fechaTexto = data.fechaEmisionEfectiva.toLocaleString('es-CL', {
    timeZone: data.timeZone,
  })
  const tipoLabel =
    data.tipoDocumento === 'FACTURA_EXENTA'
      ? 'FACTURA EXENTA (SIMULADA)'
      : 'FACTURA AFECTA (SIMULADA)'

  return (
    <Document
      title={`Factura Simulada ${SequenceService.formatFolioSimulado(data.folioSimulado)}`}
      author={data.emisor.razonSocial}
      subject={SIMULATION_BANNER_TEXT}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.banner} fixed>
          <Text style={styles.bannerText}>{SIMULATION_BANNER_TEXT}</Text>
        </View>

        <View style={styles.watermarkContainer} fixed>
          <Text style={styles.watermarkText}>{SIMULATION_BANNER_TEXT}</Text>
        </View>

        <View style={styles.headerRow}>
          <View style={styles.issuerBox}>
            <Text style={styles.issuerName}>{data.emisor.razonSocial}</Text>
            <Text style={styles.mutedLine}>
              RUT: {formatRutDisplay(data.emisor.rut)}
            </Text>
            <Text style={styles.mutedLine}>Giro: {data.emisor.giro}</Text>
            <Text style={styles.mutedLine}>
              {data.emisor.direccion}, {data.emisor.comuna}
            </Text>
            <Text style={styles.mutedLine}>Correo: {data.emisor.correo}</Text>
            <Text style={styles.mutedLine}>Fecha emisión: {fechaTexto}</Text>
          </View>

          <View style={styles.folioBox}>
            <Text style={styles.folioLabel}>
              RUT {formatRutDisplay(data.emisor.rut)}
            </Text>
            <Text style={styles.folioType}>{tipoLabel}</Text>
            <Text style={styles.folioNumber}>
              {SequenceService.formatFolioSimulado(data.folioSimulado)}
            </Text>
            <Text style={styles.folioSimTag}>FOLIO SIMULADO</Text>
          </View>
        </View>

        <View style={styles.receiverBox}>
          <Text style={styles.sectionTitle}>Datos del receptor</Text>
          <View style={styles.receiverGrid}>
            <View style={styles.receiverCol}>
              <Text>
                <Text style={styles.label}>Razón social: </Text>
                {data.receptor.razonSocial}
              </Text>
            </View>
            <View style={styles.receiverCol}>
              <Text>
                <Text style={styles.label}>RUT: </Text>
                {formatRutDisplay(data.receptor.rut)}
              </Text>
            </View>
            <View style={styles.receiverCol}>
              <Text>
                <Text style={styles.label}>Giro: </Text>
                {data.receptor.giro}
              </Text>
            </View>
            <View style={styles.receiverCol}>
              <Text>
                <Text style={styles.label}>Comuna: </Text>
                {data.receptor.comuna}
              </Text>
            </View>
            <View style={styles.receiverCol}>
              <Text>
                <Text style={styles.label}>Dirección: </Text>
                {data.receptor.direccion}
              </Text>
            </View>
            <View style={styles.receiverCol}>
              <Text>
                <Text style={styles.label}>Correo: </Text>
                {data.receptor.correo ?? '—'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colSku}>SKU</Text>
          <Text style={styles.colDesc}>Descripción</Text>
          <Text style={styles.colQty}>Cant.</Text>
          <Text style={styles.colPrice}>P. Unit.</Text>
          <Text style={styles.colTax}>IVA</Text>
          <Text style={styles.colTotal}>Total</Text>
        </View>

        {data.lines.map((line, idx) => (
          <View key={idx} style={styles.tableRow} wrap={false}>
            <Text style={styles.colSku}>{line.sku ?? '—'}</Text>
            <Text style={styles.colDesc}>{line.nombreProducto}</Text>
            <Text style={styles.colQty}>{line.cantidad}</Text>
            <Text style={styles.colPrice}>{formatClp(line.precioUnitario)}</Text>
            <Text style={styles.colTax}>{line.tipoIva}</Text>
            <Text style={styles.colTotal}>{formatClp(line.total)}</Text>
          </View>
        ))}

        <View style={styles.summaryRow} wrap={false}>
          <View style={styles.stampBox}>
            <Text style={styles.stampTitle}>{SIMULATION_STAMP_TEXT}</Text>
            <Text style={styles.stampNote}>
              Representación ficticia generada localmente para demostración.
            </Text>
            <Text style={styles.stampNote}>ID operación: {data.id}</Text>
          </View>

          <View style={styles.totalsBox}>
            <View style={styles.totalLine}>
              <Text>Monto Neto</Text>
              <Text>{formatClp(data.totals.neto)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>IVA (19%)</Text>
              <Text>{formatClp(data.totals.iva)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>Monto Exento</Text>
              <Text>{formatClp(data.totals.exento)}</Text>
            </View>
            <View style={styles.grandTotalLine}>
              <Text>TOTAL CLP</Text>
              <Text>{formatClp(data.totals.total)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text>{SIMULATION_BANNER_TEXT}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Página ${pageNumber} de ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}

export async function renderInvoicePdfBuffer(
  data: InvoicePdfData
): Promise<Uint8Array> {
  const buffer = await renderToBuffer(<InvoicePdfDocument data={data} />)
  return new Uint8Array(buffer)
}
