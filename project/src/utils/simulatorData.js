// Helper functions for accessing simulator data from sessionStorage

// Get current empresa (emisor) data
export const getEmpresaActual = () => {
  try {
    const data = sessionStorage.getItem('SIM_MI_EMPRESA');
    if (data) {
      const parsed = JSON.parse(data);
      return parsed[0] || null;
    }
  } catch { /* ignore */ }
  return null;
};

// Get clientes empresas (RUC-based, for Facturas)
export const getClientesEmpresas = () => {
  try {
    const data = sessionStorage.getItem('SIM_CLIENTES_EMPRESAS');
    return data ? JSON.parse(data) : [];
  } catch { return []; }
};

// Get clientes personas (DNI-based, for Boletas)
export const getClientesPersonas = () => {
  try {
    const data = sessionStorage.getItem('SIM_CLIENTES_PERSONAS');
    return data ? JSON.parse(data) : [];
  } catch { return []; }
};

// Get productos
export const getProductos = () => {
  try {
    const data = sessionStorage.getItem('SIM_PRODUCTOS');
    return data ? JSON.parse(data) : [];
  } catch { return []; }
};

// Get transportistas
export const getTransportistas = () => {
  try {
    const data = sessionStorage.getItem('SIM_TRANSPORTISTAS');
    return data ? JSON.parse(data) : [];
  } catch { return []; }
};

// Lookup RUC client (for Factura and Guia de Remision destinatario)
export const lookupRucClient = (ruc) => {
  const clients = getClientesEmpresas();
  return clients.find(c => c.RUC === ruc?.trim()) || null;
};

// Lookup DNI client (for Boleta)
export const lookupDniClient = (dni) => {
  const clients = getClientesPersonas();
  return clients.find(c => c.DNI === dni?.trim()) || null;
};

// Lookup product by codigo
export const lookupProduct = (codigo) => {
  const products = getProductos();
  return products.find(p => p.CODIGO === codigo?.trim()) || null;
};

// Lookup transportista by RUC
export const lookupTransportista = (ruc) => {
  const transportistas = getTransportistas();
  return transportistas.find(t => t.RUC === ruc?.trim()) || null;
};
