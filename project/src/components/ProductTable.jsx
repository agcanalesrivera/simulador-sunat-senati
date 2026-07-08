function ProductTable({ products, onChange, onAdd, onRemove }) {
  const calculateSubtotal = () => {
    return products.reduce((sum, p) => sum + (p.quantity || 0) * (p.unitPrice || 0), 0);
  };

  const subtotal = calculateSubtotal();
  const igv = subtotal * 0.18;
  const total = subtotal + igv;

  const formatCurrency = (value) => {
    return value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-md font-semibold text-gray-700">Detalle de Productos / Servicios</h3>
        <button
          type="button"
          onClick={onAdd}
          className="bg-green-600 text-white px-4 py-2 rounded text-sm hover:bg-green-700 transition-colors flex items-center space-x-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Agregar Producto</span>
        </button>
      </div>

      <div className="overflow-x-auto border rounded-lg">
        <table className="w-full text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-gray-600 w-24">Cantidad</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Descripcion</th>
              <th className="px-4 py-3 text-right font-medium text-gray-600 w-40">Precio Unit.</th>
              <th className="px-4 py-3 text-right font-medium text-gray-600 w-40">Subtotal</th>
              <th className="px-4 py-3 text-center font-medium text-gray-600 w-20">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product, index) => (
              <tr key={index} className="border-t">
                <td className="px-4 py-2">
                  <input
                    type="number"
                    min="1"
                    value={product.quantity || ''}
                    onChange={(e) => onChange(index, 'quantity', parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-secondary"
                    placeholder="0"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="text"
                    value={product.description || ''}
                    onChange={(e) => onChange(index, 'description', e.target.value)}
                    className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-secondary"
                    placeholder="Descripcion del producto o servicio"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={product.unitPrice || ''}
                    onChange={(e) => onChange(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded text-right focus:outline-none focus:ring-2 focus:ring-secondary"
                    placeholder="0.00"
                  />
                </td>
                <td className="px-4 py-2 text-right font-medium">
                  S/ {formatCurrency((product.quantity || 0) * (product.unitPrice || 0))}
                </td>
                <td className="px-4 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => onRemove(index)}
                    disabled={products.length === 1}
                    className="text-red-600 hover:text-red-800 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-gray-50 p-4 rounded-lg">
        <div className="ml-auto w-72 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Subtotal:</span>
            <span className="font-medium">S/ {formatCurrency(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">IGV (18%):</span>
            <span className="font-medium">S/ {formatCurrency(igv)}</span>
          </div>
          <div className="flex justify-between text-lg font-bold border-t pt-2">
            <span className="text-gray-700">Total:</span>
            <span className="text-primary">S/ {formatCurrency(total)}</span>
          </div>
        </div>
      </div>

      return { subtotal, igv, total };
    </div>
  );
}

export default ProductTable;
