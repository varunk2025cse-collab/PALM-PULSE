import { useTranslation } from 'react-i18next';
import { Link, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { ExpertDashboard } from './features/expert/ExpertDashboard';
import { FarmerDashboard } from './features/farmer/FarmerDashboard';
import { OfficerDashboard } from './features/officer/OfficerDashboard';
import { OrgAdminDashboard } from './features/org/OrgAdminDashboard';
import { ProtectedRoute } from './routes/ProtectedRoute';

function Header() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();

  return (
    <header className="bg-white border-b border-green-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-4">
        <Link to="/" className="text-xl font-bold text-[#166534]">
          {t('appTitle')}
        </Link>
        {user && (
          <nav aria-label="Primary" className="flex flex-wrap gap-3 text-sm font-medium">
            <Link to="/" className="hover:underline">{t('farmerDashboard')}</Link>
            {(user.role === 'field_officer' || user.role === 'system_admin') && (
              <Link to="/officer" className="hover:underline">{t('officerDashboard')}</Link>
            )}
            {(user.role === 'expert' || user.role === 'system_admin') && (
              <Link to="/expert" className="hover:underline">{t('expertDashboard')}</Link>
            )}
            {(user.role === 'org_admin' || user.role === 'system_admin') && (
              <Link to="/org" className="hover:underline">{t('orgDashboard')}</Link>
            )}
          </nav>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void i18n.changeLanguage(i18n.language === 'ta' ? 'en' : 'ta')}
          className="px-3 py-1.5 rounded border border-gray-300 text-sm font-medium"
        >
          {i18n.language === 'ta' ? 'English' : 'தமிழ்'}
        </button>
        {user && (
          <button
            type="button"
            onClick={() => void logout()}
            className="px-3 py-1.5 rounded bg-gray-100 text-sm font-medium"
          >
            {t('logout')}
          </button>
        )}
      </div>
    </header>
  );
}

export function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 pb-10">
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <FarmerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/officer"
              element={
                <ProtectedRoute allowedRoles={['field_officer', 'system_admin']}>
                  <OfficerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/expert"
              element={
                <ProtectedRoute allowedRoles={['expert', 'system_admin']}>
                  <ExpertDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/org"
              element={
                <ProtectedRoute allowedRoles={['org_admin', 'system_admin']}>
                  <OrgAdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<div className="p-8 text-center">Page not found</div>} />
          </Routes>
        </main>
      </div>
    </AuthProvider>
  );
}
