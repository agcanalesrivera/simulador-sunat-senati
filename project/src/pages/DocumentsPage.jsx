import { useNavigate } from 'react-router-dom';
import { useSunat } from '../context/SunatContext';
import Layout from '../components/Layout';

function DocumentsPage() {
  const { getAllDocuments, setCurrentDocument, user } = useSunat();
  const navigate = useNavigate();

  // RUC Remitente from logged-in user
  const rucRemitente = user?.ruc || '20123456789';

  // Get all documents including from localStorage
  const getAllDocumentsWithStorage = () => {
    const contextDocs = getAllDocuments();

    // Also get from localStorage for NC and ND
    try {
      const bdNC = JSON.parse(sessionStorage.getItem('BD_NOTAS_CREDITO') || '[]');
      const bdND = JSON.parse(sessionStorage.getItem('BD_NOTAS_DEBITO') || '[]');
      const bdF = JSON.parse(sessionStorage.getItem('BD_FACTURAS') || '[]');
      const bdB = JSON.parse(sessionStorage.getItem('BD_BOLETAS') || '[]');
      const bdGR = JSON.parse(sessionStorage.getItem('BD_GUIAS_REMISION') || '[]');

      // Map NC from storage, excluding any already present in context
      const ncDocs = bdNC.filter(n => !contextDocs.some(c => c.series === (n.series || n.serie) && c.number === (n.number || n.numero)))
        .map((n, i) => ({
        id: n.id || Date.now() + i,
        type: 'creditNote',
        docType: 'Nota de Credito',
        series: n.series || n.serie,
        number: n.number || n.numero,
        date: n.date || n.fecha || n.fechaEmision,
        total: n.total || n.importeTotal,
        tipoNota: n.tipoNota || n.motivo,
        docReferencia: n.docReferencia || n.documentoReferencia,
        motivo: n.motivo,
        clienteNombre: n.clienteNombre || n.cliente || n.customerName,
        clienteDoc: n.clienteDoc || n.rucCliente || n.customerRuc,
        tipoMoneda: n.tipoMoneda,
        items: n.items,
        fechaEmision: n.fechaEmision,
        _original: n, // Keep full original for "Ver" navigation
      }));

      // Map ND from storage, excluding any already present in context
      const ndDocs = bdND.filter(n => !contextDocs.some(c => c.series === (n.series || n.serie) && c.number === (n.number || n.numero)))
        .map((n, i) => ({
        id: n.id || Date.now() + i + 1000,
        type: 'debitNote',
        docType: 'Nota de Debito',
        series: n.series || n.serie,
        number: n.number || n.numero,
        date: n.date || n.fecha || n.fechaEmision,
        total: n.total || n.importeTotal,
        tipoNota: n.tipoNota || n.motivo,
        docReferencia: n.docReferencia || n.documentoReferencia,
        motivo: n.motivo,
        clienteNombre: n.clienteNombre || n.cliente || n.customerName,
        clienteDoc: n.clienteDoc || n.rucCliente || n.customerRuc,
        tipoMoneda: n.tipoMoneda,
        items: n.items,
        fechaEmision: n.fechaEmision,
        _original: n, // Keep full original for "Ver" navigation
      }));

      // Map Guías de Remisión from storage, excluding any already present in context
      const grDocs = bdGR.filter(g => !contextDocs.some(c => c.series === (g.series || g.serie) && c.number === (g.number || g.numero)))
        .map((g, i) => ({
        id: g.id || Date.now() + i + 4000,
        type: 'deliveryNote',
        docType: 'Guia de Remision',
        series: g.series || g.serie,
        number: g.numero,
        date: g.fecha,
        total: g.total || '-',
        motivo: g.motivo,
        puntoPartida: g.puntoPartida,
        puntoLlegada: g.puntoLlegada,
        modalidad: g.modalidad,
        cliente: g.cliente,
        vehiculos: g.vehiculos,
        conductores: g.conductores,
        transportistas: g.transportistas,
        items: g.items || g.bienes,
        bienes: g.bienes || g.items,
        rucDestinatario: g.rucDestinatario,
        _original: g, // Keep full original for "Ver" navigation
      }));

      // Map Facturas from storage that might not be in context
      const fDocs = bdF.filter(f => !contextDocs.some(c => c.series === f.series && c.number === f.number))
        .map((f, i) => ({
          id: f.id || Date.now() + i + 2000,
          type: 'invoice',
          docType: 'Factura',
          series: f.series || f.SERIE,
          number: f.number || f.NUMERO,
          date: f.date,
          total: f.total || f.TOTAL,
          customerRuc: f.customerRuc || f.RUC,
          businessName: f.businessName || f.RAZON_SOCIAL,
          products: f.products || f.items,
          _original: f, // Keep full original for "Ver" navigation
        }));

      // Map Boletas from storage that might not be in context
      const bDocs = bdB.filter(b => !contextDocs.some(c => c.series === b.series && c.number === b.number))
        .map((b, i) => ({
          id: b.id || Date.now() + i + 3000,
          type: 'receipt',
          docType: 'Boleta',
          series: b.series || b.SERIE,
          number: b.number || b.NUMERO,
          date: b.date,
          total: b.total || b.TOTAL,
          customerDoc: b.customerDoc || b.DNI,
          customerName: b.customerName || b.NOMBRE,
          products: b.products || b.items,
          _original: b, // Keep full original for "Ver" navigation
        }));

      return [...contextDocs, ...ncDocs, ...ndDocs, ...grDocs, ...fDocs, ...bDocs]
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    } catch {
      return contextDocs;
    }
  };

  const documents = getAllDocumentsWithStorage();

  const formatCurrency = (value) => {
    if (value === undefined || value === null) return '-';
    return value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleViewDocument = (doc) => {
    // Navigate directly to the document type's Screen 4 with modo: 'ver'
    // This ensures the EXACT SAME component renders as when document was originally emitted
    const docType = doc.docType || doc.tipo;
    // Use _original (full object from sessionStorage) if available, otherwise fall back to doc
    const fullDoc = doc._original || doc;
    const navigationState = { modo: 'ver', documentoGuardado: fullDoc };

    console.log('handleViewDocument - docType:', docType, 'doc:', fullDoc);

    // Routes must match App.jsx exactly
    if (docType === 'Factura') {
      navigate('/invoice', { state: navigationState });
    } else if (docType === 'Boleta') {
      navigate('/receipt', { state: navigationState });
    } else if (docType === 'Nota de Credito') {
      navigate('/credit-note', { state: navigationState });
    } else if (docType === 'Nota de Debito') {
      navigate('/debit-note', { state: navigationState });
    } else if (docType === 'Guia de Remision') {
      navigate('/delivery-note', { state: navigationState });
    } else {
      // Fallback to PreviewPage for unknown document types
      const previewDoc = {
        ...doc,
        relatedDocument: doc.docReferencia,
        reason: doc.motivo,
        customerName: doc.clienteNombre || doc.customerName || doc.businessName || doc.cliente,
        customerRuc: doc.clienteDoc || doc.customerRuc || doc.customerDoc || doc.rucDestinatario,
        products: doc.type === 'deliveryNote' ? [] : (doc.products || doc.items || []),
        goods: doc.bienes || doc.goods || doc.items || [],
        origin: doc.puntoPartida,
        destination: doc.puntoLlegada,
        sender: {
          name: doc.nombreRemitente || 'DEMO EMPRESA SAC',
          ruc: doc.rucRemitente || rucRemitente,
        },
        recipient: {
          name: doc.cliente || doc.nombreDestinatario || doc.destinatarioNombre,
          ruc: doc.rucDestinatario || doc.destinatarioRuc || doc.rucCliente,
        },
        transport: {
          vehiclePlate: doc.vehiculos?.[0]?.placa || '',
          driverName: doc.conductores?.[0]?.nombre || '',
          mode: doc.modalidad,
        },
        vehiculos: doc.vehiculos || [],
        conductores: doc.conductores || [],
        transportistas: doc.transportistas || [],
        modalidad: doc.modalidad,
        destinatarios: doc.destinatarios || [{
          ruc: doc.rucDestinatario || doc.destinatarioRuc,
          nombre: doc.nombreDestinatario || doc.destinatarioNombre || doc.cliente,
          direccion: doc.direccionDestinatario || doc.destinatarioDireccion,
          puntoLlegada: doc.puntoLlegada
        }],
        fechaTraslado: doc.fechaTraslado || doc.fechaInicioTraslado,
        fechaEmision: doc.fechaEmision || doc.fecha,
        unidadPesoBruto: doc.unidadPesoBruto || 'KILOGRAMO',
        pesoBruto: doc.pesoBruto || '',
        motivoTraslado: doc.motivoTraslado,
        motivoLabel: doc.motivo || doc.motivoLabel,
        documentoReferencia: doc.documentoReferencia || doc.refDocNum || '',
        observaciones: doc.observaciones,
        condicionPago: doc.condicionPago || (doc.tipoTransaccion === 'credito' ? 'Credito' : 'Contado'),
        fechaVencimiento: doc.fechaVencimiento || '',
        viewMode: 'emitted',
      };
      setCurrentDocument(previewDoc);
      navigate('/preview');
    }
  };

  const getDocTypeColor = (docType) => {
    switch (docType) {
      case 'Factura':
        return 'bg-blue-100 text-blue-800';
      case 'Boleta':
        return 'bg-green-100 text-green-800';
      case 'Nota de Credito':
        return 'bg-orange-100 text-orange-800';
      case 'Nota de Debito':
        return 'bg-purple-100 text-purple-800';
      case 'Guia de Remision':
        return 'bg-teal-100 text-teal-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getCustomerName = (doc) => {
    return doc.clienteNombre || doc.businessName || doc.customerName || doc.cliente || doc.recipient?.name || '-';
  };

  return (
    <Layout>
      <div className="max-w-6xl mx-auto">
        <div className="bg-sunat-navy text-white px-4 py-2 text-sm font-medium">
          Documentos Emitidos
        </div>

        <div className="sunat-section">
          {documents.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4 text-xs">No se han emitido documentos.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  onClick={() => navigate('/invoice')}
                  className="sunat-btn-primary"
                >
                  Crear Factura
                </button>
                <button
                  onClick={() => navigate('/receipt')}
                  className="sunat-btn-secondary"
                >
                  Crear Boleta
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="sunat-table">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Serie</th>
                    <th>Numero</th>
                    <th>Cliente</th>
                    <th>Fecha</th>
                    <th>Condicion</th>
                    <th className="text-right">Total</th>
                    <th className="text-center">Accion</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-blue-50">
                      <td>
                        <span className={`px-2 py-1 text-[10px] font-medium ${getDocTypeColor(doc.docType)}`}>
                          {doc.docType}
                        </span>
                      </td>
                      <td>{doc.series}</td>
                      <td className="font-mono">{doc.number}</td>
                      <td>{getCustomerName(doc)}</td>
                      <td>{doc.date}</td>
                      <td>
                        {(doc.docType === 'Factura' || doc.docType === 'Boleta') ? (
                          <span style={{
                            color: doc.condicionPago === 'Credito' ? '#E67E22' : '#1E8449',
                            fontWeight: 'bold',
                            fontSize: '11px'
                          }}>
                            {doc.condicionPago || 'Contado'}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-xs">-</span>
                        )}
                      </td>
                      <td className="text-right">
                        {doc.total && doc.total > 0 ? `S/ ${formatCurrency(doc.total)}` : '-'}
                      </td>
                      <td className="text-center">
                        <button
                          onClick={() => handleViewDocument(doc)}
                          className="text-sunat-navy hover:text-sunat-blue text-xs"
                        >
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Summary */}
        {documents.length > 0 && (
          <div className="grid grid-cols-5 gap-2 mt-4">
            {['Factura', 'Boleta', 'Nota de Credito', 'Nota de Debito', 'Guia de Remision'].map((type) => {
              const count = documents.filter(d => d.docType === type).length;
              const colors = {
                'Factura': 'border-blue-600 text-blue-700',
                'Boleta': 'border-green-600 text-green-700',
                'Nota de Credito': 'border-orange-600 text-orange-700',
                'Nota de Debito': 'border-purple-600 text-purple-700',
                'Guia de Remision': 'border-teal-600 text-teal-700',
              };
              return (
                <div key={type} className={`bg-white border-l-4 ${colors[type]} p-3 shadow-sm`}>
                  <p className="text-[10px] text-gray-500">{type}s</p>
                  <p className="text-lg font-bold">{count}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}

export default DocumentsPage;
