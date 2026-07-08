import { NavLink } from 'react-router-dom';

function Sidebar() {
  const menuItems = [
    { to: '/dashboard', label: 'Inicio' },
    { to: '/invoice', label: 'Factura Electronica' },
    { to: '/receipt', label: 'Boleta Electronica' },
    { to: '/credit-note', label: 'Nota de Credito' },
    { to: '/debit-note', label: 'Nota de Debito' },
    { to: '/delivery-note', label: 'Guia de Remision' },
    { to: '/documents', label: 'Documentos Emitidos' },
  ];

  return (
    <nav className="bg-sunat-blue">
      <div className="flex items-center space-x-1 px-4">
        {menuItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `px-4 py-3 text-xs text-white font-medium transition-colors ${
                isActive
                  ? 'bg-sunat-lightBlue'
                  : 'hover:bg-sunat-navy'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export default Sidebar;
