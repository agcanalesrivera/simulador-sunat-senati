import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSunat } from '../context/SunatContext';
import Layout from '../components/Layout';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { getClientesPersonas, getProductos } from '../utils/simulatorData';

const DOC_TYPES = ['DNI', 'Carnet de Extranjeria', 'Pasaporte', 'Sin documento'];

function ReceiptPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addReceipt, receipts, empresaActual, user } = useSunat();

  // Get emisor data from empresaActual or user context
  const emisorNombre = empresaActual?.RAZON_SOCIAL || user?.companyName || 'EMPRESA';
  const emisorRuc = empresaActual?.RUC || user?.ruc || '';
  const emisorDireccion = empresaActual?.DIRECCION || user?.address || '';

  const [screen, setScreen] = useState(1);

  // Document ID is generated ONLY at emission, not during form entry
  const [boletaId, setBoletaId] = useState(null);
  const boletaSerie = 'EB01';
  const boletaNumero = boletaId ? boletaId.split('-')[1] : null;

  // SINGLE SOURCE OF TRUTH: documentoEmitido state for Screen 4, PDF, and verification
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
  const [tipoTransaccion, setTipoTransaccion] = useState('contado');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [exportacion, setExportacion] = useState('no');
  const [detalleBoleta, setDetalleBoleta] = useState('no');
  const [docTipo, setDocTipo] = useState('DNI');
  const [clienteDoc, setClienteDoc] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [docFound, setDocFound] = useState(null);
  const [pagoAnticipado, setPagoAnticipado] = useState('no');
  const [emisorItinerante, setEmisorItinerante] = useState('no');
  const [establecimientoEmisor, setEstablecimientoEmisor] = useState('si');
  const [direccionEntrega, setDireccionEntrega] = useState('');
  const [ventaCombustible, setVentaCombustible] = useState('no');
  const [tipoMoneda, setTipoMoneda] = useState('SOLES');
  const [descuentos, setDescuentos] = useState('no');
  const [isc, setIsc] = useState('no');
  const [operacionesGratuitas, setOperacionesGratuitas] = useState('no');
  const [cargosTributos, setCargosTributos] = useState('no');

  // Screen 2 state
  const [fechaEmision, setFechaEmision] = useState(new Date().toISOString().split('T')[0]);
  const [items, setItems] = useState([]);
  const [showItemModal, setShowItemModal] = useState(false);
  const [observaciones, setObservaciones] = useState('');

  // Item modal state
  const [itemBienServicio, setItemBienServicio] = useState('bien');
  const [itemCantidad, setItemCantidad] = useState(1);
  const [itemUnidad, setItemUnidad] = useState('UNIDAD');
  const [itemCodigo, setItemCodigo] = useState('');
  const [itemDescripcion, setItemDescripcion] = useState('');
  const [itemDescuentoBolsas, setItemDescuentoBolsas] = useState('no');
  const [itemValorUnitario, setItemValorUnitario] = useState(0);
  const [itemDescuento, setItemDescuento] = useState(0);
  const [itemIscValor, setItemIscValor] = useState(0);
  const [itemIgvTipo, setItemIgvTipo] = useState('gravado');
  const [itemIcbper, setItemIcbper] = useState(0);
  const [codigoFound, setCodigoFound] = useState(null);

  const boletaNumber = boletaNumero || '00000000';
  const today = new Date().toLocaleDateString('es-PE');
  const currentDate = new Date().toISOString().split('T')[0];

  const formatCurrency = (value) => {
    if (value === undefined || value === null) return '0.00';
    return value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  };

  // Auto-fill client data when document number is entered (from CLIENTES_PERSONAS)
  const handleDocChange = (doc) => {
    setClienteDoc(doc);
    setDocFound(null);
    if (docTipo === 'DNI' && doc.length === 8) {
      const clientesPersonas = getClientesPersonas();
      const client = clientesPersonas.find(c => c.DNI === doc.trim());
      if (client) {
        setClienteNombre(client.NOMBRES_COMPLETOS || '');
        setDocFound(true);
      } else {
        setDocFound(false);
      }
    }
  };

  const handleDocTipoChange = (tipo) => {
    setDocTipo(tipo);
    setDocFound(null);
    setClienteDoc('');
    if (tipo === 'Sin documento') {
      setClienteNombre('');
    }
  };

  // Auto-fill product data when code is entered
  const handleCodigoBlur = (codigo) => {
    setItemCodigo(codigo);
    setCodigoFound(null);
    if (codigo && codigo.trim()) {
      const productos = getProductos();
      const product = productos.find(p => p.CODIGO === codigo.trim());
      if (product) {
        setItemDescripcion(product.DESCRIPCION || '');
        setItemValorUnitario(product.VALOR_UNITARIO || 0);
        setItemUnidad(product.UNIDAD_MEDIDA || 'UNIDAD');
        if (product.TIPO === 'SERVICIO') {
          setItemBienServicio('servicio');
        } else {
          setItemBienServicio('bien');
        }
        const igvType = (product.IGV_TYPE || '18').toUpperCase();
        if (igvType.includes('EXONERADO') || igvType === 'E') {
          setItemIgvTipo('exonerado');
        } else if (igvType.includes('INAFECTO') || igvType === 'I') {
          setItemIgvTipo('inafecto');
        } else {
          setItemIgvTipo('gravado');
        }
        setCodigoFound(true);
      } else {
        setCodigoFound(false);
      }
    }
  };

  // Calculate item totals
  const calculateItemTotal = () => {
    const valorVenta = itemCantidad * itemValorUnitario;
    const descuentoMonto = valorVenta * (itemDescuento / 100);
    const igv = itemIgvTipo === 'gravado' ? (valorVenta - descuentoMonto) * 0.18 : 0;
    const impuestoIcbper = itemIcbper * itemCantidad;
    return valorVenta - descuentoMonto + igv + itemIscValor + impuestoIcbper;
  };

  // Calculate document totals
  const calculateTotals = () => {
    let opGravada = 0;
    let opExonerada = 0;
    let opInafecta = 0;
    let iscTotal = 0;
    let igvTotal = 0;
    let icbperTotal = 0;

    items.forEach(item => {
      const valorVenta = item.cantidad * item.valorUnitario;
      const descuentoMonto = valorVenta * (item.descuento / 100);
      const base = valorVenta - descuentoMonto;
      if (item.igvTipo === 'gravado') {
        opGravada += base;
        igvTotal += base * 0.18;
      } else if (item.igvTipo === 'exonerado') {
        opExonerada += base;
      } else if (item.igvTipo === 'inafecto') {
        opInafecta += base;
      }
      iscTotal += item.iscValor || 0;
      icbperTotal += item.impuestoIcbper || 0;
    });

    const otrosCargos = 0;
    const otrosTributos = 0;
    const montoRedondeo = 0;
    const importeTotal = opGravada + opExonerada + opInafecta + iscTotal + igvTotal + icbperTotal + otrosCargos + otrosTributos + montoRedondeo;

    return {
      opGravada,
      opExonerada,
      opInafecta,
      isc: iscTotal,
      igv: igvTotal,
      icbper: icbperTotal,
      otrosCargos,
      otrosTributos,
      montoRedondeo,
      importeTotal
    };
  };

  const addItem = () => {
    const valorVenta = itemCantidad * itemValorUnitario;
    const descuentoMonto = valorVenta * (itemDescuento / 100);
    const igv = itemIgvTipo === 'gravado' ? (valorVenta - descuentoMonto) * 0.18 : 0;
    const impuestoIcbper = itemIcbper * itemCantidad;

    const newItem = {
      id: Date.now(),
      bienServicio: itemBienServicio,
      cantidad: itemCantidad,
      unidad: itemUnidad,
      codigo: itemCodigo,
      descripcion: itemDescripcion,
      descuentoBolsas: itemDescuentoBolsas,
      valorUnitario: itemValorUnitario,
      descuento: itemDescuento,
      iscValor: itemIscValor,
      igvTipo: itemIgvTipo,
      igv: igv,
      icbper: itemIcbper,
      impuestoIcbper: impuestoIcbper,
      total: calculateItemTotal()
    };

    setItems([...items, newItem]);
    setShowItemModal(false);
    resetItemModal();
  };

  const resetItemModal = () => {
    setItemBienServicio('bien');
    setItemCantidad(1);
    setItemUnidad('UNIDAD');
    setItemCodigo('');
    setItemDescripcion('');
    setItemDescuentoBolsas('no');
    setItemValorUnitario(0);
    setItemDescuento(0);
    setItemIscValor(0);
    setItemIgvTipo('gravado');
    setItemIcbper(0);
    setCodigoFound(null);
  };

  const removeItem = (id) => {
    setItems(items.filter(item => item.id !== id));
  };

  const validateScreen1 = () => {
    if (docTipo !== 'Sin documento') {
      if (!clienteDoc.trim()) {
        alert('Ingrese el numero de documento del cliente');
        return false;
      }
      if (docTipo === 'DNI' && clienteDoc.length !== 8) {
        alert('El DNI debe tener 8 digitos');
        return false;
      }
    }
    if (!clienteNombre.trim()) {
      alert('Ingrese el nombre o razon social del cliente');
      return false;
    }
    if (tipoTransaccion === 'credito' && !fechaVencimiento) {
      alert('La fecha de vencimiento es obligatoria para pago al credito');
      return false;
    }
    return true;
  };

  const validateScreen2 = () => {
    if (items.length === 0) {
      alert('Debe agregar al menos un item a la boleta');
      return false;
    }
    return true;
  };

  const handleEmitir = () => {
    const totals = calculateTotals();
    // Generate document ID ONLY at emission time
    const existing = JSON.parse(sessionStorage.getItem('BD_BOLETAS') || '[]');
    const nextNum = existing.length + 1;
    const newId = `${boletaSerie}-${String(nextNum).padStart(8, '0')}`;
    const newNumero = String(nextNum).padStart(8, '0');

    setBoletaId(newId);

    const condicionPago = tipoTransaccion === 'credito' ? 'Credito' : 'Contado';
    const formatDateVenc = fechaVencimiento ? fechaVencimiento.split('-').reverse().join('/') : '';
    const fechaEmisionFormatted = fechaEmision ? fechaEmision.split('-').reverse().join('/') : today;

    // BUILD COMPLETE DOCUMENT OBJECT - single source of truth
    const receipt = {
      id: newId,
      serie: boletaSerie,
      numero: newNumero,
      series: boletaSerie,
      number: newNumero,
      tipo: 'Boleta',
      date: today,
      fecha: today,
      fechaEmision: fechaEmisionFormatted,
      // Cliente
      customerDoc: clienteDoc,
      customerDocType: docTipo,
      customerName: clienteNombre,
      cliente: clienteNombre,
      // Items - COMPLETE array with ALL fields
      products: items.map(item => ({
        quantity: item.cantidad,
        cantidad: item.cantidad,
        description: item.descripcion,
        descripcion: item.descripcion,
        unitPrice: item.valorUnitario,
        valorUnitario: item.valorUnitario,
        unit: item.unidad,
        unidadMedida: item.unidad,
        codigo: item.codigo,
        igvTipo: item.igvTipo,
        descuento: item.descuento,
        iscValor: item.iscValor || 0,
        impuestoIcbper: item.impuestoIcbper || 0,
      })),
      items: items,
      // Totals - calculated ONCE here
      opGravada: totals.opGravada,
      opExonerada: totals.opExonerada,
      opInafecta: totals.opInafecta,
      isc: totals.isc,
      igv: totals.igv,
      icbper: totals.icbper,
      subtotal: totals.opGravada + totals.opExonerada + totals.opInafecta,
      total: totals.importeTotal,
      importeTotal: totals.importeTotal,
      totalEnLetras: numberToWords(totals.importeTotal),
      // Payment
      tipoMoneda,
      condicionPago,
      tipoTransaccion,
      fechaVencimiento: formatDateVenc,
      // Extra
      observaciones: observaciones || '',
      exportacion,
      pagoAnticipado,
      emisorItinerante,
      tipoDoc: '03',
    };

    // Persist to sessionStorage so other pages (Documents, Guia de Remision) can find it
    existing.push(receipt);
    sessionStorage.setItem('BD_BOLETAS', JSON.stringify(existing));

    // Set as SINGLE SOURCE OF TRUTH for Screen 4, PDF, and verification
    setDocumentoEmitido(receipt);

    addReceipt(receipt);
    setScreen(4);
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
      pdf.save(`Boleta_${documentoEmitido?.id || 'documento'}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const downloadXML = () => {
    const totals = calculateTotals();
    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <ID>EB01-${boletaNumber}</ID>
  <IssueDate>${currentDate}</IssueDate>
  <CurrencyCode>${tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}</CurrencyCode>
  <SupplierParty>
    <PartyIdentification>
      <ID>${emisorRuc}</ID>
    </PartyIdentification>
    <PartyName>
      <Name>${emisorNombre}</Name>
    </PartyName>
  </SupplierParty>
  <CustomerParty>
    <PartyIdentification>
      <ID>${clienteDoc}</ID>
    </PartyIdentification>
    <PartyName>
      <Name>${clienteNombre}</Name>
    </PartyName>
  </CustomerParty>
  <LegalMonetaryTotal>
    <LineExtensionAmount currencyID="${tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}">${totals.opGravada.toFixed(2)}</LineExtensionAmount>
    <TaxInclusiveAmount currencyID="${tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}">${totals.importeTotal.toFixed(2)}</TaxInclusiveAmount>
  </LegalMonetaryTotal>
</Invoice>`;

    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Boleta_EB01-${boletaNumber}.xml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printDocument = () => {
    window.print();
  };

  const totals = calculateTotals();

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        <div className="bg-sunat-navy text-white px-4 py-2 text-sm font-medium">
          Boleta de Venta Electronica
        </div>

        {/* SCREEN 1: Transaction Data */}
        {screen === 1 && (
          <div className="bg-white border mt-4">
            <table className="w-full text-xs border-collapse">
              <tbody>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2 w-[65%] align-middle">
                    <span className="font-medium">Indique el Tipo de Transaccion</span>
                  </td>
                  <td className="bg-white p-2">
                    <label className="mr-4">
                      <input type="radio" name="tipoTransaccion" checked={tipoTransaccion === 'contado'} onChange={() => setTipoTransaccion('contado')} className="mr-1" />
                      Al Contado
                    </label>
                    <label>
                      <input type="radio" name="tipoTransaccion" checked={tipoTransaccion === 'credito'} onChange={() => setTipoTransaccion('credito')} className="mr-1" />
                      Al Credito
                    </label>
                  </td>
                </tr>
                {tipoTransaccion === 'credito' && (
                  <tr className="border-b bg-yellow-50">
                    <td className="bg-[#C6D9F1] p-2">
                      <span className="font-medium">Fecha de Vencimiento *</span>
                    </td>
                    <td className="bg-white p-2">
                      <input
                        type="date"
                        value={fechaVencimiento}
                        onChange={(e) => setFechaVencimiento(e.target.value)}
                        className="border px-2 py-1"
                        min={new Date().toISOString().split('T')[0]}
                      />
                      {!fechaVencimiento && <span className="text-orange-500 text-[10px] ml-2">Requerido para pago al credito</span>}
                    </td>
                  </tr>
                )}
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si es una Boleta de Venta de Exportacion</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="exportacion" checked={exportacion === 'si'} onChange={() => setExportacion('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="exportacion" checked={exportacion === 'no'} onChange={() => setExportacion('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Detalle de la Boleta de Venta</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="detalleBoleta" checked={detalleBoleta === 'si'} onChange={() => setDetalleBoleta('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="detalleBoleta" checked={detalleBoleta === 'no'} onChange={() => setDetalleBoleta('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2 align-middle">Consigne el Numero de documento del Cliente</td>
                  <td className="bg-white p-2">
                    <div className="flex items-center gap-2 mb-1">
                      <select
                        value={docTipo}
                        onChange={(e) => handleDocTipoChange(e.target.value)}
                        className="border px-2 py-1"
                      >
                        {DOC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <input
                        type="text"
                        value={clienteDoc}
                        onChange={(e) => handleDocChange(e.target.value)}
                        maxLength={docTipo === 'DNI' ? 8 : 20}
                        disabled={docTipo === 'Sin documento'}
                        className="border px-2 py-1 w-40"
                        placeholder={docTipo === 'DNI' ? 'xxxxxxxx' : 'Numero doc.'}
                      />
                      {docFound === true && <span className="text-green-600 text-sm">&#10003;</span>}
                      {docFound === false && <span className="text-orange-500 text-[10px]">&#9888; No encontrado</span>}
                    </div>
                    <div>
                      <input
                        type="text"
                        value={clienteNombre}
                        onChange={(e) => setClienteNombre(e.target.value)}
                        className="border px-2 py-1 w-full"
                        placeholder="Nombre / Razon Social"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Boleta se emite por un Pago Anticipado</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="pagoAnticipado" checked={pagoAnticipado === 'si'} onChange={() => setPagoAnticipado('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="pagoAnticipado" checked={pagoAnticipado === 'no'} onChange={() => setPagoAnticipado('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Boleta la emite un Emisor Itinerante</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="emisorItinerante" checked={emisorItinerante === 'si'} onChange={() => setEmisorItinerante('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="emisorItinerante" checked={emisorItinerante === 'no'} onChange={() => setEmisorItinerante('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique el Establecimiento del Emisor</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="establecimientoEmisor" checked={establecimientoEmisor === 'si'} onChange={() => setEstablecimientoEmisor('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="establecimientoEmisor" checked={establecimientoEmisor === 'no'} onChange={() => setEstablecimientoEmisor('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Consigne la direccion donde entregue el bien o preste el servicio</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="direccionEntregaOpt" checked={direccionEntrega !== ''} onChange={() => setDireccionEntrega(' ')} className="mr-1" />Si</label>
                    <label><input type="radio" name="direccionEntregaOpt" checked={direccionEntrega === ''} onChange={() => setDireccionEntrega('')} className="mr-1" />No</label>
                    {direccionEntrega !== '' && (
                      <input
                        type="text"
                        value={direccionEntrega.trim() === ' ' ? '' : direccionEntrega}
                        onChange={(e) => setDireccionEntrega(e.target.value)}
                        className="border px-2 py-1 w-full mt-1"
                        placeholder="Direccion de entrega"
                      />
                    )}
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Boleta se emite por venta de combustible</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="ventaCombustible" checked={ventaCombustible === 'si'} onChange={() => setVentaCombustible('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="ventaCombustible" checked={ventaCombustible === 'no'} onChange={() => setVentaCombustible('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique el Tipo de Moneda</td>
                  <td className="bg-white p-2">
                    <select value={tipoMoneda} onChange={(e) => setTipoMoneda(e.target.value)} className="border px-2 py-1">
                      <option value="SOLES">SOLES</option>
                      <option value="DOLARES">DOLARES AMERICANOS</option>
                    </select>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Boleta tiene Descuentos o Deduce Anticipos</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="descuentos" checked={descuentos === 'si'} onChange={() => setDescuentos('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="descuentos" checked={descuentos === 'no'} onChange={() => setDescuentos('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Boleta tiene ISC</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="isc" checked={isc === 'si'} onChange={() => setIsc('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="isc" checked={isc === 'no'} onChange={() => setIsc('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Boleta tiene Operaciones Gratuitas</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="operacionesGratuitas" checked={operacionesGratuitas === 'si'} onChange={() => setOperacionesGratuitas('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="operacionesGratuitas" checked={operacionesGratuitas === 'no'} onChange={() => setOperacionesGratuitas('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr>
                  <td className="bg-[#C6D9F1] p-2">Indique si la Boleta tiene Cargos u Otros Tributos</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="cargosTributos" checked={cargosTributos === 'si'} onChange={() => setCargosTributos('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="cargosTributos" checked={cargosTributos === 'no'} onChange={() => setCargosTributos('no')} className="mr-1" />No</label>
                  </td>
                </tr>
              </tbody>
            </table>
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

        {/* SCREEN 2: Item Detail */}
        {screen === 2 && (
          <div className="bg-white border mt-4">
            <div className="bg-sunat-navy text-white px-4 py-2 text-xs font-medium">
              Detalle de la Boleta de Venta
            </div>

            {/* Client info row */}
            <div className="p-4 border-b grid grid-cols-2 gap-x-8 gap-y-2 text-xs bg-sunat-lightGray">
              <div>
                <span className="font-medium">Nombre del Cliente:</span>
                <input
                  type="text"
                  value={clienteNombre}
                  onChange={(e) => setClienteNombre(e.target.value)}
                  className="border px-2 py-1 ml-2 flex-1"
                />
              </div>
              <div>
                <span className="font-medium">Tipo Moneda:</span> {tipoMoneda}
              </div>
              <div>
                <span className="font-medium">Fecha de Emision:</span>
                <input
                  type="date"
                  value={fechaEmision}
                  onChange={(e) => setFechaEmision(e.target.value)}
                  className="border px-2 py-1 ml-2"
                />
              </div>
            </div>

            {/* Action buttons */}
            <div className="p-2 flex gap-2 items-center">
              <button
                onClick={() => setShowItemModal(true)}
                className="bg-green-600 text-white px-3 py-1 text-xs"
              >
                &#10010; Adicionar
              </button>
              <span className="text-xs text-gray-500">Adicionar Items a la Boleta</span>
            </div>

            {/* Items table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-sunat-navy text-white">
                    <th className="px-2 py-1 border w-8"></th>
                    <th className="px-2 py-1 border">Bien/Servicio</th>
                    <th className="px-2 py-1 border">Gravado/Exonerado/Inafecto</th>
                    <th className="px-2 py-1 border w-24">Unidad Medida</th>
                    <th className="px-2 py-1 border w-20">Cantidad</th>
                    <th className="px-2 py-1 border">Codigo</th>
                    <th className="px-2 py-1 border">Descripcion</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                      <td className="px-2 py-1 border text-center">
                        <button onClick={() => removeItem(item.id)} className="text-red-600">X</button>
                      </td>
                      <td className="px-2 py-1 border">{item.bienServicio === 'bien' ? 'Bien' : 'Servicio'}</td>
                      <td className="px-2 py-1 border">{item.igvTipo === 'exonerado' ? 'Exonerado' : item.igvTipo === 'inafecto' ? 'Inafecto' : 'Gravado'}</td>
                      <td className="px-2 py-1 border">{item.unidad}</td>
                      <td className="px-2 py-1 border text-right">{item.cantidad}</td>
                      <td className="px-2 py-1 border">{item.codigo}</td>
                      <td className="px-2 py-1 border">{item.descripcion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals panel */}
            <div className="p-4 flex gap-4">
              <div className="flex-1">
                <div className="text-xs space-y-1 bg-sunat-lightGray p-3 border inline-block w-64">
                  <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                  <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(0)}</span></div>
                  <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.icbper)}</span></div>
                  <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
                </div>
                <p className="text-[10px] text-gray-500 mt-1">(*) Sin impuestos</p>
                <p className="text-[10px] text-gray-500">(**) Incluye impuestos, de ser Op. Gravada</p>
              </div>
              <div className="w-72 text-xs space-y-1 bg-sunat-lightGray p-3 border">
                <div className="flex justify-between"><span>Op. Gravada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opGravada)}</span></div>
                <div className="flex justify-between"><span>Op. Exonerada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opExonerada)}</span></div>
                <div className="flex justify-between"><span>Op. Inafecta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opInafecta)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.isc)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.igv)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.icbper)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosCargos)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosTributos)}</span></div>
                <div className="flex justify-between"><span>Monto Redondeo:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.montoRedondeo)}</span></div>
              </div>
            </div>

            {/* Additional info section */}
            <details className="border-t">
              <summary className="px-4 py-2 cursor-pointer text-xs font-medium text-sunat-navy">INFORMACION ADICIONAL</summary>
              <div className="p-4 space-y-2 text-xs">
                <div className="flex items-center">
                  <span className="w-96">Consigne las observaciones de la Boleta:</span>
                  <input
                    type="text"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    className="border px-2 py-1 flex-1"
                  />
                </div>
              </div>
            </details>

            {/* Bottom buttons */}
            <div className="flex justify-between p-4 bg-sunat-lightGray border-t">
              <button onClick={() => setScreen(1)} className="bg-gray-500 text-white px-4 py-2 text-xs">
                &#9664; Retroceder
              </button>
              <div className="flex gap-2">
                <button onClick={() => { if (validateScreen2()) setScreen(3); }} className="bg-sunat-navy text-white px-4 py-2 text-xs">
                  &#9654; Continuar
                </button>
                <button onClick={() => navigate('/dashboard')} className="bg-red-600 text-white px-4 py-2 text-xs">
                  &#10006; Cancelar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Item Modal */}
        {showItemModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[600px] max-h-[90vh] overflow-y-auto">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Nuevo Item</div>
              <div className="p-4 space-y-3 text-xs">
                <div>
                  <label className="mr-4"><input type="radio" name="bienServicio" checked={itemBienServicio === 'bien'} onChange={() => setItemBienServicio('bien')} className="mr-1" />Bien</label>
                  <label><input type="radio" name="bienServicio" checked={itemBienServicio === 'servicio'} onChange={() => setItemBienServicio('servicio')} className="mr-1" />Servicio</label>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block mb-1">Cantidad:</label><input type="number" min="1" value={itemCantidad} onChange={(e) => setItemCantidad(parseInt(e.target.value) || 1)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">Unidad de Medida:</label><select value={itemUnidad} onChange={(e) => setItemUnidad(e.target.value)} className="border px-2 py-1 w-full"><option>UNIDAD</option><option>KILOGRAMO</option><option>METRO</option><option>LITRO</option><option>SERVICIO</option></select></div>
                  <div>
                    <label className="block mb-1">Codigo:</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={itemCodigo}
                        onChange={(e) => setItemCodigo(e.target.value)}
                        onBlur={(e) => handleCodigoBlur(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCodigoBlur(e.target.value); }}}
                        className="border px-2 py-1 w-full"
                      />
                      {codigoFound === true && <span className="text-green-600 text-sm">&#10003;</span>}
                      {codigoFound === false && <span className="text-orange-500 text-xs" title="Codigo no encontrado">&#9888;</span>}
                    </div>
                  </div>
                  <div><label className="block mb-1">Descuento Bolsas:</label><label className="mr-2"><input type="radio" name="descuentoBolsas" checked={itemDescuentoBolsas === 'si'} onChange={() => setItemDescuentoBolsas('si')} className="mr-1" />Si</label><label><input type="radio" name="descuentoBolsas" checked={itemDescuentoBolsas === 'no'} onChange={() => setItemDescuentoBolsas('no')} className="mr-1" />No</label></div>
                  <div className="col-span-2"><label className="block mb-1">Descripcion:</label><textarea value={itemDescripcion} onChange={(e) => setItemDescripcion(e.target.value)} className="border px-2 py-1 w-full" rows="2" /></div>
                  <div><label className="block mb-1">Valor Unitario(*):</label><div className="flex items-center"><span className="mr-1">S/</span><input type="number" step="0.01" value={itemValorUnitario} onChange={(e) => setItemValorUnitario(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div></div>
                  <div><label className="block mb-1">Descuento:</label><div className="flex items-center"><input type="number" step="0.01" value={itemDescuento} onChange={(e) => setItemDescuento(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /><span className="ml-1">%</span></div></div>
                  <div><label className="block mb-1">ISC:</label><input type="number" step="0.01" value={itemIscValor} onChange={(e) => setItemIscValor(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">IGV (18%):</label><label className="mr-2"><input type="radio" name="igvTipo" checked={itemIgvTipo === 'gravado'} onChange={() => setItemIgvTipo('gravado')} className="mr-1" />Gravado</label><label className="mr-2"><input type="radio" name="igvTipo" checked={itemIgvTipo === 'exonerado'} onChange={() => setItemIgvTipo('exonerado')} className="mr-1" />Exonerado</label><label><input type="radio" name="igvTipo" checked={itemIgvTipo === 'inafecto'} onChange={() => setItemIgvTipo('inafecto')} className="mr-1" />Inafecto</label></div>
                  <div><label className="block mb-1">ICBPER:</label><input type="number" step="0.0001" value={itemIcbper} onChange={(e) => setItemIcbper(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">Impuesto ICBPER:</label><input type="text" value={formatCurrency(itemIcbper * itemCantidad)} disabled className="border px-2 py-1 w-full bg-gray-100" /></div>
                </div>
                <div className="bg-sunat-lightGray p-2 mt-2"><span className="font-medium">Importe Total del Item:</span> <span className="font-bold">S/ {formatCurrency(calculateItemTotal())}</span></div>
              </div>
              <div className="flex justify-end gap-2 p-4 border-t bg-sunat-lightGray">
                <button onClick={addItem} disabled={!itemDescripcion.trim() || itemCantidad <= 0 || itemValorUnitario <= 0} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">&#10004; Aceptar</button>
                <button onClick={() => { setShowItemModal(false); resetItemModal(); }} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 3: Preliminar */}
        {screen === 3 && (
          <div className="bg-white border mt-4">
            <h3 className="text-sm font-bold text-center py-3 border-b bg-sunat-lightGray">
              PRELIMINAR DE BOLETA DE VENTA ELECTRONICA
            </h3>

            {/* Info banner - number will be assigned at emission */}
            <div className="bg-yellow-50 border-b border-yellow-200 p-2 text-xs text-center text-yellow-800">
              Serie: EB01 | Numero: (se asignara al emitir)
            </div>

            {/* Company header */}
            <div className="border-b">
              <div className="grid grid-cols-2">
                <div className="p-3 border-r">
                  <p className="font-bold text-sm">{emisorNombre}</p>
                  <p className="text-xs">{emisorDireccion}</p>
                </div>
                <div className="p-3 border-l-4 border-sunat-navy bg-sunat-lightGray">
                  <div className="text-center">
                    <p className="font-bold text-sunat-navy text-sm">BOLETA DE VENTA</p>
                    <p className="font-bold text-sunat-navy text-sm">ELECTRONICA</p>
                    <p className="text-xs mt-1">RUC: {emisorRuc}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Document info */}
            <div className="p-3 text-xs grid grid-cols-2 gap-2 border-b">
              <div><span className="font-medium">Fecha de Vencimiento:</span> {fechaVencimiento ? formatDate(fechaVencimiento) : ''}</div>
              <div><span className="font-medium">Fecha de Emision:</span> {fechaEmision ? formatDate(fechaEmision) : today}</div>
              <div><span className="font-medium">Senor(es):</span> {clienteNombre}</div>
              <div><span className="font-medium">Tipo de Moneda:</span> {tipoMoneda}</div>
              <div className="col-span-2"><span className="font-medium">Observacion:</span> {observaciones}</div>
            </div>

            {/* Items table */}
            <div className="overflow-x-auto border-b">
              <table className="w-full text-xs">
                <thead className="bg-sunat-navy text-white">
                  <tr>
                    <th className="px-2 py-1 text-left">Cantidad</th>
                    <th className="px-2 py-1 text-left">Unidad Medida</th>
                    <th className="px-2 py-1 text-left">Descripcion</th>
                    <th className="px-2 py-1 text-right">Valor Unitario(*)</th>
                    <th className="px-2 py-1 text-right">Descuento(*)</th>
                    <th className="px-2 py-1 text-right">Importe de Venta(**)</th>
                    <th className="px-2 py-1 text-right">ICBPER</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => {
                    const valorVenta = item.cantidad * item.valorUnitario;
                    const descuentoMonto = valorVenta * (item.descuento / 100);
                    const base = valorVenta - descuentoMonto;
                    const igv = item.igvTipo === 'gravado' ? base * 0.18 : 0;
                    const importeVenta = base + igv;
                    return (
                      <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                        <td className="px-2 py-1 text-right">{item.cantidad.toFixed(2)}</td>
                        <td className="px-2 py-1">{item.unidad}</td>
                        <td className="px-2 py-1">{item.descripcion}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.valorUnitario)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(descuentoMonto)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(importeVenta)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.impuestoIcbper || 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Right-side mini totals */}
            <div className="p-4 flex justify-end">
              <div className="w-72 text-xs space-y-1">
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosCargos)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosTributos)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.icbper)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
              </div>
            </div>

            {/* Amount in words */}
            <div className="p-4 border-t text-xs">
              <p className="font-medium">SON: {numberToWords(totals.importeTotal)} SOLES</p>
            </div>

            {/* Bottom two columns: notes + full totals */}
            <div className="p-4 border-t grid grid-cols-2 gap-8 text-xs">
              <div>
                <p>(*) Sin impuestos.</p>
                <p>(**) Incluye impuestos, de ser</p>
                <p className="ml-4">Op. Gravada.</p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between"><span>Op. Gravada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opGravada)}</span></div>
                <div className="flex justify-between"><span>Op. Exonerada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opExonerada)}</span></div>
                <div className="flex justify-between"><span>Op. Inafecta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.opInafecta)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.isc)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.igv)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.icbper)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosCargos)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosTributos)}</span></div>
                <div className="flex justify-between"><span>Monto Redondeo:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.montoRedondeo)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
              </div>
            </div>

            {/* Footer text */}
            <div className="p-4 border-t">
              <p className="italic text-[10px] text-gray-600">
                Esta es una representacion impresa de la Boleta de Venta Electronica, generada en el Sistema de la SUNAT. El Emisor Electronico puede verificarla utilizando su clave SOL, el Adquirente o Usuario puede consultar su validez en SUNAT Virtual: www.sunat.gob.pe, en Opciones sin Clave SOL/ Consulta de Validez del CPE.
              </p>
            </div>

            {/* Buttons */}
            <div className="flex justify-center gap-4 p-4 border-t bg-sunat-lightGray">
              <button onClick={() => setScreen(2)} className="bg-gray-500 text-white px-4 py-2 text-xs">&#9664; Retroceder</button>
              <button onClick={handleEmitir} className="bg-sunat-navy text-white px-4 py-2 text-xs">&#128190; Emitir</button>
              <button onClick={() => navigate('/dashboard')} className="bg-red-600 text-white px-4 py-2 text-xs">&#10006; Cerrar</button>
            </div>
          </div>
        )}

        {/* SCREEN 4: Emitted Boleta */}
        {screen === 4 && documentoEmitido && (
          <div id="documento-emitido-container" className="bg-white border mt-4">
            <h3 className="text-sm font-bold text-center py-3 border-b bg-green-100">
              BOLETA DE VENTA ELECTRONICA EMITIDA
            </h3>

            {/* Company header */}
            <div className="border-b">
              <div className="grid grid-cols-2">
                <div className="p-3 border-r">
                  <p className="font-bold text-sm">{emisorNombre}</p>
                  <p className="text-xs">{emisorDireccion}</p>
                </div>
                <div className="p-3 border-l-4 border-sunat-navy bg-sunat-lightGray">
                  <div className="text-center">
                    <p className="font-bold text-sunat-navy text-sm">BOLETA DE VENTA</p>
                    <p className="font-bold text-sunat-navy text-sm">ELECTRONICA</p>
                    <p className="text-xs mt-1">RUC: {emisorRuc}</p>
                    <p className="font-bold text-sunat-navy text-base mt-2">{getCorrelativo(documentoEmitido)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Document info - ALL from documentoEmitido */}
            <div className="p-3 text-xs grid grid-cols-2 gap-2 border-b">
              <div><span className="font-medium">Fecha de Emision:</span> {documentoEmitido.fechaEmision || documentoEmitido.date}</div>
              <div><span className="font-medium">Forma de pago:</span> {documentoEmitido.condicionPago === 'Credito' && documentoEmitido.fechaVencimiento ? `Credito - Vence: ${documentoEmitido.fechaVencimiento}` : 'Contado'}</div>
              <div><span className="font-medium">Senor(es):</span> {documentoEmitido.customerName || documentoEmitido.cliente}</div>
              <div><span className="font-medium">Tipo de Moneda:</span> {documentoEmitido.tipoMoneda}</div>
              {documentoEmitido.customerDocType !== 'Sin documento' && documentoEmitido.customerDoc && (
                <div><span className="font-medium">{documentoEmitido.customerDocType}:</span> {documentoEmitido.customerDoc}</div>
              )}
              <div className="col-span-2"><span className="font-medium">Observacion:</span> {documentoEmitido.observaciones || ''}</div>
            </div>

            {/* Items table - from documentoEmitido.products */}
            <div className="overflow-x-auto border-b">
              <table className="w-full text-xs">
                <thead className="bg-sunat-navy text-white">
                  <tr>
                    <th className="px-2 py-1 text-left">Cantidad</th>
                    <th className="px-2 py-1 text-left">Unidad Medida</th>
                    <th className="px-2 py-1 text-left">Descripcion</th>
                    <th className="px-2 py-1 text-right">Valor Unitario(*)</th>
                    <th className="px-2 py-1 text-right">Descuento(*)</th>
                    <th className="px-2 py-1 text-right">Importe de Venta(**)</th>
                    <th className="px-2 py-1 text-right">ICBPER</th>
                  </tr>
                </thead>
                <tbody>
                  {(documentoEmitido.products || []).map((item, idx) => {
                    const valorVenta = (item.quantity || item.cantidad || 0) * (item.unitPrice || item.valorUnitario || 0);
                    const descuentoMonto = valorVenta * ((item.descuento || 0) / 100);
                    const base = valorVenta - descuentoMonto;
                    const igv = item.igvTipo === 'gravado' ? base * 0.18 : 0;
                    const importeVenta = base + igv;
                    return (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                        <td className="px-2 py-1 text-right">{(item.quantity || item.cantidad || 0).toFixed(2)}</td>
                        <td className="px-2 py-1">{item.unit || item.unidadMedida || 'UNIDAD'}</td>
                        <td className="px-2 py-1">{item.description || item.descripcion || ''}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.unitPrice || item.valorUnitario || 0)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(descuentoMonto)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(importeVenta)}</td>
                        <td className="px-2 py-1 text-right">{formatCurrency(item.impuestoIcbper || 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Right-side mini totals - from documentoEmitido */}
            <div className="p-4 flex justify-end">
              <div className="w-72 text-xs space-y-1">
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.otrosCargos || 0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.otrosTributos || 0)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.icbper || 0)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(documentoEmitido.total || documentoEmitido.importeTotal || 0)}</span></div>
              </div>
            </div>

            {/* Amount in words - from documentoEmitido */}
            <div className="p-4 border-t text-xs">
              <p className="font-medium">SON: {documentoEmitido.totalEnLetras || numberToWords(documentoEmitido.total || 0)} SOLES</p>
            </div>

            {/* Bottom two columns: notes + full totals */}
            <div className="p-4 border-t grid grid-cols-2 gap-8 text-xs">
              <div>
                <p>(*) Sin impuestos.</p>
                <p>(**) Incluye impuestos, de ser</p>
                <p className="ml-4">Op. Gravada.</p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between"><span>Op. Gravada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.opGravada || 0)}</span></div>
                <div className="flex justify-between"><span>Op. Exonerada:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.opExonerada || 0)}</span></div>
                <div className="flex justify-between"><span>Op. Inafecta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.opInafecta || 0)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.isc || 0)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.igv || 0)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.icbper || 0)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.otrosCargos || 0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.otrosTributos || 0)}</span></div>
                <div className="flex justify-between"><span>Monto Redondeo:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido?.montoRedondeo || 0)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(documentoEmitido?.importeTotal || 0)}</span></div>
              </div>
            </div>

            {/* Footer text */}
            <div className="p-4 border-t">
              <p className="italic text-[10px] text-gray-600">
                Esta es una representacion impresa de la Boleta de Venta Electronica, generada en el Sistema de la SUNAT. El Emisor Electronico puede verificarla utilizando su clave SOL, el Adquirente o Usuario puede consultar su validez en SUNAT Virtual: www.sunat.gob.pe, en Opciones sin Clave SOL/ Consulta de Validez del CPE.
              </p>
            </div>

            {/* Download buttons */}
            <div className="p-4 border-t flex justify-center gap-4">
              <button onClick={downloadPDF} className="bg-red-600 text-white px-4 py-2 text-xs">&#11015; Descargar PDF</button>
              <button onClick={downloadXML} className="bg-green-700 text-white px-4 py-2 text-xs">&#11015; Descargar XML</button>
              <button onClick={printDocument} className="bg-gray-600 text-white px-4 py-2 text-xs">&#128424; Imprimir</button>
              <button onClick={() => navigate('/dashboard')} className="bg-red-700 text-white px-4 py-2 text-xs">&#10006; Cerrar</button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default ReceiptPage;
