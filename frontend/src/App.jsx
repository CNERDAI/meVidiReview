import { Routes, Route, Navigate, useLocation } from 'react-router';
import { useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';

import ChangePasswordPage from './pages/ChangePasswordPage';
import DashboardPage from './pages/DashboardPage';
import CreateProductionPage from './pages/CreateProductionPage';
import ProductionDetailPage from './pages/ProductionDetailPage';
import ReviewPage from './pages/ReviewPage';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import SuperAdminUsers from './pages/SuperAdminUsers';
import SuperAdminProductions from './pages/SuperAdminProductions';
import SuperAdminSettings from './pages/SuperAdminSettings';
import AuditLogPage from './pages/AuditLogPage';
import SettingsPage from './pages/SettingsPage';
import InvitePage from './pages/InvitePage';

const ROLE_HIERARCHY = { stakeholder: 0, member: 1, viewer: 1, user: 1, admin: 2, super_admin: 3 };

function hasMinimumRole(userRole, minRole) {
  const userLevel = ROLE_HIERARCHY[userRole] ?? -1;
  const minLevel = ROLE_HIERARCHY[minRole] ?? 0;
  return userLevel >= minLevel;
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div>Loading...</div>;
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (user.must_change_password) {
    return <Navigate to="/change-password" state={{ from: location }} replace />;
  }
  return children;
}

function RoleRoute({ children, minRole }) {
  const { user } = useAuth();
  if (!hasMinimumRole(user?.role, minRole)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      <Route path="/change-password" element={<ChangePasswordPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/productions/new"
        element={
          <ProtectedRoute>
            <CreateProductionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/productions/:id"
        element={
          <ProtectedRoute>
            <ProductionDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/productions/:id/review/:videoId"
        element={
          <ProtectedRoute>
            <ReviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/super-admin"
        element={
          <ProtectedRoute>
            <RoleRoute minRole="super_admin">
              <SuperAdminDashboard />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/super-admin/users"
        element={
          <ProtectedRoute>
            <RoleRoute minRole="super_admin">
              <SuperAdminUsers />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/super-admin/productions"
        element={
          <ProtectedRoute>
            <RoleRoute minRole="super_admin">
              <SuperAdminProductions />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/super-admin/settings"
        element={
          <ProtectedRoute>
            <RoleRoute minRole="super_admin">
              <SuperAdminSettings />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/super-admin/audit-log"
        element={
          <ProtectedRoute>
            <RoleRoute minRole="super_admin">
              <AuditLogPage />
            </RoleRoute>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
