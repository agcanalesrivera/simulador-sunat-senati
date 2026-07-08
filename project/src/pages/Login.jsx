import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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

// Normalize data based on sheet type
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

// Check if empresa data is valid
const hasValidEmpresa = () => {
  try {
    const data = sessionStorage.getItem('SIM_MI_EMPRESA');
    if (!data) return false;
    const parsed = JSON.parse(data);
    if (!parsed || parsed.length === 0) return false;
    const empresa = parsed[0];
    return empresa && empresa.RUC && empresa.USUARIO && empresa.CLAVE;
  } catch {
    return false;
  }
};

function Login() {
  const [ruc, setRuc] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [importExpanded, setImportExpanded] = useState(false);
  const [importStatus, setImportStatus] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [dataLoaded, setDataLoaded] = useState(hasValidEmpresa());
  const fileRef = useState(null);
  const navigate = useNavigate();
  const { login } = useSunat();

  // Check if empresa is loaded on mount
  useEffect(() => {
    const valid = hasValidEmpresa();
    setDataLoaded(valid);
    if (valid) {
      const data = JSON.parse(sessionStorage.getItem('SIM_MI_EMPRESA'));
      if (data && data[0]) {
        setImportStatus({
          type: 'existing',
          empresa: data[0].RAZON_SOCIAL,
          counts: getCounts()
        });
      }
    }
  }, []);

  const getCounts = () => {
    return {
      clientesEmpresas: JSON.parse(sessionStorage.getItem('SIM_CLIENTES_EMPRESAS') || '[]').length,
      clientesPersonas: JSON.parse(sessionStorage.getItem('SIM_CLIENTES_PERSONAS') || '[]').length,
      productos: JSON.parse(sessionStorage.getItem('SIM_PRODUCTOS') || '[]').length,
      transportistas: JSON.parse(sessionStorage.getItem('SIM_TRANSPORTISTAS') || '[]').length,
    };
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!dataLoaded) {
      setError('Primero debe cargar el archivo Excel con los datos del simulador.');
      return;
    }

    if (!ruc.trim() || !username.trim() || !password.trim()) {
      setError('Complete todos los campos.');
      return;
    }

    if (ruc.length !== 11 || !/^\d+$/.test(ruc)) {
      setError('El RUC debe tener 11 digitos.');
      return;
    }

    const result = login(ruc, username, password);
    if (result.success) {
      navigate('/dashboard');
    } else {
      setError(result.error);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImportStatus(null);
    setImportPreview(null);
    setError('');

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });

      // Check all required sheets exist
      const presentSheets = workbook.SheetNames;
      const missingSheets = REQUIRED_SHEETS.filter(s => !presentSheets.includes(s));

      if (missingSheets.length > 0) {
        setImportStatus({
          type: 'error',
          message: `Faltan las siguientes hojas: ${missingSheets.join(', ')}`
        });
        return;
      }

      // Parse each sheet
      const miEmpresaSheet = workbook.Sheets['MI_EMPRESA'];
      const clientesEmpresasSheet = workbook.Sheets['CLIENTES_EMPRESAS'];
      const clientesPersonasSheet = workbook.Sheets['CLIENTES_PERSONAS'];
      const productosSheet = workbook.Sheets['PRODUCTOS'];
      const transportistasSheet = workbook.Sheets['TRANSPORTISTAS'];

      // Parse data using header: 1 approach
      const miEmpresaRaw = parseSheetData(miEmpresaSheet);
      const clientesEmpresasRaw = parseSheetData(clientesEmpresasSheet);
      const clientesPersonasRaw = parseSheetData(clientesPersonasSheet);
      const productosRaw = parseSheetData(productosSheet);
      const transportistasRaw = parseSheetData(transportistasSheet);

      // Normalize data
      const miEmpresa = normalizeMiEmpresa(miEmpresaRaw);
      const clientesEmpresas = normalizeClientesEmpresas(clientesEmpresasRaw);
      const clientesPersonas = normalizeClientesPersonas(clientesPersonasRaw);
      const productos = normalizeProductos(productosRaw);
      const transportistas = normalizeTransportistas(transportistasRaw);

      // Validate MI_EMPRESA
      if (!miEmpresa || !miEmpresa.RUC || !miEmpresa.USUARIO || !miEmpresa.CLAVE) {
        setImportStatus({
          type: 'error',
          message: 'La hoja MI_EMPRESA debe contener RUC, RAZON_SOCIAL, DIRECCION, USUARIO y CLAVE validos.'
        });
        return;
      }

      // Store in sessionStorage
      sessionStorage.setItem('SIM_MI_EMPRESA', JSON.stringify([miEmpresa]));
      sessionStorage.setItem('SIM_CLIENTES_EMPRESAS', JSON.stringify(clientesEmpresas));
      sessionStorage.setItem('SIM_CLIENTES_PERSONAS', JSON.stringify(clientesPersonas));
      sessionStorage.setItem('SIM_PRODUCTOS', JSON.stringify(productos));
      sessionStorage.setItem('SIM_TRANSPORTISTAS', JSON.stringify(transportistas));

      // Set status
      setDataLoaded(true);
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

  return (
    <div className="min-h-screen bg-sunat-lightGray font-sunat flex flex-col">
      {/* Header */}
      <header className="bg-sunat-navy text-white">
        <div className="px-4 py-2 flex items-center space-x-2">
          <div className="bg-sunat-red px-2 py-1 text-white text-xs font-bold">
            SUNAT
          </div>
          <span className="text-xs">Operaciones en Linea</span>
        </div>
        <div className="bg-sunat-red h-1"></div>
      </header>

      {/* Warning Banner */}
      <div className="bg-yellow-50 border border-yellow-300 px-4 py-2">
        <p className="text-[10px] text-yellow-800 text-center font-medium">
          Simulacion Educativa - No conectado a SUNAT
        </p>
      </div>

      {/* Login Form */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white border border-sunat-gray w-full max-w-md">
          <div className="bg-sunat-navy text-white px-4 py-2 text-sm font-medium">
            Ingreso al Sistema
          </div>

          <form onSubmit={handleSubmit} className="p-4 space-y-3">
            {/* Warning if no data loaded */}
            {!dataLoaded && (
              <div className="bg-orange-50 border border-orange-300 px-3 py-2 text-[10px] text-orange-800">
                Primero debe cargar el archivo Excel con los datos del simulador. Vaya a "Cargar Datos del Simulador" mas abajo.
              </div>
            )}

            <div>
              <label className="block sunat-label mb-1">RUC</label>
              <input
                type="text"
                value={ruc}
                onChange={(e) => setRuc(e.target.value)}
                className="sunat-input"
                placeholder="xxxxxxxxxxx"
                maxLength={11}
                disabled={!dataLoaded}
              />
            </div>

            <div>
              <label className="block sunat-label mb-1">Usuario</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="sunat-input"
                placeholder="Usuario SOL"
                disabled={!dataLoaded}
              />
            </div>

            <div>
              <label className="block sunat-label mb-1">Clave</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="sunat-input"
                placeholder="Clave SOL"
                disabled={!dataLoaded}
              />
            </div>

            {error && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 text-[10px]">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="sunat-btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!dataLoaded}
            >
              Ingresar
            </button>
          </form>

          <div className="px-4 pb-4">
            <p className="text-[10px] text-gray-400 text-center">
              Simulador educativo sin conexion a SUNAT
            </p>
          </div>

          {/* Import Data Section */}
          <div className="border-t border-sunat-gray">
            <button
              type="button"
              onClick={() => setImportExpanded(!importExpanded)}
              className="w-full px-4 py-2 text-left text-xs font-medium bg-gray-100 hover:bg-gray-200 flex items-center justify-between"
            >
              <span>{importExpanded ? '▼' : '▶'} Cargar Datos del Simulador</span>
              {importStatus?.type === 'existing' && (
                <span className="text-green-700 text-[10px]">
                  Datos cargados: {importStatus.empresa}
                </span>
              )}
            </button>

            {importExpanded && (
              <div className="p-4 bg-sunat-lightGray">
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

                <div className="text-[10px] text-gray-600 mb-3 p-2 bg-white border">
                  <p className="font-medium mb-1">El archivo debe contener 5 hojas:</p>
                  <ul className="list-disc list-inside ml-1 space-y-0.5">
                    <li><strong>MI_EMPRESA:</strong> RUC | RAZON_SOCIAL | DIRECCION | USUARIO | CLAVE (1 fila)</li>
                    <li><strong>CLIENTES_EMPRESAS:</strong> RUC | RAZON_SOCIAL | DIRECCION</li>
                    <li><strong>CLIENTES_PERSONAS:</strong> DNI | NOMBRES_COMPLETOS | DIRECCION</li>
                    <li><strong>PRODUCTOS:</strong> CODIGO | DESCRIPCION | VALOR_UNITARIO | UNIDAD_MEDIDA | TIPO | IGV_TYPE</li>
                    <li><strong>TRANSPORTISTAS:</strong> RUC | RAZON_SOCIAL | DIRECCION</li>
                  </ul>
                  <p className="mt-1 text-orange-600">Nota: Se saltaran las primeras 3 filas de cada hoja (titulo, advertencia, cabecera).</p>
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
                        <p className="font-medium">Empresa cargada:</p>
                        <div className="border bg-white p-2">
                          <p><strong>RUC:</strong> {importPreview.empresa.RUC}</p>
                          <p><strong>Razon Social:</strong> {importPreview.empresa.RAZON_SOCIAL}</p>
                          <p><strong>Direccion:</strong> {importPreview.empresa.DIRECCION}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
