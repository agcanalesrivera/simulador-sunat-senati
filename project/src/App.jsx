import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { SunatProvider, useSunat } from './context/SunatContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import InvoicePage from './pages/InvoicePage';
import ReceiptPage from './pages/ReceiptPage';
import CreditNotePage from './pages/CreditNotePage';
import DebitNotePage from './pages/DebitNotePage';
import DeliveryNotePage from './pages/DeliveryNotePage';
import DocumentsPage from './pages/DocumentsPage';
import PreviewPage from './pages/PreviewPage';

function ProtectedRoute({ children }) {
  const { user } = useSunat();

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function PublicRoute({ children }) {
  const { user } = useSunat();

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/invoice"
        element={
          <ProtectedRoute>
            <InvoicePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/receipt"
        element={
          <ProtectedRoute>
            <ReceiptPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/credit-note"
        element={
          <ProtectedRoute>
            <CreditNotePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/debit-note"
        element={
          <ProtectedRoute>
            <DebitNotePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/delivery-note"
        element={
          <ProtectedRoute>
            <DeliveryNotePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/documents"
        element={
          <ProtectedRoute>
            <DocumentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/preview"
        element={
          <ProtectedRoute>
            <PreviewPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <SunatProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </SunatProvider>
  );
}

export default App;
