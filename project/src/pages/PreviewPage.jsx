import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSunat } from '../context/SunatContext';
import Layout from '../components/Layout';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { create } from 'xmlbuilder2';

function PreviewPage() {
  const navigate = useNavigate();
  const { currentDocument } = useSunat();

  useEffect(() => {
    if (!currentDocument) {
      navigate('/dashboard');
    }
  }, [currentDocument, navigate]);

  if (!currentDocument) {
    return null;
  }

  const formatCurrency = (value) => {
    if (value === undefined || value === null) return '0.00';
    return value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Get document correlative number (not timestamp)
  const getCorrelativo = (doc) => {
    return doc?.correlativo ||
           doc?.serieNumero ||
           (doc?.serie && doc?.numero ? `${doc.serie}-${doc.numero}` : null) ||
           (doc?.series && doc?.number ? `${doc.series}-${doc.number}` : null) ||
           doc?.numeroDocumento ||
           (doc?.id && !String(doc.id).match(/^\d{13,}$/) ? doc.id : null) ||
           '';
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  };

  const getDocumentTitle = () => {
    switch (currentDocument.type) {
      case 'invoice':
        return 'FACTURA ELECTRONICA';
      case 'receipt':
        return 'BOLETA DE VENTA ELECTRONICA';
      case 'creditNote':
        return 'NOTA DE CREDITO ELECTRONICA';
      case 'debitNote':
        return 'NOTA DE DEBITO ELECTRONICA';
      case 'deliveryNote':
        return 'GUIA DE REMISION ELECTRONICA';
      default:
        return 'DOCUMENTO';
    }
  };

  const getEmittedTitle = () => {
    switch (currentDocument.type) {
      case 'invoice':
        return 'FACTURA ELECTRONICA EMITIDA';
      case 'receipt':
        return 'BOLETA DE VENTA ELECTRONICA EMITIDA';
      case 'creditNote':
        return 'NOTA DE CREDITO ELECTRONICA EMITIDA';
      case 'debitNote':
        return 'NOTA DE DEBITO ELECTRONICA EMITIDA';
      case 'deliveryNote':
        return 'GUIA DE REMISION ELECTRONICA EMITIDA';
      default:
        return 'DOCUMENTO EMITIDO';
    }
  };

  const getPreliminarTitle = () => {
    switch (currentDocument.type) {
      case 'invoice':
        return 'PRELIMINAR DE FACTURA ELECTRONICA';
      case 'receipt':
        return 'PRELIMINAR DE BOLETA DE VENTA ELECTRONICA';
      case 'creditNote':
        return 'PRELIMINAR DE NOTA DE CREDITO ELECTRONICA';
      case 'debitNote':
        return 'PRELIMINAR DE NOTA DE DEBITO ELECTRONICA';
      case 'deliveryNote':
        return 'PRELIMINAR DE GUIA DE REMISION ELECTRONICA';
      default:
        return 'PRELIMINAR';
    }
  };

  // Determine if we're viewing an emitted document or preliminar
  const isEmitted = currentDocument.viewMode === 'emitted';
  const pageTitle = isEmitted ? getEmittedTitle() : getPreliminarTitle();

  // PDF generator - captures the document exactly as rendered
  const downloadPDF = async () => {
    const element = document.getElementById('documento-preview-container');
    if (!element) {
      console.error('Documento preview container not found');
      return;
    }

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`${currentDocument.series}-${currentDocument.number}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const downloadXML = () => {
    const doc = create({ version: '1.0', encoding: 'UTF-8' }).ele('Document');

    doc.ele('Type').txt(getDocumentTitle());
    doc.ele('Series').txt(currentDocument.series);
    doc.ele('Number').txt(currentDocument.number);
    doc.ele('Date').txt(currentDocument.date);

    if (currentDocument.type === 'invoice') {
      const customer = doc.ele('Customer');
      customer.ele('RUC').txt(currentDocument.customerRuc);
      customer.ele('Name').txt(currentDocument.businessName);
      if (currentDocument.address) customer.ele('Address').txt(currentDocument.address);
    } else if (currentDocument.type === 'receipt') {
      const customer = doc.ele('Customer');
      customer.ele('DNI').txt(currentDocument.customerDni);
      customer.ele('Name').txt(currentDocument.customerName);
    } else if (currentDocument.type === 'creditNote') {
      doc.ele('RelatedDocument').txt(currentDocument.relatedDocument);
      doc.ele('Reason').txt(currentDocument.reason);
      const customer = doc.ele('Customer');
      customer.ele('RUC').txt(currentDocument.customerRuc);
      customer.ele('Name').txt(currentDocument.customerName);
    } else if (currentDocument.type === 'debitNote') {
      doc.ele('RelatedDocument').txt(currentDocument.relatedDocument);
      doc.ele('Reason').txt(currentDocument.reason);
      doc.ele('OriginalTotal').txt(formatCurrency(currentDocument.originalTotal));
      doc.ele('AdditionalAmount').txt(formatCurrency(currentDocument.additionalAmount));
      doc.ele('NewTotal').txt(formatCurrency(currentDocument.total));
      const customer = doc.ele('Customer');
      customer.ele('RUC').txt(currentDocument.customerRuc);
      customer.ele('Name').txt(currentDocument.customerName);
    } else if (currentDocument.type === 'deliveryNote') {
      const sender = doc.ele('Sender');
      sender.ele('Name').txt(currentDocument.sender?.name || '');
      sender.ele('RUC').txt(currentDocument.sender?.ruc || '');
      const recipient = doc.ele('Recipient');
      recipient.ele('Name').txt(currentDocument.recipient?.name || '');
      recipient.ele('RUC').txt(currentDocument.recipient?.ruc || '');
      const transport = doc.ele('Transport');
      transport.ele('VehiclePlate').txt(currentDocument.transport?.vehiclePlate || '');
      transport.ele('DriverName').txt(currentDocument.transport?.driverName || '');
      doc.ele('Origin').txt(currentDocument.origin || '');
      doc.ele('Destination').txt(currentDocument.destination || '');
    }

    if (currentDocument.products && currentDocument.products.length > 0) {
      const items = doc.ele('Items');
      currentDocument.products.forEach((product, index) => {
        const item = items.ele('Item');
        item.ele('LineNumber').txt(String(index + 1));
        item.ele('Quantity').txt(String(product.quantity));
        item.ele('Unit').txt(product.unit || 'UNIDAD');
        item.ele('Description').txt(product.description);
        item.ele('UnitPrice').txt(formatCurrency(product.unitPrice));
      });
      const totals = doc.ele('Totals');
      totals.ele('Subtotal').txt(formatCurrency(currentDocument.subtotal));
      totals.ele('IGV').txt(formatCurrency(currentDocument.igv));
      totals.ele('Total').txt(formatCurrency(currentDocument.total));
    }

    if (currentDocument.goods && currentDocument.goods.length > 0) {
      const items = doc.ele('Goods');
      currentDocument.goods.forEach((item, index) => {
        const good = items.ele('Item');
        good.ele('LineNumber').txt(String(index + 1));
        good.ele('Quantity').txt(String(item.quantity));
        good.ele('Description').txt(item.description);
      });
    }

    const xml = doc.end({ prettyPrint: true });
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentDocument.series}-${currentDocument.number}.xml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderTotals = () => {
    if (currentDocument.type === 'deliveryNote') {
      return null;
    }

    let totals = [];
    if (currentDocument.type === 'creditNote' || currentDocument.type === 'debitNote') {
      totals = [
        { label: 'Otros Cargos:', value: currentDocument.otrosCargos || 0 },
        { label: 'Otros Tributos:', value: currentDocument.otrosTributos || 0 },
        { label: 'Importe Total:', value: currentDocument.total || currentDocument.importeTotal || 0, bold: true },
      ];
    } else {
      totals = [
        { label: 'Sub Total Ventas:', value: currentDocument.subtotal || 0 },
        { label: 'Anticipos:', value: 0 },
        { label: 'Descuentos:', value: 0 },
        { label: 'Valor Venta:', value: currentDocument.subtotal || 0 },
        { label: 'ISC:', value: 0 },
        { label: 'IGV:', value: currentDocument.igv || 0 },
        { label: 'ICBPER:', value: 0 },
        { label: 'Otros Cargos:', value: 0 },
        { label: 'Otros Tributos:', value: 0 },
        { label: 'Importe Total:', value: currentDocument.total || 0, bold: true },
      ];
    }

    if (currentDocument.type === 'debitNote') {
      totals = [
        { label: 'Valor Venta:', value: currentDocument.valorVenta || currentDocument.subtotal || 0 },
        { label: 'ISC:', value: currentDocument.isc || 0 },
        { label: 'IGV:', value: currentDocument.igv || 0 },
        { label: 'Otros Cargos:', value: currentDocument.otrosCargos || 0 },
        { label: 'Otros Tributos:', value: currentDocument.otrosTributos || 0 },
        { label: 'Importe Total:', value: currentDocument.total || currentDocument.importeTotal || 0, bold: true },
      ];
    }

    return (
      <div className="flex justify-end mb-4">
        <div className="w-72 text-xs space-y-1">
          {totals.map((item, index) => (
            <div key={index} className={`flex justify-between ${item.bold ? 'border-t pt-1 font-bold' : ''}`}>
              <span className={item.color === 'green' ? 'text-green-700' : ''}>{item.label}</span>
              <span className={`px-2 border w-32 text-right ${item.bold ? 'bg-sunat-navy text-white' : 'bg-white'}`}>
                S/ {formatCurrency(item.value)}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
        <div id="documento-preview-container" className="sunat-section">
          <h3 className={`text-sm font-bold mb-4 border-b pb-2 text-center ${isEmitted ? 'bg-green-100 py-3' : ''}`}>
            {pageTitle}
          </h3>

          {/* Company/Document Header */}
          <div className="border mb-4">
            <div className="grid grid-cols-2">
              <div className="p-3 border-r">
                <p className="font-bold text-xs">DEMO EMPRESA SAC</p>
                <p className="text-[10px]">DEMO EMPRESA SAC</p>
                <p className="text-[10px]">Av. Principal 123, Lima</p>
              </div>
              <div className="p-3 border-l-4 border-sunat-navy bg-sunat-lightGray">
                <div className="text-center">
                  <p className="font-bold text-sunat-navy text-xs">{getDocumentTitle().split(' ')[0]}</p>
                  <p className="font-bold text-sunat-navy text-xs">{getDocumentTitle().split(' ').slice(1).join(' ')}</p>
                  <p className="text-[10px] mt-2">RUC: 20123456789</p>
                  {isEmitted && (
                    <p className="font-bold text-sunat-navy text-sm mt-2">{getCorrelativo(currentDocument)}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Document Info */}
          <div className="grid grid-cols-2 gap-4 text-[10px] mb-4">
            <div><span className="font-medium">Fecha de Emision:</span> {currentDocument.date}</div>
            <div><span className="font-medium">Forma de pago:</span> {currentDocument.condicionPago === 'Credito' && currentDocument.fechaVencimiento ? `Credito - Vence: ${currentDocument.fechaVencimiento}` : 'Contado'}</div>
            <div><span className="font-medium">Serie - Numero:</span> {getCorrelativo(currentDocument)}</div>
            <div><span className="font-medium">Tipo de Moneda:</span> SOLES</div>
          </div>

          {/* Document-specific content */}
          {currentDocument.type === 'invoice' && (
            <>
              {currentDocument.relatedDocument && (
                <div className="bg-sunat-lightGray p-2 text-[10px] mb-4">
                  <p><span className="font-medium">Documento Afectado:</span> {currentDocument.relatedDocument}</p>
                  {currentDocument.reason && <p><span className="font-medium">Motivo:</span> {currentDocument.reason}</p>}
                </div>
              )}
              <div className="bg-sunat-lightGray p-2 text-[10px] mb-4">
                <p><span className="font-medium">Senor(es):</span> {currentDocument.businessName}</p>
                <p><span className="font-medium">RUC:</span> {currentDocument.customerRuc}</p>
                {currentDocument.address && <p><span className="font-medium">Direccion:</span> {currentDocument.address}</p>}
                {currentDocument.district && currentDocument.province && currentDocument.department && (
                  <p>{currentDocument.district} - {currentDocument.province} - {currentDocument.department}</p>
                )}
              </div>
            </>
          )}

          {currentDocument.type === 'receipt' && (
            <div className="bg-sunat-lightGray p-2 text-[10px] mb-4">
              <p><span className="font-medium">Senor(es):</span> {currentDocument.customerName}</p>
              <p><span className="font-medium">DNI:</span> {currentDocument.customerDni}</p>
              {currentDocument.address && <p><span className="font-medium">Direccion:</span> {currentDocument.address}</p>}
            </div>
          )}

          {currentDocument.type === 'creditNote' && (
            <>
              <div className="bg-sunat-lightGray p-2 text-[10px] mb-4">
                <p><span className="font-medium">Documento Afectado:</span> {currentDocument.relatedDocument || currentDocument.docReferencia}</p>
                <p><span className="font-medium">Tipo de Nota:</span> {currentDocument.tipoNota}</p>
                <p><span className="font-medium">Motivo:</span> {currentDocument.reason || currentDocument.motivo}</p>
              </div>
              <div className="bg-sunat-lightGray p-2 text-[10px] mb-4">
                <p><span className="font-medium">Senor(es):</span> {currentDocument.customerName || currentDocument.clienteNombre}</p>
                <p><span className="font-medium">RUC/DNI:</span> {currentDocument.customerRuc || currentDocument.clienteDoc}</p>
              </div>
            </>
          )}

          {currentDocument.type === 'debitNote' && (
            <>
              <div className="bg-sunat-lightGray p-2 text-[10px] mb-4">
                <p><span className="font-medium">Documento Afectado:</span> {currentDocument.relatedDocument || currentDocument.docReferencia}</p>
                <p><span className="font-medium">Tipo de Nota:</span> {currentDocument.tipoNota}</p>
                <p><span className="font-medium">Motivo:</span> {currentDocument.reason || currentDocument.motivo}</p>
              </div>
              <div className="bg-sunat-lightGray p-2 text-[10px] mb-4">
                <p><span className="font-medium">Senor(es):</span> {currentDocument.customerName || currentDocument.clienteNombre}</p>
                <p><span className="font-medium">RUC/DNI:</span> {currentDocument.customerRuc || currentDocument.clienteDoc}</p>
              </div>
            </>
          )}

          {currentDocument.type === 'deliveryNote' && (
            <>
              <div className="text-[10px] mb-4 border-b pb-3">
                <div className="flex justify-between mb-2">
                  <p><span className="font-medium">Fecha de Emision:</span> {currentDocument.fechaEmision || currentDocument.fecha}</p>
                  <p><span className="font-medium">Tipo de Moneda:</span> SOLES</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-8 text-[10px] mb-4">
                <div>
                  <p className="font-medium text-sunat-navy mb-1">Datos del emisor:</p>
                  <p>RUC: {currentDocument.sender?.ruc}</p>
                  <p><span className="font-medium">Punto de Partida:</span> {currentDocument.origin}</p>
                  <p><span className="font-medium">Fecha de traslado:</span> {formatDate(currentDocument.fechaTraslado || currentDocument.fechaInicioTraslado)}</p>
                </div>
                <div>
                  <p className="font-medium text-sunat-navy mb-1">Datos del(los) Destinatario(s):</p>
                  {(currentDocument.destinatarios || [currentDocument.recipient]).map((dest, i, arr) => (
                    <div key={i} className={i > 0 ? 'mt-2 pt-2 border-t' : ''}>
                      {arr.length > 1 && <p className="font-medium">Destinatario {i + 1}:</p>}
                      <p>{dest.nombre || dest.name}</p>
                      <p>RUC: {dest.ruc}</p>
                      <p><span className="font-medium">Punto de llegada:</span> {dest.puntoLlegada || currentDocument.destination}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-[10px] mb-4 border-b pb-3">
                <p><span className="font-medium">Motivo de traslado:</span> {currentDocument.motivoLabel || currentDocument.motivo || currentDocument.reason}</p>
                {currentDocument.documentoReferencia && <p><span className="font-medium">Documento relacionado:</span> {currentDocument.documentoReferencia}</p>}
              </div>
            </>
          )}

          {/* Items Table */}
          {currentDocument.products && currentDocument.products.length > 0 && (
            <table className="sunat-table mb-4">
              <thead>
                <tr>
                  <th className="w-16">Cantidad</th>
                  <th className="w-24">Unidad</th>
                  <th>Descripcion</th>
                  <th className="w-24">Val. Unit.</th>
                  {(currentDocument.type !== 'creditNote' && currentDocument.type !== 'debitNote') && <th className="w-20">ICBPER</th>}
                </tr>
              </thead>
              <tbody>
                {currentDocument.products.map((product, index) => (
                  <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                    <td className="text-right text-[10px]">{(product.quantity || product.cantidad || 0).toFixed(2)}</td>
                    <td className="text-[10px]">{product.unit || product.unidad || 'UNIDAD'}</td>
                    <td className="text-[10px]">{product.description || product.descripcion}</td>
                    <td className="text-right text-[10px]">{formatCurrency(product.unitPrice || product.valorUnitario || 0)}</td>
                    {(currentDocument.type !== 'creditNote' && currentDocument.type !== 'debitNote') && <td className="text-right text-[10px]">0.00</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Goods Table for Delivery Note */}
          {currentDocument.type === 'deliveryNote' && currentDocument.goods && currentDocument.goods.length > 0 && (
            <>
              <div className="mb-2">
                <p className="text-[10px] font-medium text-sunat-navy mb-2">Bienes a transportar:</p>
                <table className="sunat-table mb-4">
                  <thead>
                    <tr>
                      <th className="w-8">N</th>
                      <th>Codigo</th>
                      <th>Cod. SUNAT</th>
                      <th>Unidad</th>
                      <th className="w-16">Cantidad</th>
                      <th>Descripcion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentDocument.goods.map((item, index) => (
                      <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                        <td className="text-center text-[10px]">{index + 1}</td>
                        <td className="text-[10px]">{item.codigo || item.code || ''}</td>
                        <td className="text-[10px]">{item.codigoSUNAT || '0799'}</td>
                        <td className="text-[10px]">{item.unidad || item.unidadMedida || 'UNIDAD'}</td>
                        <td className="text-right text-[10px]">{item.cantidad || item.quantity || 1}</td>
                        <td className="text-[10px]">{item.descripcion || item.description || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Datos de la carga */}
              {(currentDocument.pesoBruto || currentDocument.unidadPesoBruto) && (
                <div className="text-[10px] mb-4 border-b pb-3">
                  <p className="font-medium text-sunat-navy mb-1">Datos de la carga:</p>
                  <p><span className="font-medium">Unidad de Medida del Peso Bruto:</span> {currentDocument.unidadPesoBruto || 'KILOGRAMO'}</p>
                  <p><span className="font-medium">Peso Bruto total de la carga:</span> {currentDocument.pesoBruto || '-'}</p>
                </div>
              )}

              {/* Datos del traslado */}
              <div className="text-[10px] mb-4 border-b pb-3">
                <p className="font-medium text-sunat-navy mb-1">Datos del traslado:</p>
                <p><span className="font-medium">Modalidad de traslado:</span> {currentDocument.transport?.mode || currentDocument.modalidad}</p>
                <p><span className="font-medium">Indicador de traslado programado:</span> No</p>
                <p><span className="font-medium">Indicador de retorno de vehiculo de categoria M1 o L:</span> No</p>
                <p><span className="font-medium">Indicador de sistema de rastreo:</span> No</p>
              </div>

              {/* Vehículos */}
              {currentDocument.vehiculos && currentDocument.vehiculos.length > 0 && (
                <div className="text-[10px] mb-4 border-b pb-3">
                  <p className="font-medium text-sunat-navy mb-1">Datos de los vehiculos:</p>
                  {currentDocument.vehiculos.map((v, i) => (
                    <p key={i}>{i === 0 ? 'Principal' : `Secundario ${i}`}: {v.placa} {v.authEntidad || ''} {v.authNumero || ''}</p>
                  ))}
                </div>
              )}

              {/* Conductores */}
              {currentDocument.conductores && currentDocument.conductores.length > 0 && (
                <div className="text-[10px] mb-4 border-b pb-3">
                  <p className="font-medium text-sunat-navy mb-1">Datos de los conductores:</p>
                  {currentDocument.conductores.map((c, i) => (
                    <p key={i}>{i === 0 ? 'Principal' : `Secundario ${i}`}: {c.tipoDoc || 'DNI'} {c.numDoc || c.numeroDocumento} {c.nombre || c.apellidosNombres}</p>
                  ))}
                </div>
              )}

              {/* Transportistas */}
              {currentDocument.transportistas && currentDocument.transportistas.length > 0 && (
                <div className="text-[10px] mb-4 border-b pb-3">
                  <p className="font-medium text-sunat-navy mb-1">Datos del transportista:</p>
                  {currentDocument.transportistas.map((t, i) => (
                    <p key={i}>RUC: {t.ruc} {t.nombre || t.razonSocial}</p>
                  ))}
                </div>
              )}

              {/* Observaciones */}
              {currentDocument.observaciones && currentDocument.observaciones.trim() !== '' && (
                <div className="text-[10px] mb-4 border-b pb-3">
                  <p><span className="font-medium">Observaciones:</span> {currentDocument.observaciones}</p>
                </div>
              )}
            </>
          )}

          {/* Totals */}
          {renderTotals()}

          {/* Buttons */}
          <div className="mt-6 flex justify-center gap-4">
            {isEmitted ? (
              <>
                <button onClick={downloadPDF} className="bg-red-600 text-white px-4 py-2 text-xs font-medium hover:bg-red-700 transition-colors">
                  Descargar PDF
                </button>
                <button onClick={downloadXML} className="bg-green-700 text-white px-4 py-2 text-xs font-medium hover:bg-green-800 transition-colors">
                  Descargar XML
                </button>
                <button onClick={() => window.print()} className="bg-gray-600 text-white px-4 py-2 text-xs font-medium hover:bg-gray-700 transition-colors">
                  Imprimir
                </button>
                <button onClick={() => navigate('/documents')} className="bg-red-700 text-white px-4 py-2 text-xs font-medium hover:bg-red-800 transition-colors">
                  Cerrar
                </button>
              </>
            ) : (
              <>
                <button onClick={() => navigate('/documents')} className="sunat-btn-secondary">
                  Documentos
                </button>
                <button onClick={downloadPDF} className="sunat-btn-primary">
                  Descargar PDF
                </button>
                <button onClick={downloadXML} className="bg-green-700 text-white px-4 py-2 text-xs font-medium hover:bg-green-800 transition-colors">
                  Descargar XML
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default PreviewPage;
