import { Navigate } from 'react-router-dom';
import { UserRole } from '../types/api';
import { useAuth } from '../features/auth/AuthContext';

export function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div role="status" className="p-6 text-center text-gray-700">
        Loading session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div role="alert" className="mx-auto max-w-md p-6 mt-8 bg-white rounded-lg border border-red-200">
        <h2 className="text-lg font-semibold text-red-800">Unauthorized</h2>
        <p className="text-sm text-gray-700 mt-1">You do not have permission to view this page.</p>
      </div>
    );
  }

  return <>{children}</>;
}
