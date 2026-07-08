import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSunat } from '../context/SunatContext';
import Layout from '../components/Layout';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { getProductos, getClientesEmpresas, getClientesPersonas } from '../utils/simulatorData';

const CREDIT_TYPES = [
  { value: '', label: 'Seleccionar...' },
  { value: '01', label: '01 - Anulacion de la Operacion' },
  { value: '02', label: '02 - Anulacion por Error en el RUC' },
  { value: '03', label: '03 - Correccion por Error en la Descripcion' },
  { value: '04', label: '04 - Descuento Global' },
  { value: '05', label: '05 - Descuento por Item' },
  { value: '06', label: '06 - Devolucion Total' },
  { value: '07', label: '07 - Devolucion por Item' },
  { value: '08', label: '08 - Bonificacion' },
  { value: '09', label: '09 - Disminucion en el Valor' },
];

const getStoredNotas = () => {
  try { return JSON.parse(sessionStorage.getItem('BD_NOTAS_CREDITO') || '[]'); } catch { return []; }
};

const saveNotaCredito = (nota) => {
  const all = getStoredNotas();
  all.push(nota);
  sessionStorage.setItem('BD_NOTAS_CREDITO', JSON.stringify(all));
};

// Search local simulator documents (facturas & boletas)
const lookupDocument = (docNum, invoices, receipts) => {
  // Normalize: strip leading zeros in number part for matching
  const normalize = (s) => s.trim().toUpperCase();
  const key = normalize(docNum);

  // Search context invoices
  for (const inv of invoices) {
    const id = normalize(`${inv.series}-${inv.number}`);
    const idShort = normalize(`${inv.series}-${parseInt(inv.number, 10)}`);
    if (id === key || idShort === key) return { ...inv, docKind: 'factura' };
  }
  // Search context receipts
  for (const rec of receipts) {
    const id = normalize(`${rec.series}-${rec.number}`);
    const idShort = normalize(`${rec.series}-${parseInt(rec.number, 10)}`);
    if (id === key || idShort === key) return { ...rec, docKind: 'boleta' };
  }
  // Search sessionStorage BD_FACTURAS
  try {
    const bdF = JSON.parse(sessionStorage.getItem('BD_FACTURAS') || '[]');
    for (const inv of bdF) {
      const id = normalize(`${inv.series || inv.SERIE}-${inv.number || inv.NUMERO}`);
      if (id === key) return { ...inv, products: inv.products || inv.items || [], docKind: 'factura', customerRuc: inv.customerRuc || inv.RUC, businessName: inv.businessName || inv.RAZON_SOCIAL, total: inv.total || inv.TOTAL };
    }
  } catch { /* ignore */ }
  // Search sessionStorage BD_BOLETAS
  try {
    const bdB = JSON.parse(sessionStorage.getItem('BD_BOLETAS') || '[]');
    for (const rec of bdB) {
      const id = normalize(`${rec.series || rec.SERIE}-${rec.number || rec.NUMERO}`);
      if (id === key) return { ...rec, products: rec.products || rec.items || [], docKind: 'boleta', customerDoc: rec.customerDoc || rec.DNI, customerName: rec.customerName || rec.NOMBRE, total: rec.total || rec.TOTAL };
    }
  } catch { /* ignore */ }
  return null;
};

