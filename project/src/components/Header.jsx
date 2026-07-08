import { useSunat } from '../context/SunatContext';
import { useNavigate } from 'react-router-dom';

function Header() {
  const { user, empresaActual, logout } = useSunat();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // Use empresaActual if available, otherwise fall back to user
  const displayName = empresaActual?.RAZON_SOCIAL || user?.companyName || '';
  const displayRuc = empresaActual?.RUC || user?.ruc || '';

  return (
    <header className="bg-sunat-navy text-white">
      {/* Main header bar */}
      <div className="max-w-full mx-auto px-4 py-2">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="bg-sunat-red px-2 py-1 text-white text-sm font-bold rounded">
                SUNAT
              </div>
              <span className="text-sm">Operaciones en Linea</span>
            </div>
          </div>
          {user && (
            <div className="flex items-center space-x-6">
              <div className="text-right text-xs">
                <p className="font-medium">RUC: {displayRuc}</p>
                <p className="opacity-90">{displayName}</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center space-x-1 text-xs hover:text-yellow-300 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>Cerrar Sesion</span>
              </button>
            </div>
          )}
        </div>
      </div>
      {/* Red stripe separator */}
      <div className="bg-sunat-red h-1"></div>
    </header>
  );
}

export default Header;
