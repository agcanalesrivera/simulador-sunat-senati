import Header from './Header';
import Sidebar from './Sidebar';

function Layout({ children, hideTabs = false }) {
  return (
    <div className="min-h-screen bg-sunat-lightGray font-sunat text-xs">
      <Header />
      {!hideTabs && <Sidebar />}
      <main className="p-4">
        <div className="bg-yellow-50 border border-yellow-300 px-3 py-2 mb-4 text-xs">
          <span className="text-yellow-800 font-medium">
            Simulacion Educativa - No conectado a SUNAT
          </span>
        </div>
        {children}
      </main>
    </div>
  );
}

export default Layout;
