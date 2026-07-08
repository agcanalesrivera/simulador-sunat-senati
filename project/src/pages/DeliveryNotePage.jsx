import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSunat } from '../context/SunatContext';
import Layout from '../components/Layout';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { getProductos, getClientesEmpresas, getTransportistas } from '../utils/simulatorData';

const MOTIVOS_TRASLADO = [
  { value: '', label: 'Seleccionar...' },
  { value: '01', label: 'Venta' },
  { value: '02', label: 'Compra' },
  { value: '03', label: 'Devolucion' },
  { value: '04', label: 'Traslado entre establecimientos' },
  { value: '05', label: 'Consignacion' },
  { value: '06', label: 'Otros' },
];

const UNIDADES_MEDIDA = ['UNIDAD', 'KILOGRAMO', 'METRO', 'LITRO', 'CAJA', 'BOLSA', 'PAQUETE'];

function DeliveryNotePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, empresaActual } = useSunat();

  // RUC Remitente from empresaActual or user context
  const rucRemitente = empresaActual?.RUC || user?.ruc || '';
  const nombreRemitente = empresaActual?.RAZON_SOCIAL || user?.companyName || '';
  const direccionRemitente = empresaActual?.DIRECCION || user?.address || '';

  const [screen, setScreen] = useState(1);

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

  // Screen 1
  const [tipoGuia, setTipoGuia] = useState('remitente');
  const [motivoTraslado, setMotivoTraslado] = useState('');
  const [descripcionMotivo, setDescripcionMotivo] = useState('');

  // Screen 2 — traslado
  const [puntoPartida, setPuntoPartida] = useState('');
  const [puntoLlegada, setPuntoLlegada] = useState('');
  const [destinatarioNombre, setDestinatarioNombre] = useState('');
  const [destinatarioRuc, setDestinatarioRuc] = useState('');

  // Punto de Partida modal
  const [showPuntoPartidaModal, setShowPuntoPartidaModal] = useState(false);
  const [puntoPartidaOption, setPuntoPartidaOption] = useState('remitente');
  const [puntoPartidaManual, setPuntoPartidaManual] = useState('');

  // Multiple destinatarios (IMPROVEMENT 2)
  const [destinatarios, setDestinatarios] = useState([{ id: 1, ruc: '', nombre: '', direccion: '', puntoLlegada: '', rucFound: null }]);
  const [showDestinatarioModal, setShowDestinatarioModal] = useState(false);

  // Bienes
  const [bienes, setBienes] = useState([]);
  const [showBienModal, setShowBienModal] = useState(false);
  const [bienActivo, setBienActivo] = useState(false);
  const [bienCodigo, setBienCodigo] = useState('');
  const [bienCodigoSUNAT, setBienCodigoSUNAT] = useState('0799');
  const [bienCodigoSubpartida, setBienCodigoSubpartida] = useState('');
  const [bienCodigoGT, setBienCodigoGT] = useState('');
  const [bienDescripcion, setBienDescripcion] = useState('');
  const [bienUnidad, setBienUnidad] = useState('UNIDAD');
  const [bienCantidad, setBienCantidad] = useState(1);
  const [bienFound, setBienFound] = useState(null);

  // Transporte
  const [modalidadTransporte, setModalidadTransporte] = useState('privado');
  const [tractoAcoplado, setTractoAcoplado] = useState(false);
  const [reqAutorizacion, setReqAutorizacion] = useState(false);
  const [authEspecial, setAuthEspecial] = useState('');

  // Vehículos
  const [vehiculos, setVehiculos] = useState([]);
  const [showVehiculoModal, setShowVehiculoModal] = useState(false);
  const [vehPlaca, setVehPlaca] = useState('');
  const [vehAuthEntidad, setVehAuthEntidad] = useState('');
  const [vehAuthNumero, setVehAuthNumero] = useState('');

  // Conductores
  const [conductores, setConductores] = useState([]);
  const [showConductorModal, setShowConductorModal] = useState(false);
  const [condLicencia, setCondLicencia] = useState('');
  const [condTipoDoc, setCondTipoDoc] = useState('DNI');
  const [condNumDoc, setCondNumDoc] = useState('');
  const [condNombre, setCondNombre] = useState('');
  const [condFound, setCondFound] = useState(null);

  // Transportista (público)
  const [transportistas, setTransportistas] = useState([]);
  const [showTransportistaModal, setShowTransportistaModal] = useState(false);
  const [transRuc, setTransRuc] = useState('');
  const [transNombre, setTransNombre] = useState('');
  const [transDireccion, setTransDireccion] = useState('');
  const [transFound, setTransFound] = useState(null);

  // Documento de referencia (FIX 1)
  const [refDocNum, setRefDocNum] = useState('');
  const [refDocFound, setRefDocFound] = useState(null);
  const [showRefDocModal, setShowRefDocModal] = useState(false);
  const [refDocData, setRefDocData] = useState(null);

  // Dirección destinatario (FIX 2)
  const [destinatarioDireccion, setDestinatarioDireccion] = useState('');
  const [destinatarioRucFound, setDestinatarioRucFound] = useState(null);

  // Fechas e indicadores
  const [fechaTraslado, setFechaTraslado] = useState(new Date().toISOString().split('T')[0]);
  const [indContenedor, setIndContenedor] = useState(false);
  const [indBulto, setIndBulto] = useState(false);
  const [indPrecinto, setIndPrecinto] = useState(false);
  const [indVehSecundario, setIndVehSecundario] = useState(false);
  const [codigoBienes, setCodigoBienes] = useState('');
  const [numVehSecundario, setNumVehSecundario] = useState('');

  const [observaciones, setObservaciones] = useState('');

  // Datos de la carga (IMPROVEMENT 3)
  const [unidadPesoBruto, setUnidadPesoBruto] = useState('KILOGRAMO');
  const [pesoBruto, setPesoBruto] = useState('');

  // Emitted Guía state - number generated only at emission
  const [guiaId, setGuiaId] = useState(null);
  const [guiaNumero, setGuiaNumero] = useState(null);

  const seriesPrefix = tipoGuia === 'remitente' ? 'T001' : 'V001';
  const today = new Date().toLocaleDateString('es-PE');

  const motivoLabel = MOTIVOS_TRASLADO.find(m => m.value === motivoTraslado)?.label || motivoTraslado;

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

  // --- Punto de Partida modal (IMPROVEMENT 1) ---
  const handleConfirmPuntoPartida = () => {
    if (puntoPartidaOption === 'remitente') {
      setPuntoPartida(direccionRemitente);
    } else if (puntoPartidaOption === 'tercero') {
      setPuntoPartida(''); // Would need RUC lookup - for now empty
    } else {
      setPuntoPartida(puntoPartidaManual);
    }
    setShowPuntoPartidaModal(false);
  };

  // --- Destinatarios functions (IMPROVEMENT 2) ---
  const handleDestinatarioRucBlur = (index, ruc) => {
    const updated = [...destinatarios];
    updated[index].ruc = ruc;
    updated[index].rucFound = null;
    if (ruc.trim()) {
      const client = getClientesEmpresas().find(c => c.RUC === ruc.trim());
      if (client) {
        updated[index].nombre = client.RAZON_SOCIAL || '';
        updated[index].direccion = client.DIRECCION || '';
        updated[index].rucFound = true;
      } else {
        updated[index].rucFound = false;
      }
    }
    setDestinatarios(updated);
    // Sync legacy single fields
    if (index === 0) {
      setDestinatarioRuc(updated[0].ruc);
      setDestinatarioNombre(updated[0].nombre);
      setDestinatarioDireccion(updated[0].direccion);
    }
  };

  const updateDestinatario = (index, field, value) => {
    const updated = [...destinatarios];
    updated[index][field] = value;
    setDestinatarios(updated);
    // Sync legacy single fields for first destinatario
    if (index === 0) {
      if (field === 'nombre') setDestinatarioNombre(value);
      if (field === 'ruc') setDestinatarioRuc(value);
      if (field === 'direccion') setDestinatarioDireccion(value);
      if (field === 'puntoLlegada') setPuntoLlegada(value);
    }
  };

  const addDestinatario = () => {
    setDestinatarios(prev => [...prev, { id: Date.now(), ruc: '', nombre: '', direccion: '', puntoLlegada: '', rucFound: null }]);
  };

  const removeDestinatario = (index) => {
    if (destinatarios.length === 1) return; // Minimum 1
    const updated = destinatarios.filter((_, i) => i !== index);
    setDestinatarios(updated);
    // Sync legacy fields to first remaining
    if (index === 0 && updated.length > 0) {
      setDestinatarioRuc(updated[0].ruc);
      setDestinatarioNombre(updated[0].nombre);
      setDestinatarioDireccion(updated[0].direccion);
      setPuntoLlegada(updated[0].puntoLlegada);
    }
  };

  // --- Bien modal ---
  const handleBienCodigoBlur = (codigo) => {
    setBienCodigo(codigo);
    setBienFound(null);
    if (!codigo.trim()) return;
    const product = getProductos().find(p => p.CODIGO === codigo.trim());
    if (product) {
      setBienDescripcion(product.DESCRIPCION || '');
      setBienUnidad(product.UNIDAD_MEDIDA || 'UNIDAD');
      setBienCodigoSubpartida(product.SUBPARTIDA || '');
      setBienFound(true);
    } else {
      setBienFound(false);
    }
  };

  const resetBienModal = () => {
    setBienActivo(false); setBienCodigo(''); setBienCodigoSUNAT('0799');
    setBienCodigoSubpartida(''); setBienCodigoGT(''); setBienDescripcion('');
    setBienUnidad('UNIDAD'); setBienCantidad(1); setBienFound(null);
  };

  const addBien = () => {
    setBienes(prev => [...prev, {
      id: Date.now(),
      activo: bienActivo,
      codigo: bienCodigo,
      codigoSUNAT: bienCodigoSUNAT,
      codigoSubpartida: bienCodigoSubpartida,
      codigoGT: bienCodigoGT,
      descripcion: bienDescripcion,
      unidad: bienUnidad,
      cantidad: bienCantidad,
    }]);
    setShowBienModal(false);
    resetBienModal();
  };

  const removeBien = (id) => setBienes(prev => prev.filter(b => b.id !== id));

  // --- Vehículo modal ---
  const addVehiculo = () => {
    setVehiculos(prev => [...prev, {
      id: Date.now(),
      placa: vehPlaca,
      authEntidad: vehAuthEntidad,
      authNumero: vehAuthNumero,
    }]);
    setShowVehiculoModal(false);
    setVehPlaca(''); setVehAuthEntidad(''); setVehAuthNumero('');
  };

  const removeVehiculo = (id) => setVehiculos(prev => prev.filter(v => v.id !== id));

  // --- Conductor modal ---
  const handleCondDocBlur = (numDoc) => {
    setCondNumDoc(numDoc);
    setCondFound(null);
    if (!numDoc.trim()) return;
    // Conductores could be from transportistas sheet
    const transportista = getTransportistas().find(t => t.RUC === numDoc.trim());
    if (transportista) {
      setCondNombre(transportista.RAZON_SOCIAL || '');
      setCondFound(true);
    } else {
      setCondFound(false);
    }
  };

  const addConductor = () => {
    setConductores(prev => [...prev, {
      id: Date.now(),
      licencia: condLicencia,
      tipoDoc: condTipoDoc,
      numDoc: condNumDoc,
      nombre: condNombre,
    }]);
    setShowConductorModal(false);
    setCondLicencia(''); setCondNumDoc(''); setCondNombre(''); setCondFound(null);
  };

  const removeConductor = (id) => setConductores(prev => prev.filter(c => c.id !== id));

  // --- Transportista modal ---
  const handleTransRucBlur = (ruc) => {
    setTransRuc(ruc);
    setTransFound(null);
    if (!ruc.trim() || ruc.trim().length !== 11) return;
    const transportista = getTransportistas().find(t => t.RUC === ruc.trim());
    if (transportista) {
      setTransNombre(transportista.RAZON_SOCIAL || '');
      setTransDireccion(transportista.DIRECCION || '');
      setTransFound(true);
    } else {
      setTransFound(false);
    }
  };

  const addTransportista = () => {
    setTransportistas(prev => [...prev, {
      id: Date.now(),
      ruc: transRuc,
      nombre: transNombre,
      direccion: transDireccion,
    }]);
    setShowTransportistaModal(false);
    setTransRuc(''); setTransNombre(''); setTransDireccion(''); setTransFound(null);
  };

  // --- Document reference lookup (FIX 1) ---
  const handleVerDocumento = () => {
    setRefDocFound(null);
    setRefDocData(null);
    if (!refDocNum.trim()) return;

    const facturas = JSON.parse(sessionStorage.getItem('BD_FACTURAS') || '[]');
    const boletas = JSON.parse(sessionStorage.getItem('BD_BOLETAS') || '[]');
    const allDocs = [...facturas, ...boletas];

    const searchTerm = refDocNum.trim().toUpperCase().replace(/\s+/g, '');
    const search = searchTerm.replace(/-/g, '');

    console.log('Searching for:', searchTerm);
    console.log('Available facturas:', facturas.map(f => f.id || f.serie + '-' + f.numero));
    console.log('Available boletas:', boletas.map(b => b.id || b.serie + '-' + b.numero));

    const found = allDocs.find(doc => {
      const docId = (doc.id || doc.numero || (doc.serie + '-' + doc.numero) || '')
        .toString().toUpperCase().replace(/\s+/g, '').replace(/-/g, '');
      return docId === search || docId.includes(search) || search.includes(docId);
    });

    if (found) {
      setRefDocFound(true);
      setRefDocData(found);
      console.log('Document found:', JSON.stringify(found));
      setShowRefDocModal(true);
    } else {
      setRefDocFound(false);
    }
  };

  const handleCargarBienes = () => {
    if (!refDocData) return;
    console.log('Document found:', JSON.stringify(refDocData));
    const sourceItems = refDocData.products || refDocData.items || refDocData.detalle || refDocData.ítems || refDocData.itemsDetalle || [];
    console.log('Source items found:', sourceItems);
    if (!sourceItems || sourceItems.length === 0) {
      alert('Este documento no tiene items registrados para cargar.');
      return;
    }
    const bienesFromDoc = sourceItems.map((item, index) => ({
      id: Date.now() + index,
      activo: false,
      codigo: item.codigo || item.code || item.codigoProducto || item.CODIGO || '',
      codigoSUNAT: item.codigoSUNAT || '0799',
      codigoSubpartida: item.codigoSubpartida || item.SUBPARTIDA || '',
      codigoGT: item.codigoGT || '',
      descripcion: item.descripcion || item.description || item.nombre || item.detalle || item.DESCRIPCION || '',
      unidad: item.unidadMedida || item.unidad || item.unit || item.um || item.UNIDAD_MEDIDA || 'UNIDAD',
      cantidad: parseFloat(item.cantidad || item.quantity || item.CANTIDAD || 1),
    }));
    console.log('Bienes to load:', bienesFromDoc);
    // ACCUMULATE — add to existing bienes, do not replace
    setBienes(prevBienes => {
      const combined = [...prevBienes, ...bienesFromDoc];
      return combined;
    });
    const clientName = getClienteName(refDocData);
    const clientRuc = getClienteRUC(refDocData);
    if (clientName && clientName !== '-') setDestinatarioNombre(clientName);
    if (clientRuc && clientRuc !== '-') setDestinatarioRuc(clientRuc);
    setShowRefDocModal(false);
    // Show how many were added and total
    const newTotal = bienes.length + bienesFromDoc.length;
    alert(`Se agregaron ${bienesFromDoc.length} bien(es).\nTotal en la guia: ${newTotal} bien(es).`);
  };

  const removeTransportista = (id) => setTransportistas(prev => prev.filter(t => t.id !== id));

  // --- Validation ---
  const validateScreen1 = () => {
    if (!tipoGuia) { alert('Seleccione el tipo de guia'); return false; }
    if (!motivoTraslado) { alert('Seleccione el motivo de traslado'); return false; }
    return true;
  };

  const validateScreen2 = () => {
    if (!puntoPartida || puntoPartida.trim() === '') { alert('Ingrese el punto de partida'); return false; }
    if (!puntoLlegada || puntoLlegada.trim() === '') { alert('Ingrese el punto de llegada'); return false; }
    if (!fechaTraslado) { alert('Ingrese la fecha de inicio de traslado'); return false; }
    if (modalidadTransporte === 'privado') {
      if (!vehiculos || vehiculos.length === 0) { alert('Debe agregar al menos un vehiculo'); return false; }
      if (!conductores || conductores.length === 0) { alert('Debe agregar al menos un conductor'); return false; }
    }
    if (modalidadTransporte === 'publico') {
      if (!transportistas || transportistas.length === 0) { alert('Debe agregar al menos un transportista'); return false; }
    }
    return true;
  };

  // --- Emitir ---
  const handleEmitir = () => {
    // Generate ID ONLY at emission time
    const existing = JSON.parse(sessionStorage.getItem('BD_GUIAS_REMISION') || '[]');
    const nextNum = existing.length + 1;
    const newNumero = String(nextNum).padStart(8, '0');
    const newId = `${seriesPrefix}-${newNumero}`;
    const fechaEmision = new Date().toLocaleDateString('es-PE');

    const guiaCompleta = {
      // Identity
      id: newId,
      serie: seriesPrefix,
      numero: newNumero,
      series: seriesPrefix,
      number: newNumero,
      tipo: 'Guia de Remision',
      tipoGuia,

      // Fecha de emision
      fecha: fechaEmision,
      fechaEmision: fechaEmision,
      date: fechaEmision,

      // Motivo de traslado
      motivoTraslado,
      motivo: motivoLabel,
      motivoLabel,
      descripcionMotivo: descripcionMotivo || '',

      // Emisor
      rucRemitente,
      nombreRemitente,
      direccionRemitente,
      puntoPartida,

      // Fecha de traslado
      fechaTraslado,
      fechaInicioTraslado: fechaTraslado,

      // Destinatarios (array for multiple - IMPROVEMENT 2)
      destinatarios: destinatarios.map(d => ({
        ruc: d.ruc,
        nombre: d.nombre,
        direccion: d.direccion,
        puntoLlegada: d.puntoLlegada
      })),
      // Backward compatibility single fields
      cliente: destinatarios[0]?.nombre || '',
      nombreDestinatario: destinatarios[0]?.nombre || '',
      rucDestinatario: destinatarios[0]?.ruc || '',
      direccionDestinatario: destinatarios[0]?.direccion || '',
      puntoLlegada: destinatarios[0]?.puntoLlegada || '',

      // Documento de referencia
      documentoReferencia: refDocNum || '',
      refDocNum: refDocNum || '',

      // Bienes
      bienes: bienes,
      items: bienes,

      // Datos de la carga (IMPROVEMENT 3)
      unidadPesoBruto: unidadPesoBruto || 'KILOGRAMO',
      pesoBruto: pesoBruto || '',

      // Transporte
      modalidadTransporte,
      modalidad: modalidadTransporte === 'privado' ? 'Transporte Privado' : 'Transporte Publico',

      // Vehículos y conductores (Transporte Privado)
      vehiculos: vehiculos || [],
      conductores: conductores || [],

      // Transportistas (Transporte Público)
      transportistas: transportistas || [],

      // Extras
      tractoAcoplado,
      reqAutorizacion,
      authEspecial,
      indContenedor,
      indBulto,
      indPrecinto,
      indVehSecundario,
      codigoBienes,
      numVehSecundario,
      numeroBulto: indBulto ? codigoBienes : '',
      numeroContenedor: indContenedor ? codigoBienes : '',
      numeroPrecinto: indPrecinto ? codigoBienes : '',

      // Observaciones
      observaciones: observaciones || '',

      total: '-',
    };

    // Save ONLY here - single save at emission
    sessionStorage.setItem('BD_GUIAS_REMISION', JSON.stringify([...existing, guiaCompleta]));

    // Set as SINGLE SOURCE OF TRUTH for Screen 4, PDF, and verification
    setDocumentoEmitido(guiaCompleta);

    // Update state for emitted view
    setGuiaId(newId);
    setGuiaNumero(newNumero);
    setScreen(4);
  };

  // --- PDF ---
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
      pdf.save(`Guia_${documentoEmitido?.id || 'remision'}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const downloadXML = () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<DespatchAdvice xmlns="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2">
  <ID>${seriesPrefix}-${guiaNumero || '00000000'}</ID>
  <IssueDate>${fechaTraslado}</IssueDate>
  <DespatchSupplierParty>
    <PartyName><Name>DEMO EMPRESA SAC</Name></PartyName>
    <PartyIdentification><ID>20123456789</ID></PartyIdentification>
  </DespatchSupplierParty>
  <DeliveryCustomerParty>
    <PartyName><Name>${destinatarioNombre}</Name></PartyName>
    <PartyIdentification><ID>${destinatarioRuc}</ID></PartyIdentification>
  </DeliveryCustomerParty>
  <Shipment>
    <Information>${motivoLabel}</Information>
    <OriginAddress><StreetName>${puntoPartida}</StreetName></OriginAddress>
    <DeliveryAddress><StreetName>${puntoLlegada}</StreetName></DeliveryAddress>
  </Shipment>
</DespatchAdvice>`;
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `GR_${seriesPrefix}-${guiaNumero || '00000000'}.xml`; a.click();
    URL.revokeObjectURL(url);
  };

  const inputCls = 'border px-2 py-1 text-xs w-full';
  const labelCls = 'text-xs font-medium text-sunat-darkGray';

  // Helper functions to get document fields with all possible variations
  const getClienteName = (doc) => doc.cliente || doc.clienteNombre || doc.razonSocial || doc.nombreCliente || doc.señores || doc.adquirente || doc.businessName || doc.customerName || doc.NOMBRE || '-';
  const getClienteRUC = (doc) => doc.rucCliente || doc.ruc || doc.clienteRuc || doc.documentoCliente || doc.numeroDocumento || doc.customerRuc || doc.customerDoc || '-';
  const getFecha = (doc) => doc.fecha || doc.fechaEmision || doc.date || doc.fechaEmisión || '-';
  const getTotalDoc = (doc) => { const val = doc.total || doc.importeTotal || doc.totalMonto || 0; return parseFloat(val).toFixed(2); };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        <div className="bg-sunat-navy text-white px-4 py-2 text-sm font-medium">
          Guia de Remision Electronica
        </div>

        {/* SCREEN 1 */}
        {screen === 1 && (
          <div className="bg-white border mt-4">
            <div className="bg-sunat-navy text-white px-4 py-2 text-xs font-medium">
              Emision de Guia de Remision
            </div>
            <div className="p-4 space-y-4">
              <div>
                <p className="text-xs font-medium mb-2">Que tipo de guia desea emitir?</p>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-xs">
                    <input type="radio" checked={tipoGuia === 'remitente'} onChange={() => setTipoGuia('remitente')} className="mr-1" />
                    Remitente
                  </label>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="radio" checked={tipoGuia === 'transportista'} onChange={() => setTipoGuia('transportista')} className="mr-1" />
                    Transportista
                  </label>
                </div>
              </div>
              <div>
                <label className={`${labelCls} block mb-1`}>Motivo de traslado</label>
                <select value={motivoTraslado} onChange={e => setMotivoTraslado(e.target.value)} className={`${inputCls} max-w-sm`}>
                  {MOTIVOS_TRASLADO.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label className={`${labelCls} block mb-1`}>Descripcion de motivo (opcional)</label>
                <textarea value={descripcionMotivo} onChange={e => setDescripcionMotivo(e.target.value)} className={`${inputCls} max-w-2xl`} rows={3} />
              </div>
            </div>
            <div className="flex justify-end gap-2 p-4 bg-sunat-lightGray border-t">
              <button onClick={() => { if (validateScreen1()) setScreen(2); }} className="bg-sunat-navy text-white px-4 py-2 text-xs">&#9654; Continuar</button>
              <button onClick={() => navigate('/dashboard')} className="bg-gray-500 text-white px-4 py-2 text-xs">&#10006; Cancelar</button>
            </div>
          </div>
        )}

        {/* SCREEN 2 */}
        {screen === 2 && (
          <div className="bg-white border mt-4">
            <div className="bg-sunat-navy text-white px-4 py-2 text-xs font-medium">
              Datos del Traslado
            </div>

            {/* Emisor - Punto de Partida with modal (IMPROVEMENT 1) */}
            <div className="p-3 border-b">
              <p className="text-xs font-bold text-sunat-navy mb-2">DATOS DEL EMISOR</p>
              <label className={`${labelCls} block mb-1`}>Punto de partida</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={puntoPartida}
                  readOnly
                  onClick={() => setShowPuntoPartidaModal(true)}
                  className={`${inputCls} cursor-pointer bg-gray-50`}
                  placeholder="Click para seleccionar punto de partida"
                />
                <button onClick={() => setShowPuntoPartidaModal(true)} className="bg-sunat-blue text-white px-3 py-1 text-xs">Seleccionar</button>
              </div>
            </div>

            {/* Destinatarios - Multiple destinations (IMPROVEMENT 2) */}
            <div className="p-3 border-b">
              <p className="text-xs font-bold text-sunat-navy mb-2">DATOS DEL(LOS) DESTINATARIO(S)</p>
              {destinatarios.map((dest, index) => (
                <div key={dest.id} className="border p-3 mb-3 bg-sunat-lightGray">
                  {destinatarios.length > 1 && (
                    <div className="flex justify-between items-center mb-2">
                      <p className="text-xs font-medium text-sunat-navy">Destinatario {index + 1}</p>
                      <button onClick={() => removeDestinatario(index)} className="text-red-600 text-xs">✖ Quitar</button>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={`${labelCls} block mb-1`}>RUC destinatario</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={dest.ruc}
                          onChange={e => updateDestinatario(index, 'ruc', e.target.value)}
                          onBlur={e => handleDestinatarioRucBlur(index, e.target.value)}
                          className={inputCls}
                          maxLength={11}
                        />
                        {dest.rucFound === true && <span className="text-green-600 text-xs">&#10003;</span>}
                        {dest.rucFound === false && <span className="text-orange-500 text-xs" title="RUC no encontrado">&#9888;</span>}
                      </div>
                    </div>
                    <div>
                      <label className={`${labelCls} block mb-1`}>Nombre destinatario</label>
                      <input
                        type="text"
                        value={dest.nombre}
                        onChange={e => updateDestinatario(index, 'nombre', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={`${labelCls} block mb-1`}>Direccion destinatario</label>
                      <input
                        type="text"
                        value={dest.direccion}
                        onChange={e => updateDestinatario(index, 'direccion', e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={`${labelCls} block mb-1`}>Punto de llegada</label>
                      <input
                        type="text"
                        value={dest.puntoLlegada}
                        onChange={e => updateDestinatario(index, 'puntoLlegada', e.target.value)}
                        className={inputCls}
                        placeholder="Direccion de llegada"
                      />
                    </div>
                  </div>
                </div>
              ))}
              <button onClick={addDestinatario} className="bg-sunat-blue text-white px-3 py-1 text-xs">+ Agregar destinatario</button>
            </div>

            {/* Documento de referencia */}
            <div className="p-3 border-b bg-sunat-lightGray">
              <p className="text-xs font-bold text-sunat-navy mb-2">Documento de referencia (opcional)</p>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className={`${labelCls} block mb-1`}>Numero de Factura/Boleta</label>
                  <input
                    type="text"
                    value={refDocNum}
                    onChange={e => { setRefDocNum(e.target.value); setRefDocFound(null); }}
                    className={inputCls}
                    placeholder="Ej: F001-00000001"
                  />
                </div>
                <button onClick={handleVerDocumento} className="bg-sunat-blue text-white px-3 py-1 text-xs whitespace-nowrap">&#128269; Ver documento</button>
                {refDocFound === false && <span className="text-orange-600 text-xs whitespace-nowrap">&#9888; Documento no encontrado en esta sesion</span>}
                {refDocFound === true && <span className="text-green-600 text-xs whitespace-nowrap">&#10003; Encontrado</span>}
              </div>
              <p className="text-xs text-sunat-darkGray mt-1">Formato: F001-00000001 o EB01-1</p>
              <p className="text-xs text-blue-600 mt-1">&#128161; Puedes cargar bienes de multiples facturas/boletas - se acumularan en la tabla.</p>
            </div>

            {/* Bienes a transportar */}
            <div className="p-3 border-b">
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs font-bold text-sunat-navy">Bienes a transportar</p>
                <button onClick={() => setShowBienModal(true)} className="bg-sunat-blue text-white px-3 py-1 text-xs">+ Agregar</button>
              </div>
              {bienes.length > 0 ? (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-sunat-navy text-white">
                      <th className="px-2 py-1 border w-8">N</th>
                      <th className="px-2 py-1 border">Codigo</th>
                      <th className="px-2 py-1 border">Cod. SUNAT</th>
                      <th className="px-2 py-1 border">Cod. GT</th>
                      <th className="px-2 py-1 border">Descripcion</th>
                      <th className="px-2 py-1 border">Unidad</th>
                      <th className="px-2 py-1 border w-16">Cantidad</th>
                      <th className="px-2 py-1 border w-12"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {bienes.map((b, i) => (
                      <tr key={b.id} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                        <td className="px-2 py-1 border text-center">{i + 1}</td>
                        <td className="px-2 py-1 border">{b.codigo}</td>
                        <td className="px-2 py-1 border">{b.codigoSUNAT}</td>
                        <td className="px-2 py-1 border">{b.codigoGT}</td>
                        <td className="px-2 py-1 border">{b.descripcion}</td>
                        <td className="px-2 py-1 border">{b.unidad}</td>
                        <td className="px-2 py-1 border text-right">{b.cantidad}</td>
                        <td className="px-2 py-1 border text-center"><button onClick={() => removeBien(b.id)} className="text-red-600">X</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-xs text-orange-600 py-2">No hay bienes agregados.</p>
              )}
            </div>

            {/* Datos generales de la carga (IMPROVEMENT 3) */}
            <div className="p-3 border-b">
              <p className="text-xs font-bold text-sunat-navy mb-2">Datos generales de la carga</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`${labelCls} block mb-1`}>Unidad de medida del peso bruto</label>
                  <select value={unidadPesoBruto} onChange={e => setUnidadPesoBruto(e.target.value)} className={inputCls}>
                    <option value="KILOGRAMO">KILOGRAMO</option>
                    <option value="TONELADAS">TONELADAS</option>
                  </select>
                </div>
                <div>
                  <label className={`${labelCls} block mb-1`}>Peso bruto total de la carga</label>
                  <input
                    type="number"
                    value={pesoBruto}
                    onChange={e => setPesoBruto(e.target.value)}
                    className={inputCls}
                    placeholder="Ej: 500"
                  />
                </div>
              </div>
            </div>

            {/* Datos de transporte */}
            <div className="p-3 border-b">
              <p className="text-xs font-bold text-sunat-navy mb-2">4. Datos de transporte</p>
              <label className={`${labelCls} block mb-1`}>Modalidad de traslado</label>
              <div className="flex gap-4 mb-3">
                <label className="flex items-center gap-1 text-xs">
                  <input type="radio" checked={modalidadTransporte === 'privado'} onChange={() => setModalidadTransporte('privado')} className="mr-1" />
                  Transporte Privado
                </label>
                <label className="flex items-center gap-1 text-xs">
                  <input type="radio" checked={modalidadTransporte === 'publico'} onChange={() => setModalidadTransporte('publico')} className="mr-1" />
                  Transporte Publico
                </label>
              </div>

              {modalidadTransporte === 'privado' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={tractoAcoplado} onChange={e => setTractoAcoplado(e.target.checked)} />
                      Tracto transportando acoplado
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={reqAutorizacion} onChange={e => setReqAutorizacion(e.target.checked)} />
                      Se requiere autorizacion especial de transporte
                    </label>
                    {reqAutorizacion && (
                      <div className="ml-6">
                        <label className={`${labelCls} block mb-1`}>Datos de la autorizacion especial (opcional)</label>
                        <input type="text" value={authEspecial} onChange={e => setAuthEspecial(e.target.value)} className={inputCls} />
                      </div>
                    )}
                  </div>

                  {/* Vehiculos */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <p className="text-xs font-medium">Datos del vehiculo:</p>
                      <button onClick={() => setShowVehiculoModal(true)} className="bg-sunat-blue text-white px-3 py-1 text-xs">+ Agregar</button>
                    </div>
                    {vehiculos.length > 0 ? (
                      <table className="w-full text-xs border-collapse">
                        <thead><tr className="bg-sunat-navy text-white">
                          <th className="px-2 py-1 border">Placa</th>
                          <th className="px-2 py-1 border">Entidad Auth.</th>
                          <th className="px-2 py-1 border">N Auth.</th>
                          <th className="px-2 py-1 border w-12"></th>
                        </tr></thead>
                        <tbody>
                          {vehiculos.map((v, i) => (
                            <tr key={v.id} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                              <td className="px-2 py-1 border">{v.placa}</td>
                              <td className="px-2 py-1 border">{v.authEntidad}</td>
                              <td className="px-2 py-1 border">{v.authNumero}</td>
                              <td className="px-2 py-1 border text-center"><button onClick={() => removeVehiculo(v.id)} className="text-red-600">X</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : <p className="text-xs text-orange-600">No hay vehiculos agregados.</p>}
                  </div>

                  {/* Conductores */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <p className="text-xs font-medium">Datos del conductor:</p>
                      <button onClick={() => setShowConductorModal(true)} className="bg-sunat-blue text-white px-3 py-1 text-xs">+ Agregar</button>
                    </div>
                    {conductores.length > 0 ? (
                      <table className="w-full text-xs border-collapse">
                        <thead><tr className="bg-sunat-navy text-white">
                          <th className="px-2 py-1 border">Licencia</th>
                          <th className="px-2 py-1 border">Tipo Doc</th>
                          <th className="px-2 py-1 border">N Doc</th>
                          <th className="px-2 py-1 border">Nombre</th>
                          <th className="px-2 py-1 border w-12"></th>
                        </tr></thead>
                        <tbody>
                          {conductores.map((c, i) => (
                            <tr key={c.id} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                              <td className="px-2 py-1 border">{c.licencia}</td>
                              <td className="px-2 py-1 border">{c.tipoDoc}</td>
                              <td className="px-2 py-1 border">{c.numDoc}</td>
                              <td className="px-2 py-1 border">{c.nombre}</td>
                              <td className="px-2 py-1 border text-center"><button onClick={() => removeConductor(c.id)} className="text-red-600">X</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : <p className="text-xs text-orange-600">No hay conductores agregados.</p>}
                  </div>
                </div>
              )}

              {modalidadTransporte === 'publico' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={reqAutorizacion} onChange={e => setReqAutorizacion(e.target.checked)} />
                      Se requiere autorizacion especial de transporte
                    </label>
                    {reqAutorizacion && (
                      <div className="ml-6">
                        <label className={`${labelCls} block mb-1`}>Datos de la autorizacion especial (opcional)</label>
                        <input type="text" value={authEspecial} onChange={e => setAuthEspecial(e.target.value)} className={inputCls} />
                      </div>
                    )}
                  </div>

                  {/* Transportista */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <p className="text-xs font-medium">Datos del transportista:</p>
                      <button onClick={() => setShowTransportistaModal(true)} className="bg-sunat-blue text-white px-3 py-1 text-xs">+ Agregar</button>
                    </div>
                    {transportistas.length > 0 ? (
                      <table className="w-full text-xs border-collapse">
                        <thead><tr className="bg-sunat-navy text-white">
                          <th className="px-2 py-1 border">RUC</th>
                          <th className="px-2 py-1 border">Razon Social</th>
                          <th className="px-2 py-1 border w-12"></th>
                        </tr></thead>
                        <tbody>
                          {transportistas.map((t, i) => (
                            <tr key={t.id} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                              <td className="px-2 py-1 border">{t.ruc}</td>
                              <td className="px-2 py-1 border">{t.nombre}</td>
                              <td className="px-2 py-1 border text-center"><button onClick={() => removeTransportista(t.id)} className="text-red-600">X</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : <p className="text-xs text-orange-600">No hay transportistas agregados.</p>}
                  </div>
                </div>
              )}

              {/* Fecha e indicadores */}
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className={`${labelCls} block mb-1`}>Fecha de inicio de traslado</label>
                  <input type="date" value={fechaTraslado} onChange={e => setFechaTraslado(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={`${labelCls} block mb-1`}>Dato de codigo de bienes al transportar</label>
                  <input type="number" value={codigoBienes} onChange={e => setCodigoBienes(e.target.value)} className={inputCls} />
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" checked={indContenedor} onChange={e => setIndContenedor(e.target.checked)} /> Numero de contenedor</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={indBulto} onChange={e => setIndBulto(e.target.checked)} /> Numero de bulto</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={indPrecinto} onChange={e => setIndPrecinto(e.target.checked)} /> Numero de precinto</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={indVehSecundario} onChange={e => setIndVehSecundario(e.target.checked)} /> Indicador de vehiculo secundario</label>
                {indVehSecundario && (
                  <div className="col-span-2">
                    <label className={`${labelCls} block mb-1`}>Numero de vehiculo secundario</label>
                    <input type="text" value={numVehSecundario} onChange={e => setNumVehSecundario(e.target.value)} className={inputCls} />
                  </div>
                )}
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

        {/* Ref Doc Preview Modal (FIX 1) */}
        {showRefDocModal && refDocData && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[560px] max-h-[85vh] overflow-y-auto">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Vista previa del documento</div>
              <div className="p-4 text-xs space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div><span className="font-medium">Documento:</span> {refDocData.id || `${refDocData.serie || refDocData.SERIE || refDocData.series}-${refDocData.numero || refDocData.NUMERO || refDocData.number}`}</div>
                  <div><span className="font-medium">Fecha:</span> {getFecha(refDocData)}</div>
                  <div><span className="font-medium">Cliente:</span> {getClienteName(refDocData)}</div>
                  <div><span className="font-medium">RUC:</span> {getClienteRUC(refDocData)}</div>
                  <div><span className="font-medium">Total:</span> {getTotalDoc(refDocData)}</div>
                </div>
                {(refDocData.products || refDocData.items || refDocData.detalle || refDocData.ítems || refDocData.itemsDetalle || []).length > 0 && (
                  <div>
                    <p className="font-medium mb-1">Items:</p>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="bg-sunat-navy text-white">
                          <th className="px-2 py-1 border">Codigo</th>
                          <th className="px-2 py-1 border">Descripcion</th>
                          <th className="px-2 py-1 border">Unidad</th>
                          <th className="px-2 py-1 border w-16">Cantidad</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(refDocData.products || refDocData.items || refDocData.detalle || refDocData.ítems || refDocData.itemsDetalle || []).map((item, i) => (
                          <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                            <td className="px-2 py-1 border">{item.codigo || item.code || item.codigoProducto || item.CODIGO || ''}</td>
                            <td className="px-2 py-1 border">{item.descripcion || item.description || item.nombre || item.detalle || item.DESCRIPCION || ''}</td>
                            <td className="px-2 py-1 border">{item.unidadMedida || item.unidad || item.unit || item.um || item.UNIDAD_MEDIDA || 'UNIDAD'}</td>
                            <td className="px-2 py-1 border text-right">{item.cantidad || item.quantity || item.CANTIDAD || 1}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={handleCargarBienes} className="bg-sunat-navy text-white px-4 py-2">&#10004; Agregar bienes a la guia</button>
                <button onClick={() => setShowRefDocModal(false)} className="bg-gray-500 text-white px-4 py-2">&#10006; Cerrar</button>
              </div>
            </div>
          </div>
        )}

        {/* Bien Modal */}
        {/* Punto de Partida Modal (IMPROVEMENT 1) */}
        {showPuntoPartidaModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[600px]">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Seleccionar Punto de Partida</div>
              <div className="p-4 space-y-3 text-xs">
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="puntoPartidaOption"
                      checked={puntoPartidaOption === 'remitente'}
                      onChange={() => setPuntoPartidaOption('remitente')}
                    />
                    <span>Establecimiento del Remitente</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="puntoPartidaOption"
                      checked={puntoPartidaOption === 'tercero'}
                      onChange={() => setPuntoPartidaOption('tercero')}
                    />
                    <span>Establecimiento de un tercero inscrito en el RUC</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="puntoPartidaOption"
                      checked={puntoPartidaOption === 'otra'}
                      onChange={() => setPuntoPartidaOption('otra')}
                    />
                    <span>Otra direccion</span>
                  </label>
                </div>

                {puntoPartidaOption === 'remitente' && (
                  <div className="bg-sunat-lightGray p-3 border">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-1">Tipo</th>
                          <th className="text-left py-1">Ubigeo</th>
                          <th className="text-left py-1">Domicilio</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="py-1">DOMICILIO FISCAL</td>
                          <td className="py-1">150101</td>
                          <td className="py-1">{direccionRemitente}</td>
                        </tr>
                      </tbody>
                    </table>
                    <button
                      onClick={handleConfirmPuntoPartida}
                      className="mt-3 bg-sunat-blue text-white px-3 py-1 text-xs"
                    >
                      Agregar
                    </button>
                  </div>
                )}

                {puntoPartidaOption === 'tercero' && (
                  <div className="bg-sunat-lightGray p-3 border space-y-2">
                    <label className="block mb-1">RUC del tercero:</label>
                    <input
                      type="text"
                      className="border px-2 py-1 w-full"
                      placeholder="Ingrese RUC"
                      maxLength={11}
                    />
                    <p className="text-orange-600">Funcionalidad en desarrollo</p>
                  </div>
                )}

                {puntoPartidaOption === 'otra' && (
                  <div className="bg-sunat-lightGray p-3 border space-y-2">
                    <label className="block mb-1">Ingrese la direccion:</label>
                    <input
                      type="text"
                      value={puntoPartidaManual}
                      onChange={e => setPuntoPartidaManual(e.target.value)}
                      className="border px-2 py-1 w-full"
                      placeholder="Av. Principal 123, Lima"
                    />
                    <button
                      onClick={handleConfirmPuntoPartida}
                      disabled={!puntoPartidaManual.trim()}
                      className="mt-2 bg-sunat-blue text-white px-3 py-1 text-xs disabled:opacity-50"
                    >
                      Agregar
                    </button>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={() => setShowPuntoPartidaModal(false)} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {showBienModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[560px] max-h-[90vh] overflow-y-auto">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Agregar Bien</div>
              <div className="p-4 space-y-3 text-xs">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={bienActivo} onChange={e => setBienActivo(e.target.checked)} />
                  El bien es un activo inmovilizado
                </label>
                <div>
                  <label className="block mb-1">Codigo del bien:</label>
                  <div className="flex items-center gap-1">
                    <input type="text" value={bienCodigo} onChange={e => setBienCodigo(e.target.value)} onBlur={e => handleBienCodigoBlur(e.target.value)} className="border px-2 py-1 w-full" />
                    {bienFound === true && <span className="text-green-600">&#10003;</span>}
                    {bienFound === false && <span className="text-orange-500">&#9888;</span>}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="block mb-1">Codigo de producto SUNAT:</label><input type="text" value={bienCodigoSUNAT} onChange={e => setBienCodigoSUNAT(e.target.value)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">Codigo de subpartida nacional:</label><input type="text" value={bienCodigoSubpartida} onChange={e => setBienCodigoSubpartida(e.target.value)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">Codigo GT:</label><input type="text" value={bienCodigoGT} onChange={e => setBienCodigoGT(e.target.value)} className="border px-2 py-1 w-full" /></div>
                  <div><label className="block mb-1">Unidad de medida:</label>
                    <select value={bienUnidad} onChange={e => setBienUnidad(e.target.value)} className="border px-2 py-1 w-full">
                      {UNIDADES_MEDIDA.map(u => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                  <div><label className="block mb-1">Cantidad:</label><input type="number" min="1" value={bienCantidad} onChange={e => setBienCantidad(parseInt(e.target.value) || 1)} className="border px-2 py-1 w-full" /></div>
                </div>
                <div><label className="block mb-1">Descripcion detallada del bien:</label><textarea value={bienDescripcion} onChange={e => setBienDescripcion(e.target.value)} className="border px-2 py-1 w-full" rows={2} /></div>
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={addBien} disabled={!bienDescripcion.trim() || bienCantidad <= 0} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">&#10004; Agregar</button>
                <button onClick={() => { setShowBienModal(false); resetBienModal(); }} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* Vehiculo Modal */}
        {showVehiculoModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[480px]">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Agregar Vehiculo</div>
              <div className="p-4 space-y-3 text-xs">
                <div><label className="block mb-1">Numero de placa:</label><input type="text" value={vehPlaca} onChange={e => setVehPlaca(e.target.value.toUpperCase())} className="border px-2 py-1 w-full" placeholder="EJORA" /></div>
                <div><label className="block mb-1">Entidad emisora de la autorizacion:</label><input type="text" value={vehAuthEntidad} onChange={e => setVehAuthEntidad(e.target.value)} className="border px-2 py-1 w-full" /></div>
                <div><label className="block mb-1">Numero de autorizacion:</label><input type="text" value={vehAuthNumero} onChange={e => setVehAuthNumero(e.target.value)} className="border px-2 py-1 w-full" /></div>
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={addVehiculo} disabled={!vehPlaca.trim()} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">&#10004; Agregar</button>
                <button onClick={() => setShowVehiculoModal(false)} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* Conductor Modal */}
        {showConductorModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[480px]">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Agregar Conductor</div>
              <div className="p-4 space-y-3 text-xs">
                <div><label className="block mb-1">Numero de licencia de conducir:</label><input type="text" value={condLicencia} onChange={e => setCondLicencia(e.target.value)} className="border px-2 py-1 w-full" placeholder="FLORA" /></div>
                <div><label className="block mb-1">Tipo de documento de identidad:</label>
                  <select value={condTipoDoc} onChange={e => setCondTipoDoc(e.target.value)} className="border px-2 py-1 w-full">
                    <option>DNI</option><option>CE</option><option>Pasaporte</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1">Numero de documento de identidad:</label>
                  <div className="flex items-center gap-1">
                    <input type="text" value={condNumDoc} onChange={e => setCondNumDoc(e.target.value)} onBlur={e => handleCondDocBlur(e.target.value)} className="border px-2 py-1 w-full" />
                    {condFound === true && <span className="text-green-600">&#10003;</span>}
                    {condFound === false && <span className="text-orange-500">&#9888;</span>}
                  </div>
                </div>
                <div><label className="block mb-1">Apellidos y Nombres:</label><input type="text" value={condNombre} onChange={e => setCondNombre(e.target.value)} className="border px-2 py-1 w-full" /></div>
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={addConductor} disabled={!condLicencia.trim() || !condNumDoc.trim() || !condNombre.trim()} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">&#10004; Agregar</button>
                <button onClick={() => setShowConductorModal(false)} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* Transportista Modal */}
        {showTransportistaModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white border-sunat-navy border-2 w-[480px]">
              <div className="bg-sunat-navy text-white px-4 py-2 font-medium">Agregar Transportista</div>
              <div className="p-4 space-y-3 text-xs">
                <div>
                  <label className="block mb-1">Numero de RUC del transportista:</label>
                  <div className="flex items-center gap-1">
                    <input type="text" value={transRuc} onChange={e => setTransRuc(e.target.value)} onBlur={e => handleTransRucBlur(e.target.value)} className="border px-2 py-1 w-full" maxLength={11} />
                    {transFound === true && <span className="text-green-600">&#10003;</span>}
                    {transFound === false && <span className="text-orange-500" title="RUC no encontrado">&#9888;</span>}
                  </div>
                  {transFound === false && <p className="text-orange-500 mt-1">&#9888; RUC no encontrado. Puede ingresar los datos manualmente.</p>}
                </div>
                <div><label className="block mb-1">Razon Social:</label><input type="text" value={transNombre} onChange={e => setTransNombre(e.target.value)} className="border px-2 py-1 w-full" /></div>
                <div><label className="block mb-1">Direccion:</label><input type="text" value={transDireccion} onChange={e => setTransDireccion(e.target.value)} className="border px-2 py-1 w-full" /></div>
              </div>
              <div className="flex justify-end gap-2 p-3 border-t bg-sunat-lightGray">
                <button onClick={addTransportista} disabled={!transRuc.trim() || !transNombre.trim()} className="bg-sunat-navy text-white px-4 py-2 disabled:opacity-50">&#10004; Agregar</button>
                <button onClick={() => { setShowTransportistaModal(false); setTransRuc(''); setTransNombre(''); setTransDireccion(''); setTransFound(null); }} className="bg-gray-500 text-white px-4 py-2">&#10006; Cancelar</button>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 3: Preliminar */}
        {screen === 3 && (
          <div className="bg-white border mt-4">
            <h3 className="text-sm font-bold text-center py-3 border-b bg-sunat-lightGray">
              PRELIMINAR DE GUIA DE REMISION ELECTRONICA
            </h3>

            <div className="border-b">
              <div className="grid grid-cols-2">
                <div className="p-3 border-r">
                  <p className="font-bold text-sm">{nombreRemitente}</p>
                  <p className="text-xs">{nombreRemitente}</p>
                  <p className="text-xs">{direccionRemitente}</p>
                </div>
                <div className="p-3 border-l-4 border-sunat-navy bg-sunat-lightGray text-center">
                  <p className="font-bold text-sunat-navy text-sm">GUIA DE REMISION</p>
                  <p className="font-bold text-sunat-navy text-sm">ELECTRONICA - {tipoGuia === 'remitente' ? 'Remitente' : 'Transportista'}</p>
                  <p className="text-xs mt-1">RUC: {rucRemitente}</p>
                  <p className="font-bold text-sunat-navy text-base mt-1">{seriesPrefix}-{guiaNumero || '(se asignara al emitir)'}</p>
                </div>
              </div>
            </div>

            <div className="p-3 text-xs border-b">
              <div className="flex justify-between mb-2">
                <p><span className="font-medium">Fecha de Emision:</span> {today}</p>
                <p><span className="font-medium">Tipo de Moneda:</span> SOLES</p>
              </div>
            </div>

            <div className="p-3 text-xs border-b grid grid-cols-2 gap-4">
              <div>
                <p className="font-medium text-sunat-navy mb-1">Datos del emisor:</p>
                <p>RUC: {rucRemitente}</p>
                <p><span className="font-medium">Punto de Partida:</span> {puntoPartida}</p>
                <p><span className="font-medium">Fecha de traslado:</span> {formatDate(fechaTraslado)}</p>
              </div>
              <div>
                <p className="font-medium text-sunat-navy mb-1">Datos del(los) Destinatario(s):</p>
                {destinatarios.map((dest, i) => (
                  <div key={dest.id} className={i > 0 ? 'mt-2 pt-2 border-t' : ''}>
                    {destinatarios.length > 1 && <p className="font-medium">Destinatario {i + 1}:</p>}
                    <p>{dest.nombre}</p>
                    <p>RUC: {dest.ruc}</p>
                    <p><span className="font-medium">Punto de llegada:</span> {dest.puntoLlegada}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 text-xs border-b">
              <p><span className="font-medium">Motivo de traslado:</span> {motivoLabel}</p>
              {refDocNum && <p><span className="font-medium">Documento relacionado:</span> {refDocNum}</p>}
            </div>

            <div className="p-3 border-b">
              <p className="text-xs font-medium text-sunat-navy mb-2">Bienes a transportar:</p>
              <table className="w-full text-xs border-collapse">
                <thead><tr className="bg-sunat-navy text-white">
                  <th className="px-2 py-1 border w-8">N</th>
                  <th className="px-2 py-1 border">Codigo</th>
                  <th className="px-2 py-1 border">Cod. SUNAT</th>
                  <th className="px-2 py-1 border">Cod. GT</th>
                  <th className="px-2 py-1 border">Cod. Subpartida</th>
                  <th className="px-2 py-1 border">Unidad</th>
                  <th className="px-2 py-1 border w-16">Cantidad</th>
                  <th className="px-2 py-1 border">Descripcion</th>
                </tr></thead>
                <tbody>
                  {bienes.map((b, i) => (
                    <tr key={b.id} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                      <td className="px-2 py-1 border text-center">{i + 1}</td>
                      <td className="px-2 py-1 border">{b.codigo}</td>
                      <td className="px-2 py-1 border">{b.codigoSUNAT}</td>
                      <td className="px-2 py-1 border">{b.codigoGT}</td>
                      <td className="px-2 py-1 border">{b.codigoSubpartida}</td>
                      <td className="px-2 py-1 border">{b.unidad}</td>
                      <td className="px-2 py-1 border text-right">{b.cantidad}</td>
                      <td className="px-2 py-1 border">{b.descripcion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(pesoBruto || unidadPesoBruto) && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos de la carga:</p>
                <p><span className="font-medium">Unidad de Medida del Peso Bruto:</span> {unidadPesoBruto}</p>
                <p><span className="font-medium">Peso Bruto total de la carga:</span> {pesoBruto || '-'}</p>
              </div>
            )}

            <div className="p-3 text-xs border-b space-y-1">
              <p className="font-medium text-sunat-navy mb-1">Datos del traslado:</p>
              <p><span className="font-medium">Modalidad de traslado:</span> {modalidadTransporte === 'privado' ? 'Transporte Privado' : 'Transporte Publico'}</p>
              <p><span className="font-medium">Indicador de traslado programado:</span> No</p>
              <p><span className="font-medium">Indicador de retorno de vehiculo de categoria M1 o L:</span> No</p>
              <p><span className="font-medium">Indicador de sistema de rastreo:</span> No</p>
            </div>

            {vehiculos.length > 0 && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos de los vehiculos:</p>
                {vehiculos.map((v, i) => (
                  <p key={v.id}>{i === 0 ? 'Principal' : `Secundario ${i}`}: {v.placa} {v.authEntidad} {v.authNumero}</p>
                ))}
              </div>
            )}

            {conductores.length > 0 && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos de los conductores:</p>
                {conductores.map((c, i) => (
                  <p key={c.id}>{i === 0 ? 'Principal' : `Secundario ${i}`}: {c.tipoDoc} {c.numDoc} {c.nombre}</p>
                ))}
              </div>
            )}

            {transportistas.length > 0 && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos del transportista:</p>
                {transportistas.map(t => <p key={t.id}>RUC: {t.ruc} {t.nombre}</p>)}
              </div>
            )}

            {observaciones && observaciones.trim() !== '' && (
              <div className="p-3 text-xs border-b">
                <p><span className="font-medium">Observaciones:</span> {observaciones}</p>
              </div>
            )}

            <div className="p-3 border-b">
              <label className={`${labelCls} block mb-1`}>Observaciones (opcional)</label>
              <textarea value={observaciones} onChange={e => setObservaciones(e.target.value)} className={inputCls} rows={2} />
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
              GUIA DE REMISION ELECTRONICA EMITIDA
            </h3>

            <div className="border-b">
              <div className="grid grid-cols-2">
                <div className="p-3 border-r">
                  <p className="font-bold text-sm">{documentoEmitido?.nombreRemitente}</p>
                  <p className="text-xs">{documentoEmitido?.nombreRemitente}</p>
                  <p className="text-xs">{documentoEmitido?.direccionRemitente}</p>
                </div>
                <div className="p-3 border-l-4 border-sunat-navy bg-sunat-lightGray text-center">
                  <p className="font-bold text-sunat-navy text-sm">GUIA DE REMISION</p>
                  <p className="font-bold text-sunat-navy text-sm">ELECTRONICA - {documentoEmitido?.tipoGuia === 'remitente' ? 'Remitente' : 'Transportista'}</p>
                  <p className="text-xs mt-1">RUC: {documentoEmitido?.rucRemitente}</p>
                  <p className="font-bold text-sunat-navy text-base mt-1">{getCorrelativo(documentoEmitido)}</p>
                </div>
              </div>
            </div>

            <div className="p-3 text-xs border-b">
              <div className="flex justify-between mb-2">
                <p><span className="font-medium">Fecha de Emision:</span> {documentoEmitido?.fechaEmision}</p>
                <p><span className="font-medium">Tipo de Moneda:</span> SOLES</p>
              </div>
            </div>

            <div className="p-3 text-xs border-b grid grid-cols-2 gap-4">
              <div>
                <p className="font-medium text-sunat-navy mb-1">Datos del emisor:</p>
                <p>RUC: {documentoEmitido?.rucRemitente}</p>
                <p><span className="font-medium">Punto de Partida:</span> {documentoEmitido?.puntoPartida}</p>
                <p><span className="font-medium">Fecha de traslado:</span> {formatDate(documentoEmitido?.fechaTraslado)}</p>
              </div>
              <div>
                <p className="font-medium text-sunat-navy mb-1">Datos del(los) Destinatario(s):</p>
                {(documentoEmitido?.destinatarios || []).map((dest, i) => (
                  <div key={i} className={i > 0 ? 'mt-2 pt-2 border-t' : ''}>
                    {(documentoEmitido?.destinatarios?.length || 0) > 1 && <p className="font-medium">Destinatario {i + 1}:</p>}
                    <p>{dest.nombre}</p>
                    <p>RUC: {dest.ruc}</p>
                    <p><span className="font-medium">Punto de llegada:</span> {dest.puntoLlegada}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 text-xs border-b">
              <p><span className="font-medium">Motivo de traslado:</span> {documentoEmitido?.motivoLabel || documentoEmitido?.motivo}</p>
              {documentoEmitido?.refDocNum && <p><span className="font-medium">Documento relacionado:</span> {documentoEmitido?.refDocNum}</p>}
            </div>

            <div className="p-3 border-b">
              <p className="text-xs font-medium text-sunat-navy mb-2">Bienes a transportar:</p>
              <table className="w-full text-xs border-collapse">
                <thead><tr className="bg-sunat-navy text-white">
                  <th className="px-2 py-1 border w-8">N</th>
                  <th className="px-2 py-1 border">Codigo</th>
                  <th className="px-2 py-1 border">Cod. SUNAT</th>
                  <th className="px-2 py-1 border">Cod. GT</th>
                  <th className="px-2 py-1 border">Cod. Subpartida</th>
                  <th className="px-2 py-1 border">Unidad</th>
                  <th className="px-2 py-1 border w-16">Cantidad</th>
                  <th className="px-2 py-1 border">Descripcion</th>
                </tr></thead>
                <tbody>
                  {(documentoEmitido?.bienes || []).map((b, i) => (
                    <tr key={b.id || i} className={i % 2 === 0 ? 'bg-white' : 'bg-sunat-lightGray'}>
                      <td className="px-2 py-1 border text-center">{i + 1}</td>
                      <td className="px-2 py-1 border">{b.codigo}</td>
                      <td className="px-2 py-1 border">{b.codigoSUNAT}</td>
                      <td className="px-2 py-1 border">{b.codigoGT}</td>
                      <td className="px-2 py-1 border">{b.codigoSubpartida}</td>
                      <td className="px-2 py-1 border">{b.unidad}</td>
                      <td className="px-2 py-1 border text-right">{b.cantidad}</td>
                      <td className="px-2 py-1 border">{b.descripcion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(documentoEmitido?.pesoBruto || documentoEmitido?.unidadPesoBruto) && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos de la carga:</p>
                <p><span className="font-medium">Unidad de Medida del Peso Bruto:</span> {documentoEmitido?.unidadPesoBruto}</p>
                <p><span className="font-medium">Peso Bruto total de la carga:</span> {documentoEmitido?.pesoBruto || '-'}</p>
              </div>
            )}

            <div className="p-3 text-xs border-b space-y-1">
              <p className="font-medium text-sunat-navy mb-1">Datos del traslado:</p>
              <p><span className="font-medium">Modalidad de traslado:</span> {documentoEmitido?.modalidad || (documentoEmitido?.modalidadTransporte === 'privado' ? 'Transporte Privado' : 'Transporte Publico')}</p>
              <p><span className="font-medium">Indicador de traslado programado:</span> No</p>
              <p><span className="font-medium">Indicador de retorno de vehiculo de categoria M1 ou L:</span> No</p>
              <p><span className="font-medium">Indicador de sistema de rastreo:</span> No</p>
            </div>

            {(documentoEmitido?.vehiculos || []).length > 0 && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos de los vehiculos:</p>
                {documentoEmitido.vehiculos.map((v, i) => (
                  <p key={v.id || i}>{i === 0 ? 'Principal' : `Secundario ${i}`}: {v.placa} {v.authEntidad} {v.authNumero}</p>
                ))}
              </div>
            )}

            {(documentoEmitido?.conductores || []).length > 0 && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos de los conductores:</p>
                {documentoEmitido.conductores.map((c, i) => (
                  <p key={c.id || i}>{i === 0 ? 'Principal' : `Secundario ${i}`}: {c.tipoDoc} {c.numDoc} {c.nombre}</p>
                ))}
              </div>
            )}

            {(documentoEmitido?.transportistas || []).length > 0 && (
              <div className="p-3 text-xs border-b">
                <p className="font-medium text-sunat-navy mb-1">Datos del transportista:</p>
                {documentoEmitido.transportistas.map(t => <p key={t.id}>RUC: {t.ruc} {t.nombre}</p>)}
              </div>
            )}

            {documentoEmitido?.observaciones && documentoEmitido.observaciones.trim() !== '' && (
              <div className="p-3 text-xs border-b">
                <p><span className="font-medium">Observaciones:</span> {documentoEmitido.observaciones}</p>
              </div>
            )}

            {/* QR placeholder */}
            <div className="p-4 flex justify-center border-b">
              <div className="w-24 h-24 border-2 border-sunat-navy flex items-center justify-center text-xs font-bold text-sunat-navy">
                QR
              </div>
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

export default DeliveryNotePage;
