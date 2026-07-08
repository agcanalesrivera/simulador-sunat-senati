import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { useSunat } from '../context/SunatContext';
import * as XLSX from 'xlsx';

// Required sheet names
const REQUIRED_SHEETS = ['MI_EMPRESA', 'CLIENTES_EMPRESAS', 'CLIENTES_PERSONAS', 'PRODUCTOS', 'TRANSPORTISTAS'];

// Parse data using header: 1 approach to handle merged cells in rows 1-2
// Structure: Row 1 = title, Row 2 = warning, Row 3 = headers, Row 4+ = data
const parseSheetData = (worksheet) => {
  const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
  if (rawData.length < 4) return []; // Need at least 4 rows

  const headers = rawData[2]; // Row 3 (0-indexed: 2) = actual column headers
  const dataRows = rawData.slice(3); // Row 4 onwards = actual data

  const parsedRows = dataRows
    .filter(row => row.some(cell => cell !== '' && cell !== undefined)) // skip blank rows
    .map(row => {
      const obj = {};
      headers.forEach((header, i) => {
        if (header && header !== '') {
          obj[header] = String(row[i] ?? '').trim();
        }
      });
      return obj;
    });

  return parsedRows;
};

// Normalize functions (same as Login)
const normalizeMiEmpresa = (data) => {
  if (!data || data.length === 0) return null;
  const row = data[0];
  return {
    RUC: String(row.RUC || row['ruc'] || '').trim(),
    RAZON_SOCIAL: String(row.RAZON_SOCIAL || row['razon_social'] || row['Razon Social'] || '').trim(),
    DIRECCION: String(row.DIRECCION || row['direccion'] || row['Direccion'] || '').trim(),
    USUARIO: String(row.USUARIO || row['usuario'] || row['Usuario'] || '').trim(),
    CLAVE: String(row.CLAVE || row['clave'] || row['Clave'] || '').trim(),
  };
};

const normalizeClientesEmpresas = (data) => {
  return data.map(row => ({
    RUC: String(row.RUC || row['ruc'] || '').trim(),
    RAZON_SOCIAL: String(row.RAZON_SOCIAL || row['razon_social'] || row['Razon Social'] || '').trim(),
    DIRECCION: String(row.DIRECCION || row['direccion'] || row['Direccion'] || '').trim(),
  })).filter(row => row.RUC && row.RAZON_SOCIAL);
};

const normalizeClientesPersonas = (data) => {
  return data.map(row => ({
    DNI: String(row.DNI || row['dni'] || row['Documento'] || '').trim(),
    NOMBRES_COMPLETOS: String(row.NOMBRES_COMPLETOS || row['nombres_completos'] || row['Nombres'] || row['Nombre'] || '').trim(),
    DIRECCION: String(row.DIRECCION || row['direccion'] || row['Direccion'] || '').trim(),
  })).filter(row => row.DNI && row.NOMBRES_COMPLETOS);
};

const normalizeProductos = (data) => {
  return data.map(row => ({
    CODIGO: String(row.CODIGO || row['codigo'] || row['Codigo'] || '').trim(),
    DESCRIPCION: String(row.DESCRIPCION || row['descripcion'] || row['Descripcion'] || '').trim(),
    VALOR_UNITARIO: parseFloat(row.VALOR_UNITARIO || row['valor_unitario'] || row['Valor Unitario'] || 0) || 0,
    UNIDAD_MEDIDA: String(row.UNIDAD_MEDIDA || row['unidad_medida'] || row['Unidad Medida'] || 'UNIDAD').trim(),
    TIPO: String(row.TIPO || row['tipo'] || row['Tipo'] || 'BIEN').toUpperCase().trim(),
    IGV_TYPE: String(row.IGV_TYPE || row['igv_type'] || row['IGV Type'] || '18').toUpperCase().trim(),
  })).filter(row => row.CODIGO && row.DESCRIPCION);
};

const normalizeTransportistas = (data) => {
  return data.map(row => ({
    RUC: String(row.RUC || row['ruc'] || '').trim(),
    RAZON_SOCIAL: String(row.RAZON_SOCIAL || row['razon_social'] || row['Razon Social'] || '').trim(),
    DIRECCION: String(row.DIRECCION || row['direccion'] || row['Direccion'] || '').trim(),
  })).filter(row => row.RUC && row.RAZON_SOCIAL);
};