const numberToWords = (num) => {
  num = Math.round(num * 100) / 100;
  const unidades = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const decenas = ['', 'DIEZ', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

  const wholeToWords = (n) => {
    if (n === 0) return 'CERO';
    if (n === 100) return 'CIEN';
    if (n < 10) return unidades[n];
    if (n < 100) return decenas[Math.floor(n / 10)] + (n % 10 ? ' Y ' + unidades[n % 10] : '');
    let result = '';
    if (n >= 1000) {
      const thousands = Math.floor(n / 1000);
      if (thousands === 1) result = 'MIL';
      else result = wholeToWords(thousands) + ' MIL';
      const remainder = n % 1000;
      if (remainder > 0) result += ' ' + wholeToWords(remainder);
    } else {
      result = centenas[Math.floor(n / 100)] || '';
      const dec = n % 100;
      if (dec > 0) {
        if (result) result += ' ';
        if (dec === 100) result += 'CIEN';
        else result += decenas[Math.floor(dec / 10)] + (dec % 10 ? ' Y ' + unidades[dec % 10] : '');
      }
    }
    return result;
  };

  let wholePart = Math.floor(num);
  let decimalPart = Math.round((num - wholePart) * 100);
  if (decimalPart === 100) {
    wholePart += 1;
    decimalPart = 0;
  }
  return wholeToWords(wholePart) + ' CON ' + (decimalPart < 10 ? '0' : '') + decimalPart + '/100';
};

function CreditNotePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addCreditNote, creditNotes, invoices, receipts, empresaActual, user } = useSunat();

  // Get emisor data from empresaActual or user context
  const emisorNombre = empresaActual?.RAZON_SOCIAL || user?.companyName || 'EMPRESA';
  const emisorRuc = empresaActual?.RUC || user?.ruc || '';
  const emisorDireccion = empresaActual?.DIRECCION || user?.address || '';

  const [screen, setScreen] = useState(1);

  // Document ID generated only at emission
  const [noteNumber, setNoteNumber] = useState(null);
  const [noteSeries, setNoteSeries] = useState(null);

  // SINGLE SOURCE OF TRUTH: documentoEmitido state for Screen 4, PDF
  const [documentoEmitido, setDocumentoEmitido] = useState(null);

  // THIS MUST BE THE FIRST useEffect - Check for "ver" mode on mount
  useEffect(() => {
    if (location.state?.modo === 'ver' && location.state?.documentoGuardado) {
      setDocumentoEmitido(location.state.documentoGuardado);
      setScreen(4);
      // Clear location state to prevent re-triggering
      window.history.replaceState({}, document.title);
    }
  }, []); // empty dependency array - run only once on mount

  // Screen 1 state
  const [fechaEmision, setFechaEmision] = useState(new Date().toISOString().split('T')[0]);
  const [tipoNota, setTipoNota] = useState('');
  const [docReferencia, setDocReferencia] = useState('');
  const [motivo, setMotivo] = useState('');

  // Document lookup state
  const [docFound, setDocFound] = useState(null); // null=not searched, obj=found, false=not found
  const [showDocModal, setShowDocModal] = useState(false);
  const [docPreview, setDocPreview] = useState(null);

  // Client data (populated from lookup or manual)
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteDoc, setClienteDoc] = useState('');
  const [tipoMoneda, setTipoMoneda] = useState('SOLES');

  // Items
  const [items, setItems] = useState([]);
  const [showItemModal, setShowItemModal] = useState(false);

  // Original document items (for selection table in screen 2)
  const [originalItems, setOriginalItems] = useState([]);

  // Captured items for NC
  const [capturedItems, setCapturedItems] = useState([]);
  const [showCaptureModal, setShowCaptureModal] = useState(false);
  const [captureSource, setCaptureSource] = useState(null);

  // Capture modal state
  const [capCantidad, setCapCantidad] = useState(1);
  const [capUnidad, setCapUnidad] = useState('UNIDAD');
  const [capDescripcion, setCapDescripcion] = useState('');
  const [capMonto, setCapMonto] = useState(0);
  const [capIsc, setCapIsc] = useState(0);

  // Item modal state (for manual add)
  const [itemBienServicio, setItemBienServicio] = useState('bien');
  const [itemCantidad, setItemCantidad] = useState(1);
  const [itemUnidad, setItemUnidad] = useState('UNIDAD');
  const [itemCodigo, setItemCodigo] = useState('');
  const [itemDescripcion, setItemDescripcion] = useState('');
  const [itemValorUnitario, setItemValorUnitario] = useState(0);
  const [itemDescuento, setItemDescuento] = useState(0);
  const [itemIgvTipo, setItemIgvTipo] = useState('gravado');
  const [codigoFound, setCodigoFound] = useState(null);

  const today = new Date().toLocaleDateString('es-PE');

  const formatCurrency = (v) => {
    if (v == null) return '0.00';
    return Number(v).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Get document correlative number (not timestamp)
  const getCorrelativo = (doc) => {
    return doc?.correlativo ||
           doc?.serieNumero ||
           (doc?.serie && doc?.numero ? `${doc.serie}-${doc.numero}` : null) ||
           doc?.numeroDocumento ||
           (doc?.id && !String(doc.id).match(/^\d{13,}$/) ? doc.id : null) ||
           '';
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return today;
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  };

  // Determine series from referenced document
  const getSeries = () => {
    if (!docReferencia) return 'FC01';
    const upper = docReferencia.toUpperCase();
    if (upper.startsWith('F') || upper.startsWith('E')) return 'FC01';
    return 'BC01';
  };

  const series = getSeries();

  const tipoNotaLabel = CREDIT_TYPES.find(t => t.value === tipoNota)?.label || tipoNota;

  const handleLookup = () => {
    if (!docReferencia.trim()) { alert('Ingrese el numero de documento a buscar'); return; }
    const found = lookupDocument(docReferencia, invoices, receipts || []);
    if (found) {
      setDocFound(found);
      setDocPreview(found);
      setShowDocModal(true);
      // Auto-populate client data
      setClienteNombre(found.businessName || found.customerName || '');
      setClienteDoc(found.customerRuc || found.customerDoc || '');
      setTipoMoneda(found.tipoMoneda || 'SOLES');
      // Pre-load items from found document as original items for selection
      if (found.products && found.products.length > 0) {
        const loadedItems = found.products.map((p, i) => {
          const vu = p.unitPrice || p.valorUnitario || p.VALOR_UNITARIO || 0;
          const cant = p.quantity || p.cantidad || p.CANTIDAD || 1;
          const unidad = p.unit || p.unidad || p.UNIDAD || 'UNIDAD';
          const desc = p.description || p.descripcion || p.DESCRIPCION || '';
          const igvT = p.igvTipo || 'gravado';
          const desc_ = p.descuento || 0;
          const base = cant * vu * (1 - desc_ / 100);
          const igv = igvT === 'gravado' ? base * 0.18 : 0;
          return {
            id: Date.now() + i,
            bienServicio: p.bienServicio || 'bien',
            cantidad: cant,
            unidad,
            codigo: p.codigo || p.CODIGO || '',
            descripcion: desc,
            valorUnitario: vu,
            descuento: desc_,
            igvTipo: igvT,
            igv,
            total: base + igv,
          };
        });
        setOriginalItems(loadedItems);
        setItems([]);
        setCapturedItems([]);
      }
    } else {
      setDocFound(false);
      setDocPreview(null);
      setOriginalItems([]);
      setItems([]);
      setCapturedItems([]);
    }
  };

  const handleCodigoBlur = (codigo) => {
    setItemCodigo(codigo);
    setCodigoFound(null);
    if (!codigo.trim()) return;
    const product = getProductos().find(p => p.CODIGO === codigo.trim());
    if (product) {
      setItemDescripcion(product.DESCRIPCION || '');
      setItemValorUnitario(product.VALOR_UNITARIO || 0);
      setItemUnidad(product.UNIDAD_MEDIDA || 'UNIDAD');
      setItemBienServicio(product.TIPO === 'SERVICIO' ? 'servicio' : 'bien');
      const igvType = (product.IGV_TYPE || '18').toUpperCase();
      setItemIgvTipo(igvType.includes('EXONERADO') || igvType === 'E' ? 'exonerado' : igvType.includes('INAFECTO') || igvType === 'I' ? 'inafecto' : 'gravado');
      setCodigoFound(true);
    } else {
      setCodigoFound(false);
    }
  };

  const calculateItemTotal = () => {
    const base = itemCantidad * itemValorUnitario * (1 - itemDescuento / 100);
    const igv = itemIgvTipo === 'gravado' ? base * 0.18 : 0;
    return base + igv;
  };

  const addItem = () => {
    const base = itemCantidad * itemValorUnitario * (1 - itemDescuento / 100);
    const igv = itemIgvTipo === 'gravado' ? base * 0.18 : 0;
    setItems(prev => [...prev, {
      id: Date.now(),
      bienServicio: itemBienServicio,
      cantidad: itemCantidad,
      unidad: itemUnidad,
      codigo: itemCodigo,
      descripcion: itemDescripcion,
      valorUnitario: itemValorUnitario,
      descuento: itemDescuento,
      igvTipo: itemIgvTipo,
      igv,
      total: base + igv,
    }]);
    setShowItemModal(false);
    resetItemModal();
  };

  const resetItemModal = () => {
    setItemBienServicio('bien'); setItemCantidad(1); setItemUnidad('UNIDAD');
    setItemCodigo(''); setItemDescripcion(''); setItemValorUnitario(0);
    setItemDescuento(0); setItemIgvTipo('gravado'); setCodigoFound(null);
  };

  const removeItem = (id) => setItems(prev => prev.filter(i => i.id !== id));

  // Capture modal functions
  const getCaptureLabel = () => {
    switch (tipoNota) {
      case '01': return 'Importe a Anular';
      case '02': return 'Importe a Anular';
      case '03': return 'Descripcion Corregida';
      case '04': return 'Monto del Descuento';
      case '05': return 'Monto del Descuento';
      case '06': return 'Monto a Devolver';
      case '07': return 'Monto a Devolver';
      case '08': return 'Monto de la Bonificacion';
      case '09': return 'Monto de la Disminucion';
      default: return 'Importe';
    }
  };

  const openCaptureModal = (item) => {
    setCaptureSource(item);
    setCapCantidad(item.cantidad);
    setCapUnidad(item.unidad);
    setCapDescripcion(item.descripcion);
    setCapMonto(0);
    setCapIsc(0);
    setShowCaptureModal(true);
  };

  const capIgv = () => (capMonto * capCantidad) * 0.18;
  const capImporteVenta = () => capMonto * capCantidad + capIsc + capIgv();

  const acceptCapture = () => {
    const igv = capIgv();
    const importeVenta = capImporteVenta();
    const newItem = {
      id: Date.now(),
      cantidad: capCantidad,
      unidad: capUnidad,
      codigo: captureSource?.codigo || '',
      descripcion: capDescripcion,
      valorUnitario: capMonto,
      isc: capIsc,
      igv,
      importeVenta,
      bienServicio: captureSource?.bienServicio || 'bien',
      igvTipo: 'gravado',
    };
    setCapturedItems(prev => {
      const existing = prev.findIndex(i => i.codigo === newItem.codigo && i.descripcion === newItem.descripcion);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = newItem;
        return updated;
      }
      return [...prev, newItem];
    });
    setShowCaptureModal(false);
  };

  const removeCapturedItem = (id) => setCapturedItems(prev => prev.filter(i => i.id !== id));

  const calculateTotals = () => {
    let opGravada = 0, opExonerada = 0, opInafecta = 0, igvTotal = 0, iscTotal = 0;
    // Use capturedItems if available, otherwise fallback to items
    const itemsToCalc = capturedItems.length > 0 ? capturedItems : items;
    itemsToCalc.forEach(item => {
      const base = item.cantidad * (item.valorUnitario || 0) * (1 - (item.descuento || 0) / 100);
      if (item.igvTipo === 'gravado' || !item.igvTipo) { opGravada += base; igvTotal += base * 0.18; }
      else if (item.igvTipo === 'exonerado') opExonerada += base;
      else opInafecta += base;
      iscTotal += item.isc || 0;
    });
    // For captured items, use their pre-calculated totals
    if (capturedItems.length > 0) {
      igvTotal = capturedItems.reduce((sum, item) => sum + (item.igv || 0), 0);
      iscTotal = capturedItems.reduce((sum, item) => sum + (item.isc || 0), 0);
      const importeTotal = capturedItems.reduce((sum, item) => sum + (item.importeVenta || 0), 0);
      return { opGravada, opExonerada, opInafecta, isc: iscTotal, igv: igvTotal, otrosCargos: 0, otrosTributos: 0, importeTotal };
    }
    const importeTotal = opGravada + opExonerada + opInafecta + igvTotal;
    return { opGravada, opExonerada, opInafecta, isc: iscTotal, igv: igvTotal, otrosCargos: 0, otrosTributos: 0, importeTotal };
  };

  const validateScreen1 = () => {
    if (!tipoNota) { alert('Seleccione el Tipo de Nota de Credito'); return false; }
    if (!docReferencia.trim()) { alert('Ingrese el numero de documento de referencia'); return false; }
    if (!motivo.trim()) { alert('Ingrese el motivo o sustento'); return false; }
    return true;
  };

  const validateScreen2 = () => {
    if (!clienteNombre.trim()) { alert('Ingrese el nombre del cliente'); return false; }
    if (capturedItems.length === 0 && items.length === 0) { alert('Debe agregar al menos un item'); return false; }
    return true;
  };

  const handleEmitir = () => {
    const totals = calculateTotals();
    const series = getSeries();
    const finalItems = capturedItems.length > 0 ? capturedItems : items;

    // Generate document number ONLY at emission time
    const existing = JSON.parse(sessionStorage.getItem('BD_NOTAS_CREDITO') || '[]');
    const nextNum = existing.length + 1;
    const numb = nextNum.toString().padStart(8, '0');
    setNoteNumber(numb);
    setNoteSeries(series);

    // Calculate total from multiple sources to ensure we have a valid value
    let totalValue = totals.importeTotal;
    if (!totalValue || totalValue === 0) {
      // Fallback: sum importeVenta from captured items
      totalValue = finalItems.reduce((sum, item) => sum + (item.importeVenta || item.total || 0), 0);
    }
    totalValue = parseFloat(totalValue) || 0;

    console.log('Saving NC:', { cliente: clienteNombre, total: totalValue, items: finalItems });

    // BUILD COMPLETE DOCUMENT OBJECT - single source of truth
    const notaCredito = {
      id: Date.now(),
      tipo: 'Nota de Credito',
      serie: series,
      numero: numb,
      cliente: clienteNombre,
      rucCliente: clienteDoc,
      fecha: today,
      total: totalValue,
      motivo: tipoNotaLabel,
      documentoReferencia: docReferencia,
      items: finalItems,
      series,
      number: numb,
      date: today,
      fechaEmision,
      tipoNota: tipoNotaLabel,
      docReferencia,
      clienteNombre,
      clienteDoc,
      tipoMoneda,
      importeTotal: totalValue,
      opGravada: totals.opGravada,
      opExonerada: totals.opExonerada,
      opInafecta: totals.opInafecta,
      igv: totals.igv,
      isc: totals.isc || 0,
      subtotal: totals.opGravada + totals.opExonerada + totals.opInafecta,
    };

    addCreditNote(notaCredito);
    // Save to sessionStorage
    existing.push(notaCredito);
    sessionStorage.setItem('BD_NOTAS_CREDITO', JSON.stringify(existing));

    // Set as SINGLE SOURCE OF TRUTH for Screen 4, PDF, and verification
    setDocumentoEmitido(notaCredito);
    setScreen(4);
  };

  const totals = calculateTotals();

  // PDF generator - captures Screen 4 exactly as rendered
  const downloadPDF = async () => {
    const element = document.getElementById('documento-emitido-container');
    if (!element) {
      console.error('Documento container not found');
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
      const series = getSeries();
      pdf.save(`NC_${documentoEmitido?.id || `${series}-${noteNumber || '00000000'}`}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const downloadXML = () => {
    const series = getSeries();
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<CreditNote xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2">
  <ID>${series}-${noteNumber || '00000000'}</ID>
  <IssueDate>${fechaEmision}</IssueDate>
  <DocumentCurrencyCode>${tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}</DocumentCurrencyCode>
  <DiscrepancyResponse>
    <ReferenceID>${docReferencia}</ReferenceID>
    <ResponseCode>${tipoNota}</ResponseCode>
    <Description>${motivo}</Description>
  </DiscrepancyResponse>
  <CustomerParty>
    <PartyName><Name>${clienteNombre}</Name></PartyName>
    <PartyIdentification><ID>${clienteDoc}</ID></PartyIdentification>
  </CustomerParty>
  <LegalMonetaryTotal>
    <TaxInclusiveAmount currencyID="${tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}">${totals.importeTotal.toFixed(2)}</TaxInclusiveAmount>
  </LegalMonetaryTotal>
</CreditNote>`;
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `NC_${series}-${noteNumber || '00000000'}.xml`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        <div className="bg-sunat-navy text-white px-4 py-2 text-sm font-medium">
          Nota de Credito Electronica
        </div>

        {/* SCREEN 1 */}
        {screen === 1 && (
          <div className="bg-white border mt-4">
            <div className="bg-sunat-navy text-white px-4 py-2 text-xs font-medium">
              Datos de la Nota de Credito
            </div>
            <table className="w-full text-xs border-collapse">
              <tbody>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2 w-[55%] align-middle font-medium">Fecha de Emision</td>
                  <td className="bg-white p-2">
                    <input type="date" value={fechaEmision} onChange={e => setFechaEmision(e.target.value)} className="border px-2 py-1" />
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2 font-medium">Tipo de Nota de Credito</td>
                  <td className="bg-white p-2">
                    <select value={tipoNota} onChange={e => setTipoNota(e.target.value)} className="border px-2 py-1 w-full max-w-sm">
                      {CREDIT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2 align-middle font-medium">
                    Numero de B/V respecto de la cual se emite la Nota de Credito
                  </td>
                  <td className="bg-white p-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={docReferencia}
                        onChange={e => { setDocReferencia(e.target.value); setDocFound(null); }}
                        placeholder="EB01-1 o F001-1"
                        className="border px-2 py-1 w-40"
                      />
                      <button
                        onClick={handleLookup}
                        className="bg-sunat-blue text-white px-3 py-1 text-xs flex items-center gap-1"
                      >
                        &#128269; Ver Boleta de Venta
                      </button>
                      {docFound === false && (
                        <span className="text-orange-500 text-[10px]">&#9888; Documento no encontrado — puede continuar manualmente</span>
                      )}
                      {docFound && docFound !== false && (
                        <span className="text-green-600 text-xs">&#10003; Documento encontrado</span>
                      )}
                    </div>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2 align-top font-medium">Motivo o sustento por el cual se emitira la Nota de Credito</td>
                  <td className="bg-white p-2">
                    <textarea
                      value={motivo}
                      onChange={e => setMotivo(e.target.value)}
                      className="border px-2 py-1 w-full"
                      rows={3}
                    />
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Info box */}
            <div className="mx-4 my-3 p-3 bg-blue-50 border border-blue-200 text-xs text-blue-800">
              <p className="mb-1">
                Este tipo de nota de credito electronica puede ser utilizada cuando se requiera anular una venta o transaccion comercial.
                Solo necesita ingresar el numero de Boleta de Venta electronica correspondiente y seguir las instrucciones que el sistema le indique.
              </p>
              <p>
                Recuerde que puede consultar sus boletas de venta y notas electronicas en la opcion de CONSULTA.
              </p>
            </div>

            <div className="flex justify-end gap-2 p-4 bg-sunat-lightGray">
              <button onClick={() => { if (validateScreen1()) setScreen(2); }} className="bg-sunat-navy text-white px-4 py-2 text-xs">
                &#9654; Continuar
              </button>
              <button onClick={() => navigate('/dashboard')} className="bg-gray-500 text-white px-4 py-2 text-xs">
                &#10006; Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Doc Preview Modal */}
        {showDocModal && docPreview && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[700px] max-h-[80vh] overflow-y-auto">
              <div className="bg-sunat-navy text-white px-4 py-2 flex justify-between items-center">
                <span className="font-medium text-sm">Vista Previa — {docReferencia.toUpperCase()}</span>
                <button onClick={() => setShowDocModal(false)} className="text-white text-lg leading-none">&#10006;</button>
              </div>
              <div className="p-4 text-xs space-y-2">
                <p><span className="font-medium">Cliente:</span> {docPreview.businessName || docPreview.customerName}</p>
                <p><span className="font-medium">Doc:</span> {docPreview.customerRuc || docPreview.customerDoc}</p>
                <p><span className="font-medium">Total:</span> S/ {formatCurrency(docPreview.total || 0)}</p>
                {docPreview.products && docPreview.products.length > 0 && (
                  <table className="w-full border-collapse mt-2">
                    <thead><tr className="bg-sunat-navy text-white">
                      <th className="p-1 border text-left">Cant.</th>
                      <th className="p-1 border text-left">Descripcion</th>
                      <th className="p-1 border text-right">Val. Unit.</th>
                    </tr></thead>
                    <tbody>{docPreview.products.map((p, i) => (
                      <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                        <td className="p-1 border">{p.quantity || p.cantidad || 1}</td>
                        <td className="p-1 border">{p.description || p.descripcion}</td>
                        <td className="p-1 border text-right">{formatCurrency(p.unitPrice || p.valorUnitario || 0)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                )}
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={() => setShowDocModal(false)} className="bg-sunat-navy text-white px-4 py-1 text-xs">Cerrar</button>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 2 */}
        {screen === 2 && (
          <div className="bg-white border mt-4">
            <div className="bg-sunat-navy text-white px-4 py-2 text-xs font-medium">
              Items de la Nota de Credito
            </div>

            {/* Header info */}
            <div className="p-3 border-b text-xs bg-sunat-lightGray grid grid-cols-2 gap-2">
              <div>
                <span className="font-medium">Bienvenido, {emisorNombre}</span>
                <span className="ml-2 text-gray-500">Domicilio: {emisorDireccion}</span>
              </div>
              <div></div>
              <div>
                <span className="font-medium">Tipo de Nota de Credito:</span> {tipoNotaLabel}
                <button onClick={handleLookup} className="ml-2 bg-sunat-blue text-white px-2 py-0.5 text-[10px]">&#128269; Ver</button>
              </div>
              <div>
                <span className="font-medium">Numero de Boleta/Factura:</span> {docReferencia}
              </div>
              <div className="col-span-2"><span className="font-medium">Motivo o sustento:</span> {motivo}</div>
            </div>

            {/* Client fields */}
            <div className="p-3 border-b text-xs grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Nombre del Cliente:</label>
                <input type="text" value={clienteNombre} onChange={e => setClienteNombre(e.target.value)} className="border px-2 py-1 w-full" />
              </div>
              <div>
                <label className="block font-medium mb-1">RUC/DNI del Cliente:</label>
                <input type="text" value={clienteDoc} onChange={e => setClienteDoc(e.target.value)} className="border px-2 py-1 w-full" />
              </div>
            </div>

            {/* Items section */}
            <div className="p-3 border-b">
              <p className="text-xs font-medium text-sunat-navy mb-2">Seleccione el item de la Boleta de Venta Electronica</p>
              {originalItems.length > 0 ? (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-sunat-navy text-white">
                      <th className="px-2 py-1 border w-12">Seleccion</th>
                      <th className="px-2 py-1 border">Bien/Servicio</th>
                      <th className="px-2 py-1 border">IGV</th>
                      <th className="px-2 py-1 border">Unidad Medida</th>
                      <th className="px-2 py-1 border w-16">Cantidad</th>
                      <th className="px-2 py-1 border">Codigo</th>
                      <th className="px-2 py-1 border">Descripcion</th>
                      <th className="px-2 py-1 border text-right">Valor Unitario</th>
                    </tr>
                  </thead>
                  <tbody>
                    {originalItems.map((item, idx) => {
                      const isSelected = capturedItems.some(c => c.codigo === item.codigo && c.descripcion === item.descripcion);
                      return (
                        <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                          <td className="px-2 py-1 border text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {
                                if (isSelected) {
                                  const toRemove = capturedItems.find(c => c.codigo === item.codigo && c.descripcion === item.descripcion);
                                  if (toRemove) removeCapturedItem(toRemove.id);
                                } else {
                                  openCaptureModal(item);
                                }
                              }}
                              className="w-4 h-4 cursor-pointer"
                            />
                          </td>
                          <td className="px-2 py-1 border">{item.bienServicio === 'servicio' ? 'Servicio' : 'Bien'}</td>
                          <td className="px-2 py-1 border">{item.igvTipo === 'exonerado' ? 'Exonerado' : item.igvTipo === 'inafecto' ? 'Inafecto' : 'Gravado'}</td>
                          <td className="px-2 py-1 border">{item.unidad}</td>
                          <td className="px-2 py-1 border text-right">{item.cantidad}</td>
                          <td className="px-2 py-1 border">{item.codigo}</td>
                          <td className="px-2 py-1 border">{item.descripcion}</td>
                          <td className="px-2 py-1 border text-right">{formatCurrency(item.valorUnitario)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="text-xs text-orange-600 py-2">
                  &#9888; No hay items del documento original. Ingrese el numero de boleta/factura para cargar items, o use el boton Adicionar.
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="p-4 flex justify-end">
              <div className="w-72 text-xs space-y-1 bg-sunat-lightGray p-3 border">
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
              </div>
            </div>

            <div className="flex justify-between p-4 bg-sunat-lightGray border-t">
              <button onClick={() => setScreen(1)} className="bg-gray-500 text-white px-4 py-2 text-xs">&#9664; Retroceder</button>
              <div className="flex gap-2">
                <button onClick={() => { if (validateScreen2()) setScreen(3); }} className="bg-sunat-navy text-white px-4 py-2 text-xs">&#9654; Continuar</button>
                <button onClick={() => navigate('/dashboard')} className="bg-red-600 text-white px-4 py-2 text-xs">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* Item Modal */}
        {showItemModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[560px] max-h-[90vh] overflow-y-auto">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Nuevo Item</div>
              <div className="p-4 space-y-3 text-xs">
                <div>
                  <label className="mr-4"><input type="radio" checked={itemBienServicio === 'bien'} onChange={() => setItemBienServicio('bien')} className="mr-1" />Bien</label>
                  <label><input type="radio" checked={itemBienServicio === 'servicio'} onChange={() => setItemBienServicio('servicio')} className="mr-1" />Servicio</label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block mb-1">Cantidad:</label><input type="number" min="1" value={itemCantidad} onChange={e => setItemCantidad(parseInt(e.target.value) || 1)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">Unidad de Medida:</label><select value={itemUnidad} onChange={e => setItemUnidad(e.target.value)} className="border px-2 py-1 w-full"><option>UNIDAD</option><option>KILOGRAMO</option><option>METRO</option><option>LITRO</option><option>SERVICIO</option></select></div>
                  <div>
                    <label className="block mb-1">Codigo:</label>
                    <div className="flex items-center gap-1">
                      <input type="text" value={itemCodigo} onChange={e => setItemCodigo(e.target.value)} onBlur={e => handleCodigoBlur(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleCodigoBlur(e.target.value); }}} className="border px-2 py-1 w-full" />
                      {codigoFound === true && <span className="text-green-600">&#10003;</span>}
                      {codigoFound === false && <span className="text-orange-500">&#9888;</span>}
                    </div>
                  </div>
                  <div><label className="block mb-1">IGV:</label>
                    <label className="mr-2"><input type="radio" checked={itemIgvTipo === 'gravado'} onChange={() => setItemIgvTipo('gravado')} className="mr-1" />Gravado</label>
                    <label className="mr-2"><input type="radio" checked={itemIgvTipo === 'exonerado'} onChange={() => setItemIgvTipo('exonerado')} className="mr-1" />Exonerado</label>
                    <label><input type="radio" checked={itemIgvTipo === 'inafecto'} onChange={() => setItemIgvTipo('inafecto')} className="mr-1" />Inafecto</label>
                  </div>
                  <div className="col-span-2"><label className="block mb-1">Descripcion:</label><textarea value={itemDescripcion} onChange={e => setItemDescripcion(e.target.value)} className="border px-2 py-1 w-full" rows={2} /></div>
                  <div><label className="block mb-1">Valor Unitario (*):</label><div className="flex items-center"><span className="mr-1">S/</span><input type="number" step="0.01" value={itemValorUnitario} onChange={e => setItemValorUnitario(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div></div>
                  <div><label className="block mb-1">Descuento:</label><div className="flex items-center"><input type="number" step="0.01" value={itemDescuento} onChange={e => setItemDescuento(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /><span className="ml-1">%</span></div></div>
                </div>
                <div className="bg-sunat-lightGray p-2"><span className="font-medium">Importe Total del Item:</span> <span className="font-bold">S/ {formatCurrency(calculateItemTotal())}</span></div>
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={addItem} disabled={!itemDescripcion.trim() || itemCantidad <= 0 || itemValorUnitario <= 0} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">&#10004; Aceptar</button>
                <button onClick={() => { setShowItemModal(false); resetItemModal(); }} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* Capture Modal */}
        {showCaptureModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[560px]">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">
                Captura NC — {tipoNotaLabel}
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1">Cantidad:</label>
                    <input type="number" min="0.01" step="0.01" value={capCantidad} onChange={e => setCapCantidad(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" />
                  </div>
                  <div>
                    <label className="block mb-1">Unidad de Medida:</label>
                    <select value={capUnidad} onChange={e => setCapUnidad(e.target.value)} className="border px-2 py-1 w-full">
                      <option>UNIDAD</option><option>KILOGRAMO</option><option>METRO</option><option>LITRO</option><option>SERVICIO</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block mb-1">Descripcion:</label>
                    <textarea value={capDescripcion} onChange={e => setCapDescripcion(e.target.value)} className="border px-2 py-1 w-full" rows={2} />
                  </div>
                  <div>
                    <label className="block mb-1">{getCaptureLabel()}:</label>
                    <div className="flex items-center"><span className="mr-1">S/</span><input type="number" step="0.01" value={capMonto} onChange={e => setCapMonto(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div>
                  </div>
                  <div>
                    <label className="block mb-1">ISC:</label>
                    <div className="flex items-center"><span className="mr-1">S/</span><input type="number" step="0.01" value={capIsc} onChange={e => setCapIsc(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div>
                  </div>
                  <div>
                    <label className="block mb-1">IGV (18%):</label>
                    <input type="text" value={`S/ ${formatCurrency(capIgv())}`} disabled className="border px-2 py-1 w-full bg-gray-100" />
                  </div>
                  <div>
                    <label className="block mb-1">Importe de Venta:</label>
                    <input type="text" value={`S/ ${formatCurrency(capImporteVenta())}`} disabled className="border px-2 py-1 w-full bg-gray-100" />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={acceptCapture} disabled={capMonto <= 0 || !capDescripcion.trim()} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">&#10004; Aceptar</button>
                <button onClick={() => setShowCaptureModal(false)} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 3: Preliminar */}
        {screen === 3 && (
          <div className="bg-white border mt-4">
            <h3 className="text-sm font-bold text-center py-3 border-b bg-sunat-lightGray">
              PRELIMINAR DE NOTA DE CREDITO ELECTRONICA
            </h3>

            {/* Info banner - number will be assigned at emission */}
            <div className="bg-yellow-50 border-b border-yellow-200 p-2 text-xs text-center text-yellow-800">
              Serie: {series} | Numero: (se asignara al emitir)
            </div>

            <div className="border-b">
              <div className="grid grid-cols-2">
                <div className="p-3 border-r">
                  <p className="font-bold text-sm">{emisorNombre}</p>
                  <p className="text-xs">{emisorDireccion}</p>
                </div>
                <div className="p-3 border-l-4 border-sunat-navy bg-sunat-lightGray text-center">
                  <p className="font-bold text-sunat-navy text-sm">NOTA DE CREDITO</p>
                  <p className="font-bold text-sunat-navy text-sm">ELECTRONICA</p>
                  <p className="text-xs mt-1">RUC: {emisorRuc}</p>
                </div>
              </div>
            </div>

            <div className="p-3 text-xs border-b">
              <p className="mb-1"><span className="font-medium">Fecha de Emision:</span> {formatDate(fechaEmision)}</p>
            </div>

            <div className="p-3 text-xs border-b grid grid-cols-2 gap-2">
              <div className="col-span-2 text-right font-bold mb-1">Documento que modifica</div>
              <div><span className="font-medium">Numero de Boleta/Factura:</span> {docReferencia}</div>
              <div><span className="font-medium">Senor(es):</span> {clienteNombre}</div>
              <div><span className="font-medium">RUC/DNI:</span> {clienteDoc}</div>
              <div><span className="font-medium">Tipo de Moneda:</span> {tipoMoneda}</div>
              <div className="col-span-2"><span className="font-medium">Motivo o Sustento:</span> {tipoNotaLabel} — {motivo}</div>
            </div>

            <div className="overflow-x-auto border-b">
              <table className="w-full text-xs">
                <thead className="bg-sunat-navy text-white">
                  <tr>
                    <th className="px-2 py-1 text-left">Cantidad</th>
                    <th className="px-2 py-1 text-left">Unidad Medida</th>
                    <th className="px-2 py-1 text-left">Descripcion</th>
                    <th className="px-2 py-1 text-right">Valor Unitario(*)</th>
                    <th className="px-2 py-1 text-right">Importe de Venta(**)</th>
                  </tr>
                </thead>
                <tbody>
                  {(capturedItems.length > 0 ? capturedItems : items).map((item, idx) => {
                    const base = item.cantidad * (item.valorUnitario || 0) * (1 - (item.descuento || 0) / 100);
                    const igv = item.igvTipo === 'gravado' || !item.igvTipo ? base * 0.18 : 0;
                    return (
                      <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                        <td className="px-2 py-1 text-right">{Number(item.cantidad).toFixed(2)}</td>
                        <td className="px-2 py-1">{item.unidad}</td>
                        <td className="px-2 py-1">{item.descripcion}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.valorUnitario || 0)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.importeVenta || base + igv)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 flex justify-end">
              <div className="w-72 text-xs space-y-1">
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
              </div>
            </div>

            <div className="p-4 border-t text-xs">
              <p className="font-medium">SON: {numberToWords(totals.importeTotal)} SOLES</p>
            </div>

            <div className="p-4 border-t grid grid-cols-2 gap-8 text-xs">
              <div>
                <p>(*) Sin impuestos.</p>
                <p>(**) Incluye impuestos.</p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between"><span>Op. Gravada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opGravada)}</span></div>
                <div className="flex justify-between"><span>Op. Exonerada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opExonerada)}</span></div>
                <div className="flex justify-between"><span>Op. Inafecta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opInafecta)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.igv)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
              </div>
            </div>

            <div className="flex justify-center gap-4 p-4 border-t bg-sunat-lightGray">
              <button onClick={() => setScreen(2)} className="bg-gray-500 text-white px-4 py-2 text-xs">&#9664; Retroceder</button>
              <button onClick={handleEmitir} className="bg-sunat-navy text-white px-4 py-2 text-xs">&#128190; Emitir</button>
              <button onClick={() => navigate('/dashboard')} className="bg-red-600 text-white px-4 py-2 text-xs">&#10006; Cerrar</button>
            </div>
          </div>
        )}

        {/* SCREEN 4: Emitted */}
        {screen === 4 && (
          <div id="documento-emitido-container" className="bg-white border mt-4">
            <h3 className="text-sm font-bold text-center py-3 border-b bg-green-100">
              NOTA DE CREDITO ELECTRONICA EMITIDA
            </h3>

            <div className="border-b">
              <div className="grid grid-cols-2">
                <div className="p-3 border-r">
                  <p className="font-bold text-sm">{emisorNombre}</p>
                  <p className="text-xs">{emisorDireccion}</p>
                </div>
                <div className="p-3 border-l-4 border-sunat-navy bg-sunat-lightGray text-center">
                  <p className="font-bold text-sunat-navy text-sm">NOTA DE CREDITO</p>
                  <p className="font-bold text-sunat-navy text-sm">ELECTRONICA</p>
                  <p className="text-xs mt-1">RUC: {emisorRuc}</p>
                <p className="font-bold text-sunat-navy text-base mt-2">{getCorrelativo(documentoEmitido)}</p>
                </div>
              </div>
            </div>

            <div className="p-3 text-xs border-b">
              <p><span className="font-medium">Fecha de Emision:</span> {formatDate(documentoEmitido?.fechaEmision)}</p>
            </div>

            <div className="p-3 text-xs border-b grid grid-cols-2 gap-2">
              <div className="col-span-2 text-right font-bold mb-1">Documento que modifica</div>
              <div><span className="font-medium">Numero de Boleta/Factura:</span> {documentoEmitido?.docReferencia}</div>
              <div><span className="font-medium">Senor(es):</span> {documentoEmitido?.clienteNombre}</div>
              <div><span className="font-medium">RUC/DNI:</span> {documentoEmitido?.clienteDoc}</div>
              <div><span className="font-medium">Tipo de Moneda:</span> {documentoEmitido?.tipoMoneda}</div>
              <div className="col-span-2"><span className="font-medium">Motivo o Sustento:</span> {documentoEmitido?.tipoNota} — {documentoEmitido?.motivo}</div>
            </div>

            <div className="overflow-x-auto border-b">
              <table className="w-full text-xs">
                <thead className="bg-sunat-navy text-white">
                  <tr>
                    <th className="px-2 py-1 text-left">Cantidad</th>
                    <th className="px-2 py-1 text-left">Unidad Medida</th>
                    <th className="px-2 py-1 text-left">Descripcion</th>
                    <th className="px-2 py-1 text-right">Valor Unitario(*)</th>
                    <th className="px-2 py-1 text-right">Importe de Venta(**)</th>
                  </tr>
                </thead>
                <tbody>
                  {(documentoEmitido?.items || []).map((item, idx) => {
                    const base = item.cantidad * (item.valorUnitario || 0) * (1 - (item.descuento || 0) / 100);
                    const igv = item.igvTipo === 'gravado' || !item.igvTipo ? base * 0.18 : 0;
                    return (
                      <tr key={item.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                        <td className="px-2 py-1 text-right">{Number(item.cantidad).toFixed(2)}</td>
                        <td className="px-2 py-1">{item.unidad}</td>
                        <td className="px-2 py-1">{item.descripcion}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.valorUnitario || 0)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.importeVenta || base + igv)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-4 flex justify-end">
              <div className="w-72 text-xs space-y-1">
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(documentoEmitido?.importeTotal || 0)}</span></div>
              </div>
            </div>

            <div className="p-4 border-t text-xs">
              <p className="font-medium">SON: {numberToWords(documentoEmitido?.importeTotal || 0)} SOLES</p>
            </div>

            <div className="p-4 border-t grid grid-cols-2 gap-8 text-xs">
              <div>
                <p>(*) Sin impuestos.</p>
                <p>(**) Incluye impuestos.</p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between"><span>Op. Gravada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.opGravada || 0)}</span></div>
                <div className="flex justify-between"><span>Op. Exonerada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.opExonerada || 0)}</span></div>
                <div className="flex justify-between"><span>Op. Inafecta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.opInafecta || 0)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.igv || 0)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(documentoEmitido?.importeTotal || 0)}</span></div>
              </div>
            </div>

            <div className="p-4 border-t flex justify-center gap-4">
              <button onClick={downloadPDF} className="bg-red-600 text-white px-4 py-2 text-xs">&#11015; Descargar PDF</button>
              <button onClick={downloadXML} className="bg-green-700 text-white px-4 py-2 text-xs">&#11015; Descargar XML</button>
              <button onClick={() => window.print()} className="bg-gray-600 text-white px-4 py-2 text-xs">&#128424; Imprimir</button>
              <button onClick={() => navigate('/dashboard')} className="bg-red-700 text-white px-4 py-2 text-xs">&#10006; Cerrar</button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default CreditNotePage;
