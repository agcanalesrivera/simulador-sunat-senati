import { createContext, useContext, useState } from 'react';

const SunatContext = createContext(null);

// Helper to get empresa from sessionStorage (uploaded via Excel)
const getEmpresaActual = () => {
  try {
    const data = sessionStorage.getItem('SIM_MI_EMPRESA');
    if (data) {
      const parsed = JSON.parse(data);
      return parsed[0] || null;
    }
  } catch { /* ignore */ }
  return null;
};

export function SunatProvider({ children }) {
  const [user, setUser] = useState(null);
  const [empresaActual, setEmpresaActual] = useState(getEmpresaActual());
  const [invoices, setInvoices] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [creditNotes, setCreditNotes] = useState([]);
  const [debitNotes, setDebitNotes] = useState([]);
  const [deliveryNotes, setDeliveryNotes] = useState([]);
  const [currentDocument, setCurrentDocument] = useState(null);

  // Login with empresa data - validates against SIM_MI_EMPRESA in sessionStorage
  const login = (ruc, username, password) => {
    const empresa = getEmpresaActual();
    if (!empresa) {
      return { success: false, error: 'No hay datos de empresa cargados. Cargue el archivo Excel primero.' };
    }
    // Validate credentials against MI_EMPRESA
    if (empresa.RUC !== ruc || empresa.USUARIO !== username || empresa.CLAVE !== password) {
      return { success: false, error: 'RUC, usuario o clave incorrectos' };
    }
    // Set user with empresa data
    setUser({
      ruc: empresa.RUC,
      username: empresa.USUARIO,
      companyName: empresa.RAZON_SOCIAL,
      address: empresa.DIRECCION
    });
    setEmpresaActual(empresa);
    return { success: true };
  };

  const logout = () => {
    setUser(null);
    setEmpresaActual(null);
    setInvoices([]);
    setReceipts([]);
    setCreditNotes([]);
    setDebitNotes([]);
    setDeliveryNotes([]);
    setCurrentDocument(null);
    // Clear all simulator sessionStorage keys
    const keysToRemove = [
      'SIM_MI_EMPRESA', 'SIM_CLIENTES_EMPRESAS', 'SIM_CLIENTES_PERSONAS',
      'SIM_PRODUCTOS', 'SIM_TRANSPORTISTAS',
      'BD_FACTURAS', 'BD_BOLETAS', 'BD_NOTAS_CREDITO',
      'BD_NOTAS_DEBITO', 'BD_GUIAS_REMISION'
    ];
    keysToRemove.forEach(key => sessionStorage.removeItem(key));
  };

  const addInvoice = (invoice) => {
    const newInvoice = { ...invoice, id: Date.now(), type: 'invoice' };
    setInvoices((prev) => [...prev, newInvoice]);
    setCurrentDocument(newInvoice);
    return newInvoice;
  };

  const addReceipt = (receipt) => {
    const newReceipt = { ...receipt, id: Date.now(), type: 'receipt' };
    setReceipts((prev) => [...prev, newReceipt]);
    setCurrentDocument(newReceipt);
    return newReceipt;
  };

  const addCreditNote = (creditNote) => {
    const newCreditNote = { ...creditNote, id: Date.now(), type: 'creditNote' };
    setCreditNotes((prev) => [...prev, newCreditNote]);
    setCurrentDocument(newCreditNote);
    return newCreditNote;
  };

  const addDebitNote = (debitNote) => {
    const newDebitNote = { ...debitNote, id: Date.now(), type: 'debitNote' };
    setDebitNotes((prev) => [...prev, newDebitNote]);
    setCurrentDocument(newDebitNote);
    return newDebitNote;
  };

  const addDeliveryNote = (deliveryNote) => {
    const newDeliveryNote = { ...deliveryNote, id: Date.now(), type: 'deliveryNote' };
    setDeliveryNotes((prev) => [...prev, newDeliveryNote]);
    setCurrentDocument(newDeliveryNote);
    return newDeliveryNote;
  };

  const getAllDocuments = () => {
    return [
      ...invoices.map((inv) => ({ ...inv, docType: 'Factura' })),
      ...receipts.map((rec) => ({ ...rec, docType: 'Boleta' })),
      ...creditNotes.map((cn) => ({ ...cn, total: cn.total || cn.importeTotal, docType: 'Nota de Credito' })),
      ...debitNotes.map((dn) => ({ ...dn, total: dn.total || dn.importeTotal, docType: 'Nota de Debito' })),
      ...deliveryNotes.map((del) => ({ ...del, docType: 'Guia de Remision' })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date));
  };

  const value = {
    user,
    empresaActual,
    invoices,
    receipts,
    creditNotes,
    debitNotes,
    deliveryNotes,
    currentDocument,
    login,
    logout,
    addInvoice,
    addReceipt,
    addCreditNote,
    addDebitNote,
    addDeliveryNote,
    setCurrentDocument,
    getAllDocuments,
  };

  return <SunatContext.Provider value={value}>{children}</SunatContext.Provider>;
}

export function useSunat() {
  const context = useContext(SunatContext);
  if (!context) {
    throw new Error('useSunat must be used within a SunatProvider');
  }
  return context;
}

export default SunatContext;
