import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSunat } from '../context/SunatContext';
import Layout from '../components/Layout';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { getClientesEmpresas, getProductos } from '../utils/simulatorData';

function InvoicePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addInvoice, invoices, empresaActual, user } = useSunat();

  // Get emisor data from empresaActual or user context
  const emisorNombre = empresaActual?.RAZON_SOCIAL || user?.companyName || 'EMPRESA';
  const emisorRuc = empresaActual?.RUC || user?.ruc || '';
  const emisorDireccion = empresaActual?.DIRECCION || user?.address || '';

  const [screen, setScreen] = useState(1);

  // Document ID is generated ONLY at emission, not during form entry
  const [facturaId, setFacturaId] = useState(null);
  const facturaSerie = 'F001';
  const facturaNumero = facturaId ? facturaId.split('-')[1] : null;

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
  const [detraccion, setDetraccion] = useState('no');
  const [exportacion, setExportacion] = useState('no');
  const [clienteRuc, setClienteRuc] = useState('');
  const [clienteRazonSocial, setClienteRazonSocial] = useState('');
  const [rucFound, setRucFound] = useState(null);
  const [pagoAnticipado, setPagoAnticipado] = useState('no');
  const [emisorItinerante, setEmisorItinerante] = useState('no');
  const [establecimientoEntrega, setEstablecimientoEntrega] = useState('si');
  const [direccionEntrega, setDireccionEntrega] = useState('');
  const [ventaCombustible, setVentaCombustible] = useState('no');
  const [tipoMoneda, setTipoMoneda] = useState('SOLES');
  const [descuentos, setDescuentos] = useState('no');
  const [isc, setIsc] = useState('no');
  const [operacionesGratuitas, setOperacionesGratuitas] = useState('no');
  const [cargosTributos, setCargosTributos] = useState('no');

  // Screen 2 state
  const [direccionCliente, setDireccionCliente] = useState('');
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
  const [itemIgvTipo, setItemIgvTipo] = useState('18');
  const [itemIcbper, setItemIcbper] = useState(0);
  const [codigoFound, setCodigoFound] = useState(null);

  const invoiceNumber = facturaNumero || '00000000';
  const today = new Date().toLocaleDateString('es-PE');
  const currentDate = new Date().toISOString().split('T')[0];

  // Auto-fill client data when RUC is entered (from CLIENTES_EMPRESAS)
  const handleRucChange = (ruc) => {
    setClienteRuc(ruc);
    setRucFound(null);
    if (ruc.length === 11) {
      const clientesEmpresas = getClientesEmpresas();
      const client = clientesEmpresas.find(c => c.RUC === ruc.trim());
      if (client) {
        setClienteRazonSocial(client.RAZON_SOCIAL || '');
        setDireccionCliente(client.DIRECCION || '');
        setRucFound(true);
      } else {
        setRucFound(false);
      }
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
        // Handle IGV type
        const igvType = (product.IGV_TYPE || '18').toUpperCase();
        if (igvType.includes('EXONERADO') || igvType === 'E') {
          setItemIgvTipo('exonerado');
        } else if (igvType.includes('INAFECTO') || igvType === 'I') {
          setItemIgvTipo('inafecto');
        } else if (igvType.includes('10')) {
          setItemIgvTipo('10');
        } else {
          setItemIgvTipo('18');
        }
        setCodigoFound(true);
      } else {
        setCodigoFound(false);
      }
    }
  };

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

  // Calculate item totals
  const calculateItemTotal = () => {
    const valorVenta = itemCantidad * itemValorUnitario;
    const descuentoMonto = valorVenta * (itemDescuento / 100);
    const igvRate = itemIgvTipo === '18' ? 0.18 : itemIgvTipo === '10' ? 0.10 : 0;
    const igv = itemIgvTipo === 'exonerado' || itemIgvTipo === 'inafecto' ? 0 : (valorVenta - descuentoMonto) * igvRate;
    const impuestoIcbper = itemIcbper * itemCantidad;
    return valorVenta - descuentoMonto + igv + itemIscValor + impuestoIcbper;
  };

  // Calculate document totals
  const calculateTotals = () => {
    let subtotalVentas = 0;
    let iscTotal = 0;
    let igvTotal = 0;
    let icbperTotal = 0;

    items.forEach(item => {
      const valorVenta = item.cantidad * item.valorUnitario;
      const descuentoMonto = valorVenta * (item.descuento / 100);
      subtotalVentas += valorVenta - descuentoMonto;
      iscTotal += item.iscValor || 0;
      igvTotal += item.igv || 0;
      icbperTotal += item.impuestoIcbper || 0;
    });

    const valorVenta = subtotalVentas;
    const otrosCargos = 0;
    const otrosTributos = 0;
    const montoRedondeo = 0;
    const importeTotal = valorVenta + iscTotal + igvTotal + icbperTotal + otrosCargos + otrosTributos + montoRedondeo;

    return {
      subtotalVentas,
      anticipos: 0,
      descuentos: items.reduce((sum, item) => sum + (item.cantidad * item.valorUnitario * (item.descuento / 100)), 0),
      valorVenta,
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
    const igvRate = itemIgvTipo === '18' ? 0.18 : itemIgvTipo === '10' ? 0.10 : 0;
    const igv = itemIgvTipo === 'exonerado' || itemIgvTipo === 'inafecto' ? 0 : (valorVenta - descuentoMonto) * igvRate;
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
    setItemIgvTipo('18');
    setItemIcbper(0);
    setCodigoFound(null);
  };

  const removeItem = (id) => {
    setItems(items.filter(item => item.id !== id));
  };

  const validateScreen1 = () => {
    if (!clienteRuc.trim() || clienteRuc.length !== 11) {
      alert('Ingrese un RUC valido de 11 digitos');
      return false;
    }
    if (!clienteRazonSocial.trim()) {
      alert('Ingrese la razon social del cliente');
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
      alert('Debe agregar al menos un item a la factura');
      return false;
    }
    return true;
  };

  const handleEmitir = () => {
    const totals = calculateTotals();
    // Generate document ID ONLY at emission time
    const existing = JSON.parse(sessionStorage.getItem('BD_FACTURAS') || '[]');
    const nextNum = existing.length + 1;
    const newId = `${facturaSerie}-${String(nextNum).padStart(8, '0')}`;
    const newNumero = String(nextNum).padStart(8, '0');

    setFacturaId(newId);

    const condicionPago = tipoTransaccion === 'credito' ? 'Credito' : 'Contado';
    const formatDateVenc = fechaVencimiento ? fechaVencimiento.split('-').reverse().join('/') : '';

    // BUILD COMPLETE DOCUMENT OBJECT - single source of truth
    const invoice = {
      id: newId,
      serie: facturaSerie,
      numero: newNumero,
      series: facturaSerie,
      number: newNumero,
      tipo: 'Factura',
      date: today,
      fecha: today,
      // Cliente
      customerRuc: clienteRuc,
      rucCliente: clienteRuc,
      businessName: clienteRazonSocial,
      cliente: clienteRazonSocial,
      address: direccionCliente,
      direccionCliente: direccionCliente,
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
        descuento: item.descuento || 0,
        iscValor: item.iscValor || 0,
        impuestoIcbper: item.impuestoIcbper || 0,
      })),
      items: items,
      // Totals - calculated ONCE here
      subtotal: totals.valorVenta,
      valorVenta: totals.valorVenta,
      igv: totals.igv,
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
      detraccion,
      exportacion,
      pagoAnticipado,
      emisorItinerante,
      tipoDoc: '01',
    };

    // Persist to sessionStorage so other pages (Documents, Guia de Remision) can find it
    existing.push(invoice);
    sessionStorage.setItem('BD_FACTURAS', JSON.stringify(existing));

    // Set as SINGLE SOURCE OF TRUTH for Screen 4, PDF, and verification
    setDocumentoEmitido(invoice);

    addInvoice(invoice);
    setScreen(4);
  };

  // PDF generator - reads from documentoEmitido (single source of truth)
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
      pdf.save(`Factura_${documentoEmitido?.id || 'documento'}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const downloadXML = () => {
    // Use documentoEmitido if available
    const docData = documentoEmitido || {
      id: `${facturaSerie}-${String(invoices.length + 1).padStart(8, '0')}`,
      customerRuc: clienteRuc,
      businessName: clienteRazonSocial,
      subtotal: calculateTotals().valorVenta,
      total: calculateTotals().importeTotal,
      tipoMoneda,
    };

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <ID>${docData.id}</ID>
  <IssueDate>${currentDate}</IssueDate>
  <CurrencyCode>${docData.tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}</CurrencyCode>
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
      <ID>${docData.customerRuc}</ID>
    </PartyIdentification>
    <PartyName>
      <Name>${docData.businessName}</Name>
    </PartyName>
  </CustomerParty>
  <LegalMonetaryTotal>
    <LineExtensionAmount currencyID="${docData.tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}">${(docData.subtotal || 0).toFixed(2)}</LineExtensionAmount>
    <TaxInclusiveAmount currencyID="${docData.tipoMoneda === 'SOLES' ? 'PEN' : 'USD'}">${(docData.total || 0).toFixed(2)}</TaxInclusiveAmount>
  </LegalMonetaryTotal>
</Invoice>`;

    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Factura_${docData.id}.xml`;
    a.click();
    URL.revokeObjectURL(url);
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

  const totals = calculateTotals();

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        <div className="bg-sunat-navy text-white px-4 py-2 text-sm font-medium">
          Factura Electronica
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
                  <td className="bg-[#C6D9F1] p-2">Indique si existen operaciones sujetas a Detraccion</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="detraccion" checked={detraccion === 'si'} onChange={() => setDetraccion('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="detraccion" checked={detraccion === 'no'} onChange={() => setDetraccion('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si es una Factura de Exportacion</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="exportacion" checked={exportacion === 'si'} onChange={() => setExportacion('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="exportacion" checked={exportacion === 'no'} onChange={() => setExportacion('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2 align-middle">Consigne el RUC del Contribuyente Receptor de la Factura</td>
                  <td className="bg-white p-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={clienteRuc}
                        onChange={(e) => handleRucChange(e.target.value)}
                        maxLength={11}
                        className="border px-2 py-1 w-32"
                        placeholder="20600012345"
                      />
                      {rucFound === true && <span className="text-green-600 text-sm">&#10003;</span>}
                      {rucFound === false && <span className="text-orange-500 text-[10px]">&#9888; RUC no encontrado</span>}
                    </div>
                    <div className="mt-1">
                      <input
                        type="text"
                        value={clienteRazonSocial}
                        onChange={(e) => setClienteRazonSocial(e.target.value)}
                        className="border px-2 py-1 w-full"
                        placeholder="Razon Social"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Factura se emite por un Pago Anticipado</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="pagoAnticipado" checked={pagoAnticipado === 'si'} onChange={() => setPagoAnticipado('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="pagoAnticipado" checked={pagoAnticipado === 'no'} onChange={() => setPagoAnticipado('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la factura la emite un Emisor Itinerante</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="emisorItinerante" checked={emisorItinerante === 'si'} onChange={() => setEmisorItinerante('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="emisorItinerante" checked={emisorItinerante === 'no'} onChange={() => setEmisorItinerante('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique el Establecimiento del Emisor donde entregue el bien...</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="establecimientoEntrega" checked={establecimientoEntrega === 'si'} onChange={() => setEstablecimientoEntrega('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="establecimientoEntrega" checked={establecimientoEntrega === 'no'} onChange={() => setEstablecimientoEntrega('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Consigne la direccion donde entregue el bien o preste el servicio</td>
                  <td className="bg-white p-2">
                    <input
                      type="text"
                      value={direccionEntrega}
                      onChange={(e) => setDireccionEntrega(e.target.value)}
                      className="border px-2 py-1 w-full"
                    />
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Factura se emite por venta de combustible...</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="ventaCombustible" checked={ventaCombustible === 'si'} onChange={() => setVentaCombustible('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="ventaCombustible" checked={ventaCombustible === 'no'} onChange={() => setVentaCombustible('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique el Tipo de Moneda de la Factura</td>
                  <td className="bg-white p-2">
                    <select value={tipoMoneda} onChange={(e) => setTipoMoneda(e.target.value)} className="border px-2 py-1">
                      <option value="SOLES">SOLES</option>
                      <option value="DOLARES">DOLARES AMERICANOS</option>
                    </select>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Factura tiene Descuentos o Deduce Anticipos</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="descuentos" checked={descuentos === 'si'} onChange={() => setDescuentos('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="descuentos" checked={descuentos === 'no'} onChange={() => setDescuentos('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Factura tiene ISC</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="isc" checked={isc === 'si'} onChange={() => setIsc('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="isc" checked={isc === 'no'} onChange={() => setIsc('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="bg-[#C6D9F1] p-2">Indique si la Factura tiene Operaciones Gratuitas</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="operacionesGratuitas" checked={operacionesGratuitas === 'si'} onChange={() => setOperacionesGratuitas('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="operacionesGratuitas" checked={operacionesGratuitas === 'no'} onChange={() => setOperacionesGratuitas('no')} className="mr-1" />No</label>
                  </td>
                </tr>
                <tr>
                  <td className="bg-[#C6D9F1] p-2">Indique si la Factura tiene Cargos u Otros Tributos...</td>
                  <td className="bg-white p-2">
                    <label className="mr-4"><input type="radio" name="cargosTributos" checked={cargosTributos === 'si'} onChange={() => setCargosTributos('si')} className="mr-1" />Si</label>
                    <label><input type="radio" name="cargosTributos" checked={cargosTributos === 'no'} onChange={() => setCargosTributos('no')} className="mr-1" />No</label>
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="flex justify-end gap-2 p-4 bg-sunat-lightGray">
              <button onClick={() => { if (validateScreen1()) setScreen(2); }} className="bg-sunat-navy text-white px-4 py-2 text-xs">
                Continuar
              </button>
              <button onClick={() => navigate('/dashboard')} className="bg-gray-500 text-white px-4 py-2 text-xs">
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 2: Item Detail */}
        {screen === 2 && (
          <div className="bg-white border mt-4">
            <div className="bg-sunat-navy text-white px-4 py-2 text-xs font-medium">
              Detalle de la Factura
            </div>

            {/* Client info row */}
            <div className="p-4 border-b grid grid-cols-2 gap-x-8 gap-y-2 text-xs bg-sunat-lightGray">
              <div><span className="font-medium">Numero de documento:</span> {facturaNumero ? `F001-${facturaNumero}` : 'F001-(se asignara al emitir)'}</div>
              <div><span className="font-medium">Fecha de Emision:</span> {today}</div>
              <div><span className="font-medium">Razon Social:</span> {clienteRazonSocial}</div>
              <div><span className="font-medium">Tipo Moneda:</span> {tipoMoneda}</div>
              <div className="col-span-2">
                <span className="font-medium">Direccion del Cliente:</span>
                <input
                  type="text"
                  value={direccionCliente}
                  onChange={(e) => setDireccionCliente(e.target.value)}
                  className="border px-2 py-1 ml-2 w-96"
                />
              </div>
            </div>

            {/* Action buttons */}
            <div className="p-2 flex gap-2">
              <button
                onClick={() => setShowItemModal(true)}
                className="bg-green-600 text-white px-3 py-1 text-xs"
              >
                + Adicionar
              </button>
              <span className="text-xs text-gray-500 self-center">Adicionar items a la factura</span>
            </div>

            {/* Items table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-sunat-navy text-white">
                    <th className="px-2 py-1 border w-8"></th>
                    <th className="px-2 py-1 border">Bien/Servicio</th>
                    <th className="px-2 py-1 border">Gravado/Exonerado</th>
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
            <div className="p-4 flex">
              <div className="flex-1"></div>
              <div className="w-72 text-xs space-y-1 bg-sunat-lightGray p-3 border">
                <div className="flex justify-between"><span>Sub Total Ventas:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.subtotalVentas)}</span></div>
                <div className="flex justify-between"><span>Anticipos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.anticipos)}</span></div>
                <div className="flex justify-between"><span>Descuentos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.descuentos)}</span></div>
                <div className="flex justify-between"><span>Valor Venta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.valorVenta)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.isc)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.igv)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.icbper)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosCargos)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosTributos)}</span></div>
                <div className="flex justify-between"><span>Monto Redondeo:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.montoRedondeo)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
              </div>
            </div>

            {/* Additional info section */}
            <details className="border-t">
              <summary className="px-4 py-2 cursor-pointer text-xs font-medium text-sunat-navy">INFORMACION ADICIONAL</summary>
              <div className="p-4 space-y-2 text-xs">
                <div className="flex items-center">
                  <span className="w-96">Consigne las observaciones de la Factura:</span>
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
                Retroceder
              </button>
              <div className="flex gap-2">
                <button onClick={() => { if (validateScreen2()) setScreen(3); }} className="bg-sunat-navy text-white px-4 py-2 text-xs">
                  Continuar
                </button>
                <button onClick={() => navigate('/dashboard')} className="bg-red-600 text-white px-4 py-2 text-xs">
                  Cancelar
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
                      {codigoFound === false && <span className="tooltip text-orange-500 text-xs" title="Codigo no encontrado">&#9888;</span>}
                    </div>
                  </div>
                  <div><label className="block mb-1">Descuento Bolsas:</label><label className="mr-2"><input type="radio" name="descuentoBolsas" checked={itemDescuentoBolsas === 'si'} onChange={() => setItemDescuentoBolsas('si')} className="mr-1" />Si</label><label><input type="radio" name="descuentoBolsas" checked={itemDescuentoBolsas === 'no'} onChange={() => setItemDescuentoBolsas('no')} className="mr-1" />No</label></div>
                  <div className="col-span-2"><label className="block mb-1">Descripcion:</label><textarea value={itemDescripcion} onChange={(e) => setItemDescripcion(e.target.value)} className="border px-2 py-1 w-full" rows="2" /></div>
                  <div><label className="block mb-1">Valor Unitario:</label><div className="flex items-center"><span className="mr-1">S/</span><input type="number" step="0.01" value={itemValorUnitario} onChange={(e) => setItemValorUnitario(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div></div>
                  <div><label className="block mb-1">Descuento:</label><input type="number" step="0.01" value={itemDescuento} onChange={(e) => setItemDescuento(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /> %</div>
                  <div><label className="block mb-1">ISC:</label><input type="number" step="0.01" value={itemIscValor} onChange={(e) => setItemIscValor(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">IGV:</label><label className="mr-2"><input type="radio" name="igvTipo" checked={itemIgvTipo === '18'} onChange={() => setItemIgvTipo('18')} className="mr-1" />18%</label><label className="mr-2"><input type="radio" name="igvTipo" checked={itemIgvTipo === '10'} onChange={() => setItemIgvTipo('10')} className="mr-1" />10%</label><label className="mr-2"><input type="radio" name="igvTipo" checked={itemIgvTipo === 'exonerado'} onChange={() => setItemIgvTipo('exonerado')} className="mr-1" />Exonerado</label><label><input type="radio" name="igvTipo" checked={itemIgvTipo === 'inafecto'} onChange={() => setItemIgvTipo('inafecto')} className="mr-1" />Inafecto</label></div>
                  <div><label className="block mb-1">ICBPER:</label><input type="number" step="0.0001" value={itemIcbper} onChange={(e) => setItemIcbper(parseFloat(e.target.value) || 0)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">Impuesto ICBPER:</label><input type="text" value={formatCurrency(itemIcbper * itemCantidad)} disabled className="border px-2 py-1 w-full bg-gray-100" /></div>
                </div>
                <div className="bg-sunat-lightGray p-2 mt-2"><span className="font-medium">Importe Total del Item:</span> <span className="font-bold">S/ {formatCurrency(calculateItemTotal())}</span></div>
              </div>
              <div className="flex justify-end gap-2 p-4 border-t bg-sunat-lightGray">
                <button onClick={addItem} disabled={!itemDescripcion.trim() || itemCantidad <= 0 || itemValorUnitario <= 0} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">Aceptar</button>
                <button onClick={() => { setShowItemModal(false); resetItemModal(); }} className="bg-gray-500 text-white px-4 py-2">Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 3: Preliminar */}
        {screen === 3 && (
          <div className="bg-white border mt-4">
            <h3 className="text-sm font-bold text-center py-3 border-b bg-sunat-lightGray">
              PRELIMINAR DE FACTURA ELECTRONICA
            </h3>

            {/* Info banner - number will be assigned at emission */}
            <div className="bg-yellow-50 border-b border-yellow-200 p-2 text-xs text-center text-yellow-800">
              Serie: F001 | Numero: (se asignara al emitir)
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
                    <p className="font-bold text-sunat-navy text-sm">FACTURA</p>
                    <p className="font-bold text-sunat-navy text-sm">ELECTRONICA</p>
                    <p className="text-xs mt-1">RUC: {emisorRuc}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Document info */}
            <div className="p-3 text-xs grid grid-cols-2 gap-2 border-b">
              <div><span className="font-medium">Fecha de Emision:</span> {today}</div>
              <div><span className="font-medium">Forma de pago:</span> {tipoTransaccion === 'contado' ? 'Contado' : 'Credito'}</div>
              <div><span className="font-medium">Señor(es):</span> {clienteRazonSocial}</div>
              <div><span className="font-medium">RUC:</span> {clienteRuc}</div>
              <div className="col-span-2"><span className="font-medium">Direccion:</span> {direccionCliente}</div>
              <div className="col-span-2"><span className="font-medium">Tipo de Moneda:</span> {tipoMoneda}</div>
              {observaciones && <div className="col-span-2"><span className="font-medium">Observacion:</span> {observaciones}</div>}
            </div>

            {/* Items table */}
            <div className="overflow-x-auto border-b">
              <table className="w-full text-xs">
                <thead className="bg-sunat-navy text-white">
                  <tr>
                    <th className="px-2 py-1 text-left">Cantidad</th>
                    <th className="px-2 py-1 text-left">Unidad</th>
                    <th className="px-2 py-1 text-left">Descripcion</th>
                    <th className="px-2 py-1 text-right">Val. Unit.</th>
                    <th className="px-2 py-1 text-right">ICBPER</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                      <td className="px-2 py-1 text-right">{item.cantidad.toFixed(2)}</td>
                      <td className="px-2 py-1">{item.unidad}</td>
                      <td className="px-2 py-1">{item.descripcion}</td>
                      <td className="px-2 py-1 text-right">{formatCurrency(item.valorUnitario)}</td>
                      <td className="px-2 py-1 text-right">{formatCurrency(item.impuestoIcbper || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="p-4 flex justify-end">
              <div className="w-72 text-xs space-y-1">
                <div className="flex justify-between"><span>Sub Total Ventas:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.subtotalVentas)}</span></div>
                <div className="flex justify-between"><span>Anticipos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.anticipos)}</span></div>
                <div className="flex justify-between"><span>Descuentos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.descuentos)}</span></div>
                <div className="flex justify-between"><span>Valor Venta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.valorVenta)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.isc)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.igv)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.icbper)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosCargos)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.otrosTributos)}</span></div>
                <div className="flex justify-between"><span>Monto Redondeo:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(totals.montoRedondeo)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(totals.importeTotal)}</span></div>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex justify-center gap-4 p-4 border-t bg-sunat-lightGray">
              <button onClick={() => setScreen(2)} className="bg-gray-500 text-white px-4 py-2 text-xs">Retroceder</button>
              <button onClick={handleEmitir} className="bg-sunat-navy text-white px-4 py-2 text-xs">Emitir</button>
              <button onClick={() => navigate('/dashboard')} className="bg-red-600 text-white px-4 py-2 text-xs">Cerrar</button>
            </div>
          </div>
        )}

        {/* SCREEN 4: Emitted Document */}
        {screen === 4 && documentoEmitido && (
          <div id="documento-emitido-container" className="bg-white border mt-4">
            <h3 className="text-sm font-bold text-center py-3 border-b bg-green-100">
              FACTURA ELECTRONICA EMITIDA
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
                    <p className="font-bold text-sunat-navy text-sm">FACTURA</p>
                    <p className="font-bold text-sunat-navy text-sm">ELECTRONICA</p>
                    <p className="text-xs mt-1">RUC: {emisorRuc}</p>
                    <p className="font-bold text-sunat-navy mt-2">{getCorrelativo(documentoEmitido)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Document info - ALL from documentoEmitido */}
            <div className="p-3 text-xs grid grid-cols-2 gap-2 border-b">
              <div><span className="font-medium">Fecha de Emision:</span> {documentoEmitido.date}</div>
              <div><span className="font-medium">Forma de pago:</span> {documentoEmitido.condicionPago === 'Credito' && documentoEmitido.fechaVencimiento ? `Credito - Vence: ${documentoEmitido.fechaVencimiento}` : 'Contado'}</div>
              <div><span className="font-medium">Señor(es):</span> {documentoEmitido.businessName || documentoEmitido.cliente}</div>
              <div><span className="font-medium">RUC:</span> {documentoEmitido.customerRuc || documentoEmitido.rucCliente}</div>
              <div className="col-span-2"><span className="font-medium">Direccion:</span> {documentoEmitido.address || documentoEmitido.direccionCliente}</div>
              <div className="col-span-2"><span className="font-medium">Tipo de Moneda:</span> {documentoEmitido.tipoMoneda}</div>
            </div>

            {/* Items table - from documentoEmitido.products */}
            <div className="overflow-x-auto border-b">
              <table className="w-full text-xs">
                <thead className="bg-sunat-navy text-white">
                  <tr>
                    <th className="px-2 py-1 text-left">Cantidad</th>
                    <th className="px-2 py-1 text-left">Unidad</th>
                    <th className="px-2 py-1 text-left">Descripcion</th>
                    <th className="px-2 py-1 text-right">Val. Unit.</th>
                    <th className="px-2 py-1 text-right">ICBPER</th>
                  </tr>
                </thead>
                <tbody>
                  {(documentoEmitido.products || []).map((item, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                      <td className="px-2 py-1 text-right">{(item.quantity || item.cantidad || 0).toFixed(2)}</td>
                      <td className="px-2 py-1">{item.unit || item.unidadMedida || 'UNIDAD'}</td>
                      <td className="px-2 py-1">{item.description || item.descripcion}</td>
                      <td className="px-2 py-1 text-right">{formatCurrency(item.unitPrice || item.valorUnitario || 0)}</td>
                      <td className="px-2 py-1 text-right">{formatCurrency(item.impuestoIcbper || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals - from documentoEmitido */}
            <div className="p-4 flex justify-end">
              <div className="w-72 text-xs space-y-1">
                <div className="flex justify-between"><span>Sub Total Ventas:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.subtotal || 0)}</span></div>
                <div className="flex justify-between"><span>Anticipos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.anticipos || 0)}</span></div>
                <div className="flex justify-between"><span>Descuentos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.descuentos || 0)}</span></div>
                <div className="flex justify-between"><span>Valor Venta:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.valorVenta || documentoEmitido.subtotal || 0)}</span></div>
                <div className="flex justify-between"><span>ISC:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.isc || 0)}</span></div>
                <div className="flex justify-between"><span>IGV:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.igv || 0)}</span></div>
                <div className="flex justify-between"><span>ICBPER:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.icbper || 0)}</span></div>
                <div className="flex justify-between"><span>Otros Cargos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.otrosCargos || 0)}</span></div>
                <div className="flex justify-between"><span>Otros Tributos:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.otrosTributos || 0)}</span></div>
                <div className="flex justify-between"><span>Monto Redondeo:</span><span className="bg-white px-2 border w-28 text-right">S/ {formatCurrency(documentoEmitido.montoRedondeo || 0)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Importe Total:</span><span className="bg-sunat-navy text-white px-2 w-28 text-right">S/ {formatCurrency(documentoEmitido.total || documentoEmitido.importeTotal || 0)}</span></div>
              </div>
            </div>

            {/* Amount in words - from documentoEmitido */}
            <div className="p-4 border-t text-xs bg-sunat-lightGray">
              <p className="font-medium">SON: {documentoEmitido.totalEnLetras || numberToWords(documentoEmitido.total || 0)} SOLES</p>
            </div>

            {/* Email and download buttons */}
            <div className="p-4 border-t">
              <div className="flex items-center gap-2 mb-4">
                <input type="email" placeholder="correo@ejemplo.com" className="border px-2 py-1 text-xs flex-1" />
                <button className="bg-sunat-blue text-white px-3 py-1 text-xs">Enviar correo</button>
              </div>
              <div className="flex justify-center gap-4">
                <button onClick={downloadPDF} className="bg-red-600 text-white px-4 py-2 text-xs">Descargar PDF</button>
                <button onClick={downloadXML} className="bg-green-700 text-white px-4 py-2 text-xs">Descargar XML</button>
                <button className="bg-gray-600 text-white px-4 py-2 text-xs">Imprimir</button>
                <button onClick={() => navigate('/dashboard')} className="bg-red-700 text-white px-4 py-2 text-xs">Cerrar</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default InvoicePage;