function Dashboard() {
  const [showImportModal, setShowImportModal] = useState(false);
  const [importStatus, setImportStatus] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const { user, empresaActual } = useSunat();

  const getCounts = () => {
    return {
      clientesEmpresas: JSON.parse(sessionStorage.getItem('SIM_CLIENTES_EMPRESAS') || '[]').length,
      clientesPersonas: JSON.parse(sessionStorage.getItem('SIM_CLIENTES_PERSONAS') || '[]').length,
      productos: JSON.parse(sessionStorage.getItem('SIM_PRODUCTOS') || '[]').length,
      transportistas: JSON.parse(sessionStorage.getItem('SIM_TRANSPORTISTAS') || '[]').length,
    };
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImportStatus(null);
    setImportPreview(null);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });

      const presentSheets = workbook.SheetNames;
      const missingSheets = REQUIRED_SHEETS.filter(s => !presentSheets.includes(s));

      if (missingSheets.length > 0) {
        setImportStatus({
          type: 'error',
          message: `Faltan las siguientes hojas: ${missingSheets.join(', ')}`
        });
        return;
      }

      const miEmpresaSheet = workbook.Sheets['MI_EMPRESA'];
      const clientesEmpresasSheet = workbook.Sheets['CLIENTES_EMPRESAS'];
      const clientesPersonasSheet = workbook.Sheets['CLIENTES_PERSONAS'];
      const productosSheet = workbook.Sheets['PRODUCTOS'];
      const transportistasSheet = workbook.Sheets['TRANSPORTISTAS'];

      const miEmpresaRaw = parseSheetData(miEmpresaSheet);
      const clientesEmpresasRaw = parseSheetData(clientesEmpresasSheet);
      const clientesPersonasRaw = parseSheetData(clientesPersonasSheet);
      const productosRaw = parseSheetData(productosSheet);
      const transportistasRaw = parseSheetData(transportistasSheet);

      const miEmpresa = normalizeMiEmpresa(miEmpresaRaw);
      const clientesEmpresas = normalizeClientesEmpresas(clientesEmpresasRaw);
      const clientesPersonas = normalizeClientesPersonas(clientesPersonasRaw);
      const productos = normalizeProductos(productosRaw);
      const transportistas = normalizeTransportistas(transportistasRaw);

      if (!miEmpresa || !miEmpresa.RUC || !miEmpresa.USUARIO || !miEmpresa.CLAVE) {
        setImportStatus({
          type: 'error',
          message: 'La hoja MI_EMPRESA debe contener RUC, RAZON_SOCIAL, DIRECCION, USUARIO y CLAVE validos.'
        });
        return;
      }

      sessionStorage.setItem('SIM_MI_EMPRESA', JSON.stringify([miEmpresa]));
      sessionStorage.setItem('SIM_CLIENTES_EMPRESAS', JSON.stringify(clientesEmpresas));
      sessionStorage.setItem('SIM_CLIENTES_PERSONAS', JSON.stringify(clientesPersonas));
      sessionStorage.setItem('SIM_PRODUCTOS', JSON.stringify(productos));
      sessionStorage.setItem('SIM_TRANSPORTISTAS', JSON.stringify(transportistas));

      setImportStatus({
        type: 'success',
        counts: {
          empresa: 1,
          clientesEmpresas: clientesEmpresas.length,
          clientesPersonas: clientesPersonas.length,
          productos: productos.length,
          transportistas: transportistas.length,
        }
      });

      setImportPreview({
        empresa: miEmpresa,
        clientesEmpresas: clientesEmpresas.slice(0, 3),
        clientesPersonas: clientesPersonas.slice(0, 3),
        productos: productos.slice(0, 3),
        transportistas: transportistas.slice(0, 3),
      });

    } catch (err) {
      console.error('Import error:', err);
      setImportStatus({
        type: 'error',
        message: `Error al procesar el archivo: ${err.message}`
      });
    }
  };

  const currentEmpresa = empresaActual || (user ? {
    RAZON_SOCIAL: user.companyName,
    RUC: user.ruc,
    DIRECCION: user.address || 'Av. Principal 123, Lima'
  } : null);

  const counts = getCounts();

  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
        <div className="bg-sunat-navy text-white px-4 py-2 text-sm font-medium mb-4">
          Inicio
        </div>

        <div className="sunat-section">
          <h2 className="text-sm font-bold text-sunat-navy mb-2">
            Bienvenido al Simulador SUNAT
          </h2>
          <p className="text-xs text-gray-600 mb-4">
            Este es un simulador educativo del portal SUNAT Operaciones en Linea.
            Puede crear facturas electronicas, boletas, notas de credito y debito,
            y guias de remision.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="sunat-section">
            <h3 className="text-xs font-bold text-sunat-navy mb-2">Acciones Rapidas</h3>
            <div className="space-y-1">
              <Link to="/invoice" className="block bg-sunat-lightGray p-2 hover:bg-blue-50 text-xs">
                Crear Factura Electronica
              </Link>
              <Link to="/receipt" className="block bg-sunat-lightGray p-2 hover:bg-blue-50 text-xs">
                Crear Boleta Electronica
              </Link>
              <Link to="/credit-note" className="block bg-sunat-lightGray p-2 hover:bg-blue-50 text-xs">
                Crear Nota de Credito
              </Link>
              <Link to="/debit-note" className="block bg-sunat-lightGray p-2 hover:bg-blue-50 text-xs">
                Crear Nota de Debito
              </Link>
              <Link to="/delivery-note" className="block bg-sunat-lightGray p-2 hover:bg-blue-50 text-xs">
                Crear Guia de Remision
              </Link>
            </div>
          </div>

          <div className="sunat-section">
            <h3 className="text-xs font-bold text-sunat-navy mb-2">Informacion</h3>
            <div className="text-xs space-y-1">
              <p><strong>Empresa:</strong> {currentEmpresa?.RAZON_SOCIAL || 'No cargada'}</p>
              <p><strong>RUC:</strong> {currentEmpresa?.RUC || '-'}</p>
              <p><strong>Direccion:</strong> {currentEmpresa?.DIRECCION || '-'}</p>
            </div>
            <div className="mt-3 bg-blue-50 p-2 text-[10px] text-blue-700">
              Los documentos creados se almacenan temporalmente en memoria del navegador.
            </div>
          </div>

          <div className="sunat-section">
            <h3 className="text-xs font-bold text-sunat-navy mb-2">Base de Datos del Simulador</h3>
            <div className="text-xs space-y-1">
              <p>Clientes empresa: <strong>{counts.clientesEmpresas}</strong></p>
              <p>Clientes persona: <strong>{counts.clientesPersonas}</strong></p>
              <p>Productos: <strong>{counts.productos}</strong></p>
              <p>Transportistas: <strong>{counts.transportistas}</strong></p>
            </div>
            <button
              onClick={() => setShowImportModal(true)}
              className="mt-3 bg-sunat-navy text-white px-3 py-1 text-[10px]"
            >
              Actualizar datos
            </button>
          </div>
        </div>
      </div>

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white border-sunat-navy border-2 w-[500px] max-h-[90vh] overflow-y-auto">
            <div className="bg-sunat-navy text-white px-4 py-2 font-medium text-sm">Actualizar Base de Datos</div>
            <div className="p-4">
              <p className="text-xs font-medium mb-3">Cargar archivo Excel con 5 hojas</p>

              <div className="space-y-2 mb-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs w-32">Archivo Excel:</label>
                  <input
                    type="file"
                    onChange={handleFileUpload}
                    accept=".xlsx,.xls"
                    className="text-[10px] flex-1"
                  />
                  <span className="text-[10px] text-gray-500">.xlsx</span>
                </div>
              </div>

              <div className="text-[10px] text-gray-600 mb-3 p-2 bg-sunat-lightGray border">
                <p className="font-medium mb-1">El archivo debe contener 5 hojas:</p>
                <ul className="list-disc list-inside ml-1 space-y-0.5">
                  <li><strong>MI_EMPRESA:</strong> RUC | RAZON_SOCIAL | DIRECCION | USUARIO | CLAVE</li>
                  <li><strong>CLIENTES_EMPRESAS:</strong> RUC | RAZON_SOCIAL | DIRECCION</li>
                  <li><strong>CLIENTES_PERSONAS:</strong> DNI | NOMBRES_COMPLETOS | DIRECCION</li>
                  <li><strong>PRODUCTOS:</strong> CODIGO | DESCRIPCION | VALOR_UNITARIO | UNIDAD_MEDIDA | TIPO | IGV_TYPE</li>
                  <li><strong>TRANSPORTISTAS:</strong> RUC | RAZON_SOCIAL | DIRECCION</li>
                </ul>
              </div>

              {importStatus?.type === 'success' && (
                <div className="mt-3 p-2 bg-green-100 border border-green-400 text-green-700 text-[10px]">
                  <p className="font-medium">Datos cargados exitosamente:</p>
                  <ul className="list-disc list-inside ml-1">
                    <li>1 empresa: {importPreview?.empresa?.RAZON_SOCIAL}</li>
                    <li>{importStatus.counts.clientesEmpresas} clientes empresa</li>
                    <li>{importStatus.counts.clientesPersonas} clientes persona</li>
                    <li>{importStatus.counts.productos} productos</li>
                    <li>{importStatus.counts.transportistas} transportistas</li>
                  </ul>
                </div>
              )}

              {importStatus?.type === 'error' && (
                <div className="mt-3 p-2 bg-red-100 border border-red-400 text-red-700 text-[10px]">
                  Error: {importStatus.message}
                </div>
              )}

              {importPreview && (
                <div className="mt-3 text-[10px]">
                  {importPreview.empresa && (
                    <div className="mb-2">
                      <p className="font-medium">Empresa:</p>
                      <div className="border bg-white p-2">
                        <p><strong>RUC:</strong> {importPreview.empresa.RUC}</p>
                        <p><strong>Razon Social:</strong> {importPreview.empresa.RAZON_SOCIAL}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="flex justify-end p-4 border-t bg-sunat-lightGray">
              <button onClick={() => { setShowImportModal(false); setImportStatus(null); setImportPreview(null); }} className="bg-gray-500 text-white px-4 py-2 text-xs">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default Dashboard;
